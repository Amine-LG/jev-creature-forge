// The visible animal: skin, layered undercoat, guard-hair strands, whiskers and optical eyes.
import * as THREE from 'three';
import { SkinCache, CW } from './skin-cache.js';
import { FETCH, HAIR, LIGHT } from './glsl.js';
import { Rig } from './rig.js';

const G3 = THREE.GLSL3, HEAD = 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;\n';
export const TIERS = {
  ultra: { shells: 24, strands: 170000, seg: 5, taps: 12, samples: 4, scale: 1 },
  high: { shells: 16, strands: 100000, seg: 4, taps: 8, samples: 4, scale: 1 },
  medium: { shells: 11, strands: 50000, seg: 3, taps: 5, samples: 2, scale: .85 },
  low: { shells: 7, strands: 18000, seg: 2, taps: 3, samples: 0, scale: .7 },
};

function scatter(family, count, lengths) {
  // Area-weighted roots; short-haired areas get more, finer strands.
  const ix = family.index, p = family.base, T = ix.length / 3, cdf = new Float32Array(T); let sum = 0, seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let t = 0; t < T; t++) {
    const [a, b, c] = [ix[t * 3], ix[t * 3 + 1], ix[t * 3 + 2]].map(i => i * 3), u = [0, 1, 2].map(k => p[b + k] - p[a + k]), v = [0, 1, 2].map(k => p[c + k] - p[a + k]);
    const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2, len = (lengths[a / 3] + lengths[b / 3] + lengths[c / 3]) / 3;
    sum += len < .0018 ? 0 : area * Math.min(5, Math.pow(.05 / len, .8)); cdf[t] = sum;
  }
  const tri = new Float32Array(count * 3), bary = new Float32Array(count * 4), pick = [];
  for (let i = 0; i < count; i++) {
    let x = rnd() * sum, lo = 0, hi = T - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < x) lo = m + 1; else hi = m; }
    let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    tri.set([ix[lo * 3], ix[lo * 3 + 1], ix[lo * 3 + 2]], i * 3); bary.set([u, v, rnd(), rnd()], i * 4); pick.push(lo);
  }
  return { tri, bary };
}

