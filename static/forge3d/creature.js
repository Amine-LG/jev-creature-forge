// The visible animal: skin, layered undercoat, guard-hair strands, whiskers and optical eyes.
import * as THREE from 'three';
import { SkinCache, CW } from './skin-cache.js';
import { FETCH, HAIR, LIGHT } from './glsl.js';
import { Rig } from './rig.js';
import { Parts } from './parts.js';
import { COVER, COVERS } from './covers.js';
import { PATTERN, PATTERNS, patternAmount, noiseTexture } from './pattern.js';
import { attribute, coarse, detailed, only } from './lod.js';

const G3 = THREE.GLSL3, HEAD = 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow; precision highp sampler3D;\n';
export const TIERS = {
  ultra: { shells: 24, cell: 0, strands: 170000, seg: 5, taps: 12, samples: 4, scale: 1 },
  high: { shells: 16, cell: 110, strands: 100000, seg: 4, taps: 8, samples: 4, scale: 1 },
  medium: { shells: 11, cell: 95, strands: 50000, seg: 3, taps: 5, samples: 2, scale: .85 },
  lite: { shells: 5, cell: 70, skin: 95, strands: 30000, seg: 2, taps: 2, samples: 0, scale: .62, lite: 1 },
  low: { shells: 7, cell: 82, skin: 125, strands: 42000, seg: 3, taps: 3, samples: 0, scale: .8, lite: 1 },
};

function scatter(family, count, lengths) {
  // Area-weighted roots; short-haired areas get more, finer strands.
  const ix = family.index, p = family.base, T = ix.length / 3, cdf = new Float32Array(T); let sum = 0, seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let t = 0; t < T; t++) {
    const [a, b, c] = [ix[t * 3] * 3, ix[t * 3 + 1] * 3, ix[t * 3 + 2] * 3], u = [0, 1, 2].map(k => p[b + k] - p[a + k]), v = [0, 1, 2].map(k => p[c + k] - p[a + k]);
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2, len = (lengths[a / 3] + lengths[b / 3] + lengths[c / 3]) / 3;
    sum += len < .0018 ? 0 : area * Math.min(2.6, Math.pow(.05 / len, .42)) * (len > .13 * family.unit ? 5 : 1); cdf[t] = sum;
  }
  const tri = new Float32Array(count * 3), bary = new Float32Array(count * 4), lock = new Float32Array(count), rest = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    let x = rnd() * sum, lo = 0, hi = T - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < x) lo = m + 1; else hi = m; }
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    tri.set([ix[lo * 3], ix[lo * 3 + 1], ix[lo * 3 + 2]], i * 3); bary.set([u, v, rnd(), rnd()], i * 4);
    const q = [0, 1, 2].map(k => p[ix[lo * 3] * 3 + k] * (1 - u - v) + p[ix[lo * 3 + 1] * 3 + k] * u + p[ix[lo * 3 + 2] * 3 + k] * v), cell = .006 * family.unit + .22 * lengths[ix[lo * 3]], long = lengths[ix[lo * 3]] > .13 * family.unit, j = (rnd() + rnd() - 1) * (long ? 1.6 : .35);
    rest.set(q, i * 3); lock[i] = Math.floor(q[0] / cell + j) * 73.1 + Math.floor(q[1] / cell + j) * 19.7 + Math.floor(q[2] / cell * .7 + j) * 41.3;
  }
  return { tri, bary, lock, rest };
}