export class Creature {
  constructor(renderer, family, shared, tier = 'high') {
    this.renderer = renderer; this.family = family; this.shared = shared; this.tier = TIERS[tier]; this.group = new THREE.Group(); this.cache = new SkinCache(renderer, family); this.rig = new Rig(family);
    this.uniforms = { ...shared, ...this.cache.uniforms, uTime: { value: 0 }, uRaise: { value: 0 }, uWind: { value: .05 }, highlight: { value: new THREE.Vector4(0, 0, 0, 0) }, grow: { value: 1 } };
    this.ids = new THREE.BufferAttribute(new Float32Array(family.count).map((_, i) => i), 1); this.rest = new THREE.BufferAttribute(family.base, 3); this.index = new THREE.BufferAttribute(family.index, 1);
    this.defines = { SHADOW_TAPS: this.tier.taps }; this.buildSkin(); this.buildEyes();
  }
  material(vs, fs, extra = {}) { const { uniforms = {}, defines = {}, ...rest } = extra; return new THREE.RawShaderMaterial({ glslVersion: G3, vertexShader: HEAD + vs, fragmentShader: HEAD + fs, uniforms: { ...this.uniforms, ...uniforms }, defines: { ...this.defines, ...defines }, ...rest }); }
  buildSkin() {
    const g = new THREE.BufferGeometry(); g.setAttribute('id', this.ids); g.setAttribute('position', this.rest); g.setIndex(this.index);
    const vs = `in vec3 position; in float id; uniform mat4 viewMatrix, projectionMatrix; uniform float grow; ${FETCH} out vec3 vP, vN, vT, vR; out vec4 vA, vB, vC;`;
    this.skin = new THREE.Mesh(g, this.material(vs + `void main() { ivec2 q = at(id); vP = texelFetch(tPos, q, 0).xyz; vN = texelFetch(tNor, q, 0).xyz; vT = texelFetch(tDir, q, 0).xyz; vA = texelFetch(tMain, q, 0); vB = texelFetch(tTip, q, 0); vC = texelFetch(tRoot, q, 0); vR = position; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
      `in vec3 vP, vN, vT, vR; in vec4 vA, vB, vC; uniform vec3 cameraPosition; ${LIGHT} layout(location=0) out vec4 o;
      float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float r = 0.; for (int k = 0; k < 8; k++) { vec3 c = vec3(k & 1, (k >> 1) & 1, k >> 2); vec3 w = mix(1. - f, f, c); r += w.x * w.y * w.z * hash12((i + c).xy + (i + c).z * 17.13); } return r; }
      void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float len = vA.w, bare = 1. - smoothstep(.0008, .0035, len);
        float vis = sunVisible(vP + N * .004, .0015), ao = clamp(.25 + vP.y * 1.2, .25, 1.) * (.62 + .38 * N.y);
        if (bare > .02 && vC.w > .01) { float s = 900., e = .35; float h = n3(vR * s), hx = n3(vR * s + vec3(e, 0., 0.)), hy = n3(vR * s + vec3(0., e, 0.)), hz = n3(vR * s + vec3(0., 0., e)); N = normalize(N - (vec3(hx, hy, hz) - h) * .55 * bare); }
        vec3 fur = hairLight(mix(vC.rgb, vA.rgb, .35) * .55, normalize(vT), N, V, ao * .55, vis * .6, .3);
        vec3 wet = wetLight(vC.rgb, N, V, mix(.62, .30, vC.w), vis, ao);
        o = vec4(mix(fur, wet, bare), 1.); }`, { side: THREE.DoubleSide }));
    // Shells: short dense undercoat that hides the skin and fills between strands.
    const sg = new THREE.InstancedBufferGeometry(); sg.setAttribute('id', this.ids); sg.setAttribute('position', this.rest); sg.setIndex(this.index); sg.instanceCount = this.tier.shells;
    sg.setAttribute('layer', new THREE.InstancedBufferAttribute(new Float32Array(this.tier.shells).map((_, i) => 1 - i / this.tier.shells), 1));
    this.shells = new THREE.Mesh(sg, this.material(`in vec3 position; in float id, layer; uniform mat4 viewMatrix, projectionMatrix; uniform float grow; ${FETCH}${HAIR} out vec3 vP, vN, vT, vR; out vec4 vA, vB, vC; out float vL;
      void main() { ivec2 q = at(id); vN = texelFetch(tNor, q, 0).xyz; vec3 d = texelFetch(tDir, q, 0).xyz; vA = texelFetch(tMain, q, 0); vB = texelFetch(tTip, q, 0); vC = texelFetch(tRoot, q, 0);
        float len = vA.w * .74 * grow; vP = texelFetch(tPos, q, 0).xyz + hairPoint(vN, d, len, layer, vec3(.5)); vT = hairTangent(vN, d, len, layer, vec3(.5)); vR = position; vL = layer; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); if (vA.w < .0010) gl_Position = vec4(2., 2., 2., 1.); }`,
      `in vec3 vP, vN, vT, vR; in vec4 vA, vB, vC; in float vL; uniform vec3 cameraPosition; ${LIGHT} layout(location=0) out vec4 o;
      vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      void main() { float dens = mix(620., 330., smoothstep(.006, .05, vA.w)); vec3 q = vR * dens, c = floor(q); vec3 r = h33(c); float dist = length(fract(q) - .5 - (r - .5) * .5), h = .45 + .55 * r.x;
        float a = (h - vL) * 1.6 + .16, rad = .62 * sqrt(clamp(a, 0., 1.)); float cov = clamp((rad - dist) / max(fwidth(dist), .12) + .5, 0., 1.); if (vL < .16) cov = 1.; if (cov < .25) discard;
        vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float vis = sunVisible(vP + N * .010, .002), ao = clamp(.25 + vP.y * 1.2, .25, 1.) * (.62 + .38 * N.y);
        vec3 col = mix(vC.rgb, vA.rgb, smoothstep(.12, .62, vL)); col = mix(col, vB.rgb, smoothstep(1. - vB.w * 1.1, 1., vL) * step(.35, r.y) * .8); col *= .82 + .36 * r.z;
        float depth = .22 + .78 * pow(vL, .8);
        o = vec4(hairLight(col, normalize(vT), N, V, ao * depth, vis * depth, .45), cov); }`, { side: THREE.FrontSide, alphaToCoverage: this.tier.samples > 0 }));
    for (const m of [this.skin, this.shells]) { m.frustumCulled = false; this.group.add(m); }
    this.skin.renderOrder = 1; this.shells.renderOrder = 2;
    this.depth = this.material(`in float id; uniform mat4 shadowView; uniform float grow; ${FETCH} void main() { ivec2 q = at(id); vec3 p = texelFetch(tPos, q, 0).xyz + texelFetch(tNor, q, 0).xyz * texelFetch(tMain, q, 0).w * .30 * grow; gl_Position = shadowView * vec4(p, 1.); }`, `out vec4 o; void main() { o = vec4(1.); }`, { side: THREE.DoubleSide, colorWrite: false });
  }
  buildStrands(coat) {
    const F = this.family, n = this.tier.strands, len = new Float32Array(F.count);
    for (let i = 0; i < F.count; i++) { let s = 0, l = 0; for (let r = 0; r < 6; r++) for (let k = 0; k < 4; k++) { const w = F.regions[r][i * 4 + k]; s += w; l += w * (coat[(r * 4 + k) * 12 + 3] || 0); } len[i] = F.claw[i] > .5 ? 0 : l / (s || 1); }
    if (this.strands) { this.group.remove(this.strands); this.strands.geometry.dispose(); this.strandCache.dispose(); }
    const { tri, bary } = scatter(F, n, len), SW = 512, SH = Math.ceil(n / SW), vary = 6;
    // A second small pass interpolates each root once per frame.
    this.strandCache = new THREE.WebGLRenderTarget(SW, SH, { count: 3, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(tri, 3)); rg.setAttribute('bary', new THREE.BufferAttribute(bary, 4)); rg.setAttribute('sid', new THREE.BufferAttribute(new Float32Array(n).map((_, i) => i), 1));
    this.rootPoints = new THREE.Points(rg, this.material(`in vec3 position; in vec4 bary; in float sid; ${FETCH} out vec4 p, q, d;
      void main() { ivec2 a = at(position.x), b = at(position.y), c = at(position.z); vec3 w = vec3(1. - bary.x - bary.y, bary.xy); p = texelFetch(tPos, a, 0) * w.x + texelFetch(tPos, b, 0) * w.y + texelFetch(tPos, c, 0) * w.z; q = texelFetch(tNor, a, 0) * w.x + texelFetch(tNor, b, 0) * w.y + texelFetch(tNor, c, 0) * w.z; d = texelFetch(tDir, a, 0) * w.x + texelFetch(tDir, b, 0) * w.y + texelFetch(tDir, c, 0) * w.z;
        p.w = texelFetch(tMain, a, 0).w * w.x + texelFetch(tMain, b, 0).w * w.y + texelFetch(tMain, c, 0).w * w.z; int i = int(sid + .5); gl_Position = vec4((vec2(float(i % ${SW}), float(i / ${SW})) + .5) / vec2(${SW}., ${SH}.) * 2. - 1., 0., 1.); gl_PointSize = 1.; }`,
      `in vec4 p, q, d; layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c; void main() { a = p; b = vec4(normalize(q.xyz), 0.); c = vec4(normalize(d.xyz + 1e-6), 0.); }`, { depthTest: false, depthWrite: false }));
    this.rootPoints.frustumCulled = false; this.rootScene = new THREE.Scene(); this.rootScene.add(this.rootPoints);
    // Colours are baked per strand when the coat changes, with natural per-hair variation.
    const seg = this.tier.seg, g = new THREE.InstancedBufferGeometry(), pos = [], ix = [];
    for (let i = 0; i <= seg; i++) { const t = i / seg; pos.push(-1, t, 0, 1, t, 0); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.instanceCount = n;
    g.setAttribute('sid', new THREE.InstancedBufferAttribute(rg.attributes.sid.array, 1)); g.setAttribute('vid', new THREE.InstancedBufferAttribute(tri, 3)); g.setAttribute('bary', new THREE.InstancedBufferAttribute(bary, 4));
    this.strands = new THREE.Mesh(g, this.material(`in vec3 position; in float sid; in vec3 vid; in vec4 bary; uniform mat4 viewMatrix, projectionMatrix; uniform vec3 cameraPosition; uniform vec2 pixel; uniform float grow; uniform highp sampler2D rP, rN, rD; ${FETCH}${HAIR}
      out vec3 vP, vN, vT, vC; out float vE, vS, vA;
      vec3 h31(float p) { vec3 q = fract(vec3(p) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
      void main() { int i = int(sid + .5); ivec2 q = ivec2(i % ${SW}, i / ${SW}); vec4 P = texelFetch(rP, q, 0); vec3 N = texelFetch(rN, q, 0).xyz, D = texelFetch(rD, q, 0).xyz; vec3 r = h31(sid + 1.7); float t = position.y, len = P.w * (.72 + .55 * r.x) * grow;
        vP = P.xyz + hairPoint(N, D, len, t, r); vT = hairTangent(N, D, len, t, r); vN = N;
        ivec2 a = at(vid.x); if (bary.x > .4) a = at(vid.y); else if (bary.y > .4) a = at(vid.z); vec4 M = texelFetch(tMain, a, 0), T = texelFetch(tTip, a, 0), R = texelFetch(tRoot, a, 0);
        float dark = smoothstep(1. - T.w * (.55 + .9 * bary.z), 1.02 - T.w * .35, t); vC = mix(mix(R.rgb, M.rgb, smoothstep(.02, .45, t)), T.rgb, dark * step(bary.w, .35 + T.w)); vC *= .74 + .52 * r.z;
        vec3 V = normalize(cameraPosition - vP), S = normalize(cross(vT, V)); float dist = length(cameraPosition - vP), px = dist * pixel.y; float w = (.00016 + .0065 * min(P.w, .06)) * (1. - .82 * t * t), shown = max(w, px * .55); vA = clamp(w / shown, .28, 1.);
        vE = position.x; vS = t; vP += S * position.x * shown; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); if (dot(N, V) < -.55 || P.w < .0018) gl_Position = vec4(2., 2., 2., 1.); }`,
      `in vec3 vP, vN, vT, vC; in float vE, vS, vA; uniform vec3 cameraPosition; ${LIGHT} layout(location=0) out vec4 o;
      void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN); float vis = sunVisible(vP + N * .012, .002), ao = clamp(.25 + vP.y * 1.2, .25, 1.) * (.62 + .38 * N.y), depth = .30 + .70 * smoothstep(0., .75, vS);
        float a = vA * (1. - smoothstep(.82, 1., vS) * .7); if (a < .2) discard;
        o = vec4(hairLight(vC, normalize(vT), N, V, ao * depth, vis * depth, .8), a); }`, { side: THREE.DoubleSide, alphaToCoverage: this.tier.samples > 0, uniforms: { rP: { value: this.strandCache.textures[0] }, rN: { value: this.strandCache.textures[1] }, rD: { value: this.strandCache.textures[2] } } }));
    this.strands.frustumCulled = false; this.strands.renderOrder = 3; this.group.add(this.strands);
  }
  buildEyes() {
    // A globe with a real corneal bulge; the iris sits behind it and is seen through refraction.
    const g = new THREE.SphereGeometry(1, 48, 32), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const r = Math.hypot(v.x, v.y); if (v.z > 0 && r < .66) v.z += .11 * (1 - (r / .66) ** 2) ** 1.2; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals();
    this.eyeStyle = { iris: { value: new THREE.Color(.42, .20, .035) }, irisEdge: { value: new THREE.Color(.10, .04, .01) }, sclera: { value: new THREE.Color(.10, .075, .06) }, pupil: { value: new THREE.Vector2(.30, .30) } };
    const mat = this.material(`in vec3 position, normal; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; out vec3 vP, vN, vO; out mat3 vM; void main() { vec4 q = modelMatrix * vec4(position, 1.); vP = q.xyz; vM = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz)); vN = vM * normal; vO = position; gl_Position = projectionMatrix * viewMatrix * q; }`,
      `in vec3 vP, vN, vO; in mat3 vM; uniform vec3 cameraPosition, iris, irisEdge, sclera; uniform vec2 pupil; ${LIGHT} layout(location=0) out vec4 o;
      float fib(float a, float r) { float s = 0.; for (int i = 0; i < 4; i++) { float k = float(i); s += sin(a * (23. + k * 17.) + sin(r * 9. + k) * 1.7 + k * 2.1) / (1.4 + k); } return s; }
      void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN), L = sunDir; vec3 Vo = transpose(vM) * V, No = transpose(vM) * N; vec3 R = refract(-Vo, No, 1. / 1.336); vec3 hit = vO; float r = length(vO.xy);
        if (vO.z > 0. && r < .72) { float s = (vO.z - .70) / max(.2, -R.z); hit = vO + R * max(0., s); r = length(hit.xy); }
        float ir = .66, a = atan(hit.y, hit.x), q = r / ir; float pu = length(hit.xy / (pupil * ir)); float f = fib(a, q);
        vec3 c = mix(iris * (1.25 + .30 * f), irisEdge, smoothstep(.62, 1.02, q)); c = mix(c * 1.12, c, smoothstep(.2, .6, q)); c = mix(iris * .55, c, smoothstep(1., 1.35, pu)); c = mix(vec3(.002), c, smoothstep(.93, 1.06, pu)); c = mix(c, sclera, smoothstep(.97, 1.08, q));
        float vis = sunVisible(vP + N * .004, .001); float lid = mix(.30, 1., smoothstep(.75, -.15, vO.y)) * mix(.55, 1., smoothstep(.95, .5, length(vO.xy)));
        vec3 Li = transpose(vM) * L; float caustic = 1. + 1.1 * smoothstep(.1, .9, dot(normalize(hit.xy + 1e-4), -normalize(Li.xy + 1e-4))) * smoothstep(1., .3, q);
        vec3 col = c * (ambient(N) * 1.05 * lid + sunColor * vis * max(0., dot(N, L)) * caustic * lid);
        float F = .02 + .98 * pow(1. - clamp(dot(N, V), 0., 1.), 5.); vec3 H = normalize(L + V); col += env(reflect(-V, N), 1.2) * F * lid * 1.25 + sunColor * max(vis, .35) * pow(max(0., dot(N, H)), 1800.) * 9.;
        o = vec4(col, 1.); }`, { uniforms: this.eyeStyle });
    this.eyes = [1, -1].map(side => { const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.userData.side = side; m.renderOrder = 0; this.group.add(m); return m; });
  }
  setShape(weights) { this.shape = this.family.shape(weights, this.shape); this.cache.setShape(this.shape); this.rig.setShape(this.shape); }
  setCoat(table) { this.cache.updateCoat(table); this.buildStrands(table); }
  update(dt, t) {
    this.uniforms.uTime.value = t; const m = this.rig.update(dt, t); this.cache.update(m, Math.max(this.rig.blink, this.squint || 0));
    if (this.rootPoints) { const r = this.renderer, old = r.getRenderTarget(); r.setRenderTarget(this.strandCache); r.render(this.rootScene, this.cache.camera); r.setRenderTarget(old); }
    const F = this.family, R = F.eyeRadius * this.shape.eyeScale, head = m[F.boneIndex.head], L = this.rig.look;
    for (const e of this.eyes) { const s = e.userData.side, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-L.y * .18 + .02, s * .52 + (L.tx - L.x) * .22 + L.x * .1, 0, 'YXZ')); e.matrix.compose(new THREE.Vector3(this.shape.eye.x * s, this.shape.eye.y, this.shape.eye.z), q, new THREE.Vector3(R, R, R)).premultiply(head); e.matrixWorldNeedsUpdate = true; }
  }
}