export class Creature {
  constructor(renderer, family, shared, tier = 'high') {
    this.renderer = renderer; this.family = family; this.shared = shared; this.tier = TIERS[tier]; this.group = new THREE.Group(); this.cache = new SkinCache(renderer, family); this.rig = new Rig(family);
    this.uniforms = { ...shared, ...this.cache.uniforms, scaleSize: { value: 110 }, uTime: { value: 0 }, uRaise: { value: .10 }, uWind: { value: .05 }, grow: { value: 1 }, unit: { value: family.unit }, wet: { value: 0 }, patternKind: { value: 0 }, tNoise: { value: noiseTexture() }, patternInk: { value: new THREE.Color(.012, .009, .007) }, patternSize: { value: family.unit }, scarAmount: { value: 0 }, cover: { value: 0 }, moss: { value: 0 }, vane: { value: 0 }, scarA: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, scarB: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, glass: { value: new THREE.Vector4(0, 0, 0, 0) }, glassTint: { value: new THREE.Color(1, 1, 1) } };
    this.ids = new THREE.BufferAttribute(new Float32Array(family.count).map((_, i) => i), 1); this.rest = new THREE.BufferAttribute(family.base, 3); this.index = new THREE.BufferAttribute(family.index, 1);
    this.squint = family.squint; this.defines = { SHADOW_TAPS: this.tier.taps, LITE: this.tier.lite || 0 }; this.buildSkin(); this.buildEyes(); this.parts = new Parts(this);
  }
  material(vs, fs, extra = {}) { const { uniforms = {}, defines = {}, ...rest } = extra; return new THREE.RawShaderMaterial({ glslVersion: G3, vertexShader: HEAD + vs, fragmentShader: HEAD + fs, uniforms: { ...this.uniforms, ...uniforms }, defines: { ...this.defines, ...defines }, ...rest }); }
  buildSkin() {
    const g = new THREE.BufferGeometry(); g.setAttribute('id', this.ids); g.setAttribute('position', this.rest); g.setIndex(this.index);
    const vs = `in vec3 position; in float id; uniform mat4 viewMatrix, projectionMatrix; uniform float grow; ${FETCH} out vec3 vP, vN, vT, vR; out vec4 vA, vB, vC; out float vO, vG, vK; invariant gl_Position;`;
    this.skinIndex = this.tier.skin ? coarse(this.family, this.family.unit / this.tier.skin, detailed(this.family)) : this.family.index; if (this.tier.skin) g.setIndex(attribute(this.skinIndex));
    this.skin = new THREE.Mesh(g, this.material(vs + `void main() { ivec2 q = at(id); vec4 pp = texelFetch(tPos, q, 0), dd = texelFetch(tDir, q, 0); vP = pp.xyz; vG = pp.w; vK = dd.w; vec4 nn = texelFetch(tNor, q, 0); vN = nn.xyz; vO = nn.w; vT = dd.xyz; vA = texelFetch(tMain, q, 0); vB = texelFetch(tTip, q, 0); vC = texelFetch(tRoot, q, 0); vR = position; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
      `in vec3 vP, vN, vT, vR; in vec4 vA, vB, vC; in float vO, vG, vK; uniform vec3 cameraPosition, glassTint; uniform vec4 glass; uniform float unit, wet; ${LIGHT}${PATTERN}${COVER} layout(location=0) out vec4 o;
      float n3(vec3 p) { return pn(p); }
      void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float len = vA.w;
        if (glass.x > 0.) { if (!gl_FrontFacing) N = -N; float nv = clamp(dot(N, V), 0., 1.), facet = glass.z; if (facet > 0.) N = normalize(mix(N, normalize(cross(dFdx(vP), dFdy(vP))), facet)); vec3 a = refract(-V, N, 1. / 1.35), b = refract(-V, N, 1. / 1.39); vec3 seen = vec3(env(a, 1.).r, env(mix(a, b, .5), 1.).g, env(b, 1.).b); float thick = pow(nv, .7); vec3 inside = seen * pow(glassTint, vec3(.35 + 1.9 * thick * vO)); float F = .04 + .96 * pow(1. - clamp(dot(N, V), 0., 1.), 5.); vec3 H = normalize(sunDir + V); float vis = sunVisible(vP + N * .006, .002);
          vec3 c = inside * (.35 + .65 * vO) + env(reflect(-V, N), .5) * F * 1.4 + sunColor * vis * (pow(max(0., dot(N, H)), 700.) * 7. + pow(max(0., dot(N, H)), 60.) * .18) + sunColor * glassTint * pow(max(0., dot(-N, sunDir)), 2.) * .35; o = vec4(spot(c + glassTint * glass.w, vP), mix(glass.y, 1., clamp(F * 2.5 + (1. - nv) * .6, 0., 1.))); return; }
        float scar = scarred(vR); len *= 1. - scar; float bare = 1. - smoothstep(.0008, .0035, len);
        float vis = sunVisible(vP + N * .004, .0015), ao = vO * vO * mix(1., clamp(.35 + vP.y * 1.3, .35, 1.), clamp(.5 - N.y, 0., 1.));
        if (bare > .02 && vC.w > .01) { float s = 900. / unit, e = .35; float h = n3(vR * s), hx = n3(vR * s + vec3(e, 0., 0.)), hy = n3(vR * s + vec3(0., e, 0.)), hz = n3(vR * s + vec3(0., 0., e)); N = normalize(N - (vec3(hx, hy, hz) - h) * .32 * bare); }
        vec3 fur = hairLight(patterned(mix(vC.rgb, vA.rgb, LITE > 0 ? .7 : .35), vR, vG, vK) * (LITE > 0 ? .8 : .55) * (1. - .45 * wet), normalize(vT), N, V, ao * .55, vis * .6, .3);
        if (cover > 0 && bare > .02 && vC.w < .1) { float rough = .5; vec3 M = normalize(vN); if (!gl_FrontFacing) M = -M; vec3 base = covering(patterned(vA.rgb, vR, vG, vK), vB.rgb, vR, vP, normalize(vT), step(.02, vC.w), M, rough, ao, wet); base = mix(base, vec3(.42, .20, .17) * (.7 + .5 * n3(vR * 160.)), scar * .7); if (cover == 4 || cover == 7) rough = max(rough, .34); vec3 lit = wetLight(base, M, V, rough, vis, ao); if (cover == 4) lit = min(lit, base * 3.2 + .10); if (cover == 2) lit += wetLight(vec3(0.), M, V, .12, vis, ao) * .8 * wet; o = vec4(spot(min(mix(fur, lit, bare), vec3(6.)), vP), 1.); return; }
        vec3 skin = wetLight(mix(vC.rgb, vec3(.34, .17, .14) * (.7 + .5 * n3(vR * 160.)), scar), N, V, mix(.62, .30, vC.w), vis, ao);
        o = vec4(spot(mix(fur, skin, bare), vP), 1.); }`, { side: THREE.DoubleSide }));
    // Shells: short dense undercoat that hides the skin and fills between strands.
    const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('id', this.ids); sg.setAttribute('position', this.rest); this.shellIndex = this.tier.cell ? coarse(this.family, this.family.unit / this.tier.cell) : this.family.index; sg.setIndex(attribute(this.shellIndex)); sg.instanceCount = this.tier.shells;
    sg.setAttribute('layer', new THREE.InstancedBufferAttribute(new Float32Array(this.tier.shells).map((_, i) => 1 - i / this.tier.shells), 1));
    this.shells = new THREE.Mesh(sg, this.material(`in vec3 position; in float id, layer; uniform mat4 viewMatrix, projectionMatrix; uniform float grow, wet; ${FETCH}${HAIR} out vec3 vP, vN, vT, vR; out vec4 vA, vB, vC; out float vL, vO, vG, vK;
      void main() { ivec2 q = at(id); vec4 nn = texelFetch(tNor, q, 0); vN = nn.xyz; vO = nn.w; vec4 dd = texelFetch(tDir, q, 0), pp = texelFetch(tPos, q, 0); vec3 d = dd.xyz; vK = dd.w; vG = pp.w; vA = texelFetch(tMain, q, 0); vB = texelFetch(tTip, q, 0); vC = texelFetch(tRoot, q, 0);
        float len = min(vA.w * .74, .012 + vA.w * .50) * grow * (1. - .45 * wet); vP = pp.xyz + hairPoint(vN, d, len, layer, vec3(.5)); vT = hairTangent(vN, d, len, layer, vec3(.5)); vR = position; vL = layer; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
      `in vec3 vP, vN, vT, vR; in vec4 vA, vB, vC; in float vL, vO, vG, vK; uniform vec3 cameraPosition; uniform float unit, wet; ${LIGHT}${PATTERN} layout(location=0) out vec4 o;
      vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      void main() { if (vA.w < .0016 || scarred(vR) > .4) discard; float dens = mix(620., 330., smoothstep(.006, .05, vA.w)) / unit * (LITE > 0 ? .62 : 1.); const mat3 TILT = mat3(.36, .48, -.8, -.8, .6, 0., .48, .64, .6); vec3 q = TILT * vR * dens; q += .9 * sin(q.yzx * .73 + q.zxy * .41); vec3 c = floor(q), r = h33(c); float dist = length(fract(q) - .5 - (r - .5) * .6), h = .45 + .55 * r.x;
        float a = (h - vL) * 1.6 + .16, rad = .62 * sqrt(clamp(a, 0., 1.)); float cov = clamp((rad - dist) / max(fwidth(dist), .12) + .5, 0., 1.); if (vL < (LITE > 0 ? .62 : .16)) cov = 1.; if (cov < .5) discard;
        vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float vis = sunVisible(vP + N * .010, .002), ao = vO * vO * mix(1., clamp(.35 + vP.y * 1.3, .35, 1.), clamp(.5 - N.y, 0., 1.));
        float deep = smoothstep(.010, .040, vA.w / unit); vec3 col = mix(mix(vA.rgb, vC.rgb, .25 + .75 * deep), vA.rgb, smoothstep(.12, .62, vL)); col = mix(col, vB.rgb, smoothstep(1. - vB.w * 1.1, 1., vL) * step(.35, r.y) * .8); col = patterned(col, vR, vG, vK); if (LITE > 0) r.z = mix(.5, r.z, .45); col *= mix(.93 + .14 * r.z, .82 + .36 * r.z, deep) * (1. - .42 * wet);
        float depth = mix(.80 + .20 * vL, .22 + .78 * pow(vL, .8), deep); if (LITE > 0) depth = mix(depth, 1., .40);
        o = vec4(spot(hairLight(col, normalize(vT), N, V, ao * depth, vis * depth, .45), vP), cov); }`, { side: THREE.FrontSide }));
    for (const m of [this.skin, this.shells]) { m.frustumCulled = false; this.group.add(m); }
    // Bare skin has costly shading: find the nearest surface first, then shade each pixel once.
    this.first = new THREE.Mesh(g, this.material(`in float id; uniform mat4 viewMatrix, projectionMatrix; ${FETCH} invariant gl_Position; void main() { vec3 vP = texelFetch(tPos, at(id), 0).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`, `layout(location=0) out vec4 o; void main() { o = vec4(1.); }`, { side: THREE.DoubleSide, colorWrite: false })); this.first.frustumCulled = false; this.first.renderOrder = 2.5; this.group.add(this.first);
    this.skin.renderOrder = 3; this.shells.renderOrder = 2;            // front to back: strands, shells from the outside in, then only the skin that still shows
    this.caster = new THREE.BufferGeometry(); for (const k of ['id', 'position']) this.caster.setAttribute(k, g.attributes[k]); this.caster.setIndex(attribute(coarse(this.family, this.family.unit / 60)));
    this.depth = this.material(`in float id; uniform mat4 shadowView; uniform float grow; ${FETCH} void main() { ivec2 q = at(id); vec3 p = texelFetch(tPos, q, 0).xyz + texelFetch(tNor, q, 0).xyz * texelFetch(tMain, q, 0).w * .30 * grow; gl_Position = shadowView * vec4(p, 1.); }`, `out vec4 o; void main() { o = vec4(1.); }`, { side: THREE.DoubleSide, colorWrite: false });
  }
  buildStrands(coat, quick = false) {               // quick: undercoat only, while a body is still growing
    const F = this.family, vane = this.uniforms.vane.value, n = Math.round(this.tier.strands * (vane ? .22 : 1)), len = new Float32Array(F.count);
    for (let i = 0; i < F.count; i++) { let s = 0, l = 0; for (let r = 0; r < 6; r++) for (let k = 0; k < 4; k++) { const w = F.regions[r][i * 4 + k]; s += w; l += w * (coat[(r * 4 + k) * 12 + 3] || 0); } len[i] = F.claw[i] > .5 ? 0 : l / (s || 1); }
    if (this.strands) { this.group.remove(this.strands); this.strands.geometry.dispose(); this.strandCache.dispose(); }
    this.lengths = len; this.trimmed = false; this.hairy = len.some(l => l >= .0018); this.shells.visible = this.hairy && !this.bare; if (!this.hairy || quick) { this.strands = this.strandCache = this.rootPoints = null; return; }
    const { tri, bary, lock, rest } = scatter(F, n, len), SW = 512, SH = Math.ceil(n / SW), vary = 6;
    // A second small pass interpolates each root once per frame.
    this.strandCache = new THREE.WebGLRenderTarget(SW, SH, { count: 3, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(tri, 3)); rg.setAttribute('bary', new THREE.BufferAttribute(bary, 4)); rg.setAttribute('sid', new THREE.BufferAttribute(new Float32Array(n).map((_, i) => i), 1));
    this.rootPoints = new THREE.Points(rg, this.material(`in vec3 position; in vec4 bary; in float sid; ${FETCH} out vec4 p, q, d; out float ln;
      void main() { ivec2 a = at(position.x), b = at(position.y), c = at(position.z); vec3 w = vec3(1. - bary.x - bary.y, bary.xy); p = texelFetch(tPos, a, 0) * w.x + texelFetch(tPos, b, 0) * w.y + texelFetch(tPos, c, 0) * w.z; q = texelFetch(tNor, a, 0) * w.x + texelFetch(tNor, b, 0) * w.y + texelFetch(tNor, c, 0) * w.z; d = texelFetch(tDir, a, 0) * w.x + texelFetch(tDir, b, 0) * w.y + texelFetch(tDir, c, 0) * w.z;
        ln = texelFetch(tMain, a, 0).w * w.x + texelFetch(tMain, b, 0).w * w.y + texelFetch(tMain, c, 0).w * w.z; int i = int(sid + .5); gl_Position = vec4((vec2(float(i % ${SW}), float(i / ${SW})) + .5) / vec2(${SW}., ${SH}.) * 2. - 1., 0., 1.); gl_PointSize = 1.; }`,
      `in vec4 p, q, d; in float ln; layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c; void main() { a = p; b = vec4(normalize(q.xyz) * (.5 + .5 * q.w), ln); c = vec4(normalize(d.xyz + 1e-6), d.w); }`, { depthTest: false, depthWrite: false }));
    this.rootPoints.frustumCulled = false; this.rootScene = new THREE.Scene(); this.rootScene.add(this.rootPoints);
    // Colours are baked per strand when the coat changes, with natural per-hair variation.
    const seg = this.tier.seg, g = new THREE.InstancedBufferGeometry(), pos = [], ix = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg; pos.push(-1, t, 0, 1, t, 0); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.instanceCount = n;
    g.setAttribute('sid', new THREE.InstancedBufferAttribute(rg.attributes.sid.array, 1)); g.setAttribute('vid', new THREE.InstancedBufferAttribute(tri, 3)); g.setAttribute('bary', new THREE.InstancedBufferAttribute(bary, 4)); g.setAttribute('lock', new THREE.InstancedBufferAttribute(lock, 1)); g.setAttribute('rest', new THREE.InstancedBufferAttribute(rest, 3));
    this.strands = new THREE.Mesh(g, this.material(`in vec3 position; in float sid, lock; in vec3 vid, rest; in vec4 bary; uniform float unit, wet, vane; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform vec2 pixel; uniform float grow; uniform highp sampler2D rP, rN, rD; ${FETCH}${HAIR}${PATTERN}
      out vec3 vP, vN, vT, vC; out float vE, vS, vA, vO, vLen;
      vec3 h31(float p) { vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
      void main() { int i = int(sid + .5); ivec2 q = ivec2(i % ${SW}, i / ${SW}); vec4 P = texelFetch(rP, q, 0); vec4 nn = texelFetch(rN, q, 0); if (nn.w < .0018 || dot(normalize(nn.xyz), normalize(cameraPosition - P.xyz)) < (LITE > 0 ? -.30 : -.55)) { gl_Position = vec4(2., 2., 2., 1.); vP = vN = vT = vC = vec3(0.); vE = vS = vA = vO = vLen = 0.; return; } vO = nn.w; vec3 N = nn.xyz, D = texelFetch(rD, q, 0).xyz; float mk = texelFetch(rD, q, 0).w, geo = texelFetch(rP, q, 0).w; P.w = nn.w; vO = length(nn.xyz) * 2. - 1.; N = normalize(nn.xyz); vec3 r = h31(sid + 1.7), k = h31(lock + 311.); r = vec3(mix(r.x, k.x, .55 + .3 * wet), mix(r.y, k.y, .68 + .25 * wet), mix(r.z, k.z, .45 + .4 * wet)); float t = position.y, len = P.w * (.72 + .55 * r.x) * grow;
        vLen = P.w; vP = P.xyz + hairPoint(N, D, len, t, r); vT = hairTangent(N, D, len, t, r); vN = N;
        ivec2 a = at(vid.x); if (bary.x > .4) a = at(vid.y); else if (bary.y > .4) a = at(vid.z); vec4 M = texelFetch(tMain, a, 0), T = texelFetch(tTip, a, 0), R = texelFetch(tRoot, a, 0);
        float dark = smoothstep(1. - T.w * (.55 + .9 * bary.z), 1.02 - T.w * .35, t); float griz = clamp(T.w * 1.7 + (k.x - .5) * 1.1, 0., 1.); float deep = smoothstep(.010, .040, P.w / unit); vC = mix(mix(mix(M.rgb, R.rgb, .25 + .75 * deep), M.rgb, smoothstep(.02, .45, t)), T.rgb, dark * step(bary.w, griz)); vC = patterned(vC, rest, geo, mk); vC *= mix(.90 + .20 * r.z, .74 + .52 * r.z, deep) * (1. - .45 * wet);
        vec3 V = normalize(cameraPosition - vP), S = normalize(cross(vT, vane > 0. ? normalize(N + V * .15) : V)); float dist = length(cameraPosition - vP), px = dist * pixel.y; float w = unit * (.00013 + .0042 * min(P.w / unit, .10)) * (1. - .82 * t * t), shown = max(w, px * (LITE > 0 ? .52 : .60)); vA = LITE > 0 ? 1. : clamp(pow(w / shown, .5), .62, 1.);
        if (vane > 0.) shown = max(px * .5, min(P.w * .24, unit * .013) * (.8 + .4 * r.x) * pow(max(0., sin(3.1416 * min(.98, .16 + .80 * t))), .6)); vE = position.x; vS = t; vP += S * position.x * shown + N * (vane * unit * .0015 * r.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); if (dot(N, normalize(cameraPosition - P.xyz)) < -.55 || P.w < .0018 || scarred(rest) > .3 || LITE < 1 && h31(sid * .37 + 5.).x > clamp(pow(unit * (.00013 + .0042 * min(P.w / unit, .10)) * .75 / (length(cameraPosition - P.xyz) * pixel.y * .60), .5), .60, 1.)) gl_Position = vec4(2., 2., 2., 1.); }`,
      `in vec3 vP, vN, vT, vC; in float vE, vS, vA, vO, vLen; uniform float unit, vane; uniform vec3 cameraPosition; ${LIGHT} layout(location=0) out vec4 o;
      void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float vis = sunVisible(vP + N * .012, .002), ao = vO * vO * mix(1., clamp(.35 + vP.y * 1.3, .35, 1.), clamp(.5 - N.y, 0., 1.)), deep = smoothstep(.010, .040, vLen / unit), depth = mix(.86, .30, deep) + mix(.14, .70, deep) * smoothstep(0., .75, vS); if (LITE > 0) depth = mix(depth, 1., .25); vec3 C = vC; if (vane > 0.) { float e = abs(vE), barb = .5 + .5 * sin((vS * 60. + e * 14.) * 3.); if (e > 1. - .25 * smoothstep(.86, 1., vS) - .10 * step(.8, barb) * smoothstep(.4, 1., vS)) discard; C *= (.80 + .20 * barb) * mix(.55, 1.08, smoothstep(.15, .75, vS)); C = mix(C, C * 1.8 + .015, 1. - smoothstep(.04, .10, e)); N = normalize(N + cross(N, normalize(vT)) * vE * .55); depth = mix(.45, 1., smoothstep(.1, .8, vS)); }
        o = vec4(spot(hairLight(C, normalize(vT), N, V, ao * depth, vis * depth, .8), vP), 1.); }`, { side: THREE.DoubleSide, uniforms: { rP: { value: this.strandCache.textures[0] }, rN: { value: this.strandCache.textures[1] }, rD: { value: this.strandCache.textures[2] } } }));
    this.strands.frustumCulled = false; this.strands.renderOrder = 1; this.strands.visible = !this.bare; this.group.add(this.strands);
  }
  buildEyes() {
    // A globe with a real corneal bulge; the iris sits behind it and is seen through refraction.
    const g = new THREE.SphereGeometry(1, 48, 32), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = Math.hypot(v.x, v.y); if (v.z > 0 && r < .66) v.z += .11 * (1 - (r / .66) ** 2) ** 1.2; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals();
    this.eyeStyle = { iris: { value: new THREE.Color(.36, .205, .055) }, irisEdge: { value: new THREE.Color(.05, .024, .008) }, sclera: { value: new THREE.Color(.045, .028, .02) }, pupil: { value: new THREE.Vector2(.36, .36) } };
    const mat = this.material(`in vec3 position, normal; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec3 vP, vN, vO; out mat3 vM; void main() { vec4 q = modelMatrix * vec4(position, 1.); vP = q.xyz; vM = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz)); vN = vM * normal; vO = position; gl_Position = projectionMatrix * viewMatrix * q; }`,
      `in vec3 vP, vN, vO; in mat3 vM; uniform vec3 cameraPosition, iris, irisEdge, sclera; uniform vec2 pupil; ${LIGHT} layout(location=0) out vec4 o;
      float fib(float a, float r) { float s = 0.; for (int i = 0; i < 4; i++) { float k = float(i); s += sin(a * (23. + k * 17.) + sin(r * 9. + k) * 1.7 + k * 2.1) / (1.4 + k); } return s; }
      void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN), L = sunDir; vec3 Vo = transpose(vM) * V, No = transpose(vM) * N; vec3 R = refract(-Vo, No, 1. / 1.336); vec3 hit = vO; float r = length(vO.xy);
        if (vO.z > 0. && r < .86) { float s = (vO.z - .70) / max(.2, -R.z); hit = vO + R * max(0., s); r = length(hit.xy); }
        float ir = .80, a = atan(hit.y, hit.x), q = r / ir; float pu = length(hit.xy / (pupil * ir)); float f = fib(a, q);
        vec3 c = mix(iris * (1.1 + .13 * f), irisEdge, smoothstep(.55, 1.0, q + .02 * f)); c = mix(c * .72, c, smoothstep(1., 1.5, pu)); c = mix(vec3(.002), c, smoothstep(.95, 1.05, pu)); c = mix(c, sclera, smoothstep(.97, 1.08, q));
        float vis = sunVisible(vP + N * .004, .001); float lid = mix(.30, 1., smoothstep(.75, -.15, vO.y)) * mix(.55, 1., smoothstep(.95, .5, length(vO.xy)));
        vec3 Li = transpose(vM) * L; float caustic = 1. + 1.1 * smoothstep(.1, .9, dot(normalize(hit.xy + 1e-4), -normalize(Li.xy + 1e-4))) * smoothstep(1., .3, q);
        vec3 col = c * (ambient(N) * 1.05 * lid + sunColor * vis * max(0., dot(N, L)) * caustic * lid);
        float F = .02 + .98 * pow(1. - clamp(dot(N, V), 0., 1.), 5.); vec3 H = normalize(L + V); col += env(reflect(-V, N), 1.2) * F * lid * 1.25 + sunColor * max(vis, .35) * pow(max(0., dot(N, H)), 1800.) * 9.;
        o = vec4(spot(col, vP), 1.); }`, { uniforms: this.eyeStyle });
    this.eyes = this.family.eyes.map(eye => { const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.userData.eye = eye; m.renderOrder = 0; this.group.add(m); return m; });
  }
  // While a body changes shape its coat does not close, so everything is drawn.
  changing(on) { if (!!this.moving !== on) { this.moving = on; this.trimmed = false; } }
  // Skin under a closed coat is never visible, and bare skin has no shells: draw neither.
  trim() {
    this.trimmed = true; const F = this.family, L = this.lengths, furry = this.hairy && !this.bare; this.first.visible = !furry && !this.bare; if (!L) return; const cut = Math.max(.012 * F.unit, .0036), hide = furry && !this.moving && !this.uniforms.scarAmount.value;
    if (this.strands || !this.tier.skin) this.cache.geometry.setIndex(null); else { const used = new Uint8Array(F.count), list = []; for (const ix of [this.skinIndex, this.shellIndex, this.caster.index.array]) for (const i of ix) used[i] = 1; for (let i = 0; i < F.count; i++) if (used[i]) list.push(i); this.cache.geometry.setIndex(attribute(new Uint32Array(list))); }   // skin only the vertices somebody draws
    this.skin.geometry.setIndex(attribute(hide ? only(this.skinIndex, (a, b, c) => L[a] < cut || L[b] < cut || L[c] < cut) : this.skinIndex)); if (furry) this.shells.geometry.setIndex(attribute(only(this.shellIndex, (a, b, c) => L[a] > .0016 || L[b] > .0016 || L[c] > .0016)));
  }
  dispose() { this.caster.dispose(); this.parts.clear(); this.cache.dispose(); this.strandCache?.dispose(); this.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); this.depth.dispose(); this.rootPoints?.geometry.dispose(); this.rootPoints?.material.dispose(); }
  setShape() { this.shape = this.family.shape(); this.cache.setShape(this.shape); this.rig.setShape(this.shape); }
  setCoat(table) { this.cache.updateCoat(table); this.buildStrands(table); }
  setPattern(kind, ink) {
    const F = this.family, amount = F.regionNames.map(r => patternAmount(kind, r)), out = new Float32Array(F.count); this.uniforms.patternKind.value = PATTERNS[kind] ?? 0; if (ink) this.uniforms.patternInk.value.setRGB(...ink);
    if (PATTERNS[kind]) for (let i = 0; i < F.count; i++) { let m = 0, s = 0; for (let r = 0; r < 6; r++) for (let k = 0; k < 4; k++) { const w = F.regions[r][i * 4 + k]; s += w; m += w * (amount[r * 4 + k] || 0); } out[i] = m / (s || 1); }
    this.cache.setMarks(out);
  }
  setScars(amount, seed = 3) {
    // Old wounds sit where fights leave them: face, shoulder, flank and foreleg.
    const F = this.family, u = this.uniforms; u.scarAmount.value = amount; this.trimmed = false; if (!amount) return; let s = seed * 9301 + 7; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, p = F.base, n = F.normal0;
    [['cheek', .055, .55], ['bridge', .045, .4], ['ruff', .10, 1.1], ['flank', .13, 1.4], ['leg_upper', .10, 1.2], ['flank', .10, 1.1]].forEach(([region, len, wide], k) => {
      const r = F.regionNames.indexOf(region), w = F.regions[r >> 2], pool = []; for (let i = 0; i < F.count; i++) if (w[i * 4 + (r & 3)] > .45 && (p[i * 3] > 0) === (k !== 5)) pool.push(i); if (!pool.length) { u.scarB.value[k].copy(u.scarA.value[k]); return; }
      const i = pool[Math.floor(rnd() * pool.length)], a = new THREE.Vector3().fromArray(p, i * 3), nn = new THREE.Vector3().fromArray(n, i * 3), d = new THREE.Vector3(rnd() - .5, -.9, rnd() * 1.4 - .4); d.addScaledVector(nn, -d.dot(nn)).normalize().multiplyScalar(len * F.unit); const goal = a.clone().add(d); let best = i, bd = 9;
      for (let j = 0; j < F.count; j++) { const q = (p[j * 3] - goal.x) ** 2 + (p[j * 3 + 1] - goal.y) ** 2 + (p[j * 3 + 2] - goal.z) ** 2; if (q < bd) { bd = q; best = j; } }
      u.scarA.value[k].set(a.x, a.y, a.z, .0045 * wide * F.unit); u.scarB.value[k].set(p[best * 3], p[best * 3 + 1], p[best * 3 + 2], 0);
    });
  }
  setCover(kind, { moss = 0, scale = 110 } = {}) { this.uniforms.scaleSize.value = scale; this.uniforms.cover.value = COVERS[kind] ?? 0; this.uniforms.vane.value = kind === 'feathers' ? 1 : 0; this.uniforms.moss.value = moss; }
  setMaterial(kind, tint) {
    const g = { glass: [1, .55, 0, 0], ice: [1, .72, .25, .02], crystal: [1, .62, 1, .02], energy: [1, .7, 0, .5], smoke: [1, .35, 0, .05], slime: [1, .8, 0, .03] }[kind], on = !!g; this.uniforms.glass.value.set(...(g || [0, 0, 0, 0])); if (tint) this.uniforms.glassTint.value.setRGB(...tint);
    this.shells.visible = !on && this.hairy !== false; if (this.strands) this.strands.visible = !on; const m = this.skin.material; m.transparent = on; m.depthWrite = true; m.side = on ? THREE.FrontSide : THREE.DoubleSide; m.needsUpdate = true; this.bare = on; this.trimmed = false;
  }
  update(dt, t) {
    if (!this.trimmed) this.trim();
    this.uniforms.uTime.value = t; const m = this.rig.update(dt, t); this.cache.update(m, this.squint + (1 - this.squint) * this.rig.blink);
    if (this.rootPoints) { const r = this.renderer, old = r.getRenderTarget(); r.setRenderTarget(this.strandCache); r.render(this.rootScene, this.cache.camera); r.setRenderTarget(old); }
    this.parts.update(m, t);
    const L = this.rig.look, turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-L.y * .18 + .02, (L.tx - L.x) * .22 + L.x * .1, 0, 'YXZ')), Z = new THREE.Vector3(0, 0, 1);
    for (const e of this.eyes) { const y = e.userData.eye, g = this.rig.grown(y.bone), yaw = Math.atan2(y.dir.x, y.dir.z) * .8, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.asin(THREE.MathUtils.clamp(y.dir.y, -1, 1)) * .6, yaw, 0, 'YXZ')).multiply(turn); const r = y.r * (this.gaze ?? 1); e.visible = g > .05 && r > 1e-4; e.matrix.compose(y.at, q, new THREE.Vector3(r, r, r)).premultiply(m[y.bone]); e.matrixWorldNeedsUpdate = true; } void Z;
  }
}
