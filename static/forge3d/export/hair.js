// Fur and feathers any engine can draw: flat locks that lie along the groom, coloured from one shared picture.
import * as THREE from 'three';
import { FETCH } from '../glsl.js';
import { PATTERN } from '../pattern.js';
import { smooth, strand } from './curve.js';
const mix = (a, b, t) => a + (b - a) * t;
export const SHEET = { size: 2048, across: 16, down: 8 };      // 64 colours, two shapes of each

// Coat length at every vertex, and how far the skin is raised so the animal keeps its furry outline without strands.
export function lengths(creature) {
  const F = creature.family, coat = creature.cache.table, out = new Float32Array(F.count); if (creature.bare) return out;
  for (let i = 0; i < F.count; i++) { if (F.claw[i] > .5) continue; let s = 0, l = 0; for (let r = 0; r < 24; r++) { const w = F.regions[r >> 2][i * 4 + (r & 3)]; s += w; l += w * coat[r * 12 + 3]; } out[i] = l / (s || 1); } return out;
}
export const loft = (len, unit) => len < .0018 ? 0 : Math.min(.016 * unit, .34 * len);

// Chooses where locks grow. Every square centimetre is covered about twice, up to a fixed number of locks.
export function plant(creature, { most = 14000, cover = 2.6, len = lengths(creature), size = 1, vane = creature.uniforms.vane.value > 0, wide = null } = {}) {
  const F = creature.family, P = F.base, N = F.normal0, D = F.dir, I = F.index, U = F.unit, T = I.length / 3; wide ??= l => vane ? Math.min(l * .26, .015 * U) * size : Math.min(Math.max(l * .115, .0028 * U), .0085 * U) * size;
  let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, cdf = new Float64Array(T); let sum = 0;
  for (let t = 0; t < T; t++) { const [a, b, c] = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]], l = (len[a] + len[b] + len[c]) / 3, u = [0, 1, 2].map(k => P[b * 3 + k] - P[a * 3 + k]), v = [0, 1, 2].map(k => P[c * 3 + k] - P[a * 3 + k]), A = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; if (wide(l) > 0 && (l >= .0035 * U || vane && l >= .0018)) sum += cover * A / (wide(l) * 2 * Math.max(l, .006 * U) * .8); cdf[t] = sum; }
  const count = Math.min(most, Math.round(sum)), grow = Math.sqrt(Math.max(1, sum / Math.max(1, count))), roots = []; if (!sum) return { roots, vane };
  for (let i = 0; i < count; i++) {
    const x = (i + rnd()) / count * sum; let lo = 0, hi = T - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < x) lo = m + 1; else hi = m; } let u = rnd(), v = rnd(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const ids = [I[lo * 3], I[lo * 3 + 1], I[lo * 3 + 2]], w = [1 - u - v, u, v], at = (A, n) => Array.from({ length: n }, (_, k) => ids.reduce((s, q, j) => s + A[q * n + k] * w[j], 0)), unitv = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l); };
    const n = unitv(at(N, 3)); let d = at(D, 3); const dn = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; d = unitv(d.map((q, k) => q - n[k] * dn)); const l = at(len, 1)[0], r = [rnd(), rnd(), rnd()], bones = new Map(); ids.forEach((q, j) => { for (let k = 0; k < 4; k++) { const b = F.joints[q * 4 + k], s = F.weights[q * 4 + k] * w[j]; if (s > 0) bones.set(b, (bones.get(b) || 0) + s); } });
    roots.push({ p: at(P, 3), n, d, len: l, width: wide(l) * Math.min(1.7, grow) * (.85 + .3 * rnd()), rnd: r, twist: (rnd() - .5) * (vane ? .35 : 1.1), pick: rnd(), ids, bones: [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4), ao: at(F.ao, 1)[0] });
  }
  return { roots, vane };
}
export function dropped(plan, colours) { plan.roots = plan.roots.filter((r, i) => { const o = i * 4; r.root = [...colours[0].subarray(o, o + 3)]; r.mid = [...colours[1].subarray(o, o + 3)]; r.tip = [...colours[2].subarray(o, o + 3)]; return colours[0][o + 3] < .3; }); return plan; }

// Asks the coat shader itself what colour each lock is at its root, middle and tip.
export async function colours(baker, creature, roots) {
  const n = roots.length, g = new THREE.BufferGeometry(), set = (name, w, f) => { const a = new Float32Array(n * w); roots.forEach((r, i) => a.set(f(r), i * w)); g.setAttribute(name, new THREE.BufferAttribute(a, w)); }, F = creature.family, mark = creature.cache.mark.array; set('position', 3, r => r.p); set('ids', 3, r => r.ids); set('extra', 4, r => [r.ids.reduce((s, i) => s + F.along[i], 0) / 3, r.ids.reduce((s, i) => s + mark[i], 0) / 3, r.pick, r.ao]);
  const h = Math.ceil(n / 256), m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: creature.uniforms, vertexShader: `precision highp float; precision highp int; precision highp sampler3D; in vec3 position, ids; in vec4 extra; ${FETCH} out vec3 vR; out vec4 vX, vA, vB, vC; void main() { vR = position; vX = extra; ivec2 a = at(ids.x), b = at(ids.y), c = at(ids.z); vA = (texelFetch(tMain, a, 0) + texelFetch(tMain, b, 0) + texelFetch(tMain, c, 0)) / 3.; vB = (texelFetch(tTip, a, 0) + texelFetch(tTip, b, 0) + texelFetch(tTip, c, 0)) / 3.; vC = (texelFetch(tRoot, a, 0) + texelFetch(tRoot, b, 0) + texelFetch(tRoot, c, 0)) / 3.; int i = gl_VertexID; gl_Position = vec4((vec2(float(i % 256), float(i / 256)) + .5) / vec2(256., ${h}.) * 2. - 1., 0., 1.); gl_PointSize = 1.; }`,
    fragmentShader: `precision highp float; precision highp int; precision highp sampler3D; in vec3 vR; in vec4 vX, vA, vB, vC; uniform float unit, wet; ${PATTERN} layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c;
    void main() { float deep = smoothstep(.010, .040, vA.w / unit), s = scarred(vR), shade = (1. - .42 * wet) * mix(.55, 1., vX.w * vX.w), v = mix(.94 + .12 * vX.z, .86 + .28 * vX.z, deep); float tipped = step(vX.z, clamp(vB.w * 1.7, 0., 1.)); a = vec4(patterned(mix(vA.rgb, vC.rgb, .25 + .75 * deep), vR, vX.x, vX.y) * v * shade, s); b = vec4(patterned(vA.rgb, vR, vX.x, vX.y) * v * shade, 1.); c = vec4(patterned(mix(vA.rgb, vB.rgb, tipped * min(1., vB.w * 1.6)), vR, vX.x, vX.y) * v * shade, 1.); }` });
  const rows = await baker.points(m, g, n, 3); g.dispose(); m.dispose(); return rows;
}
// 64 colours that stand for all locks.
export function palette(roots, n = 64) {
  const f = r => [...r.mid.map(v => Math.sqrt(Math.max(0, v))), ...r.tip.map(v => .7 * Math.sqrt(Math.max(0, v))), ...r.root.map(v => .5 * Math.sqrt(Math.max(0, v)))], X = roots.map(f), D = (a, b) => { let s = 0; for (let k = 0; k < 9; k++) s += (a[k] - b[k]) ** 2; return s; }, far = X.map(() => 9), C = [];
  for (let k = 0, at = 0; k < n; k++) { C.push([...(X[at] || new Array(9).fill(.2))]); let m = -1; X.forEach((x, i) => { far[i] = Math.min(far[i], D(x, C[k])); if (far[i] > m) { m = far[i]; at = i; } }); }
  for (let it = 0; it < 8; it++) { const s = C.map(() => new Float64Array(10)); X.forEach((x, i) => { let b = 0, d = 9e9; for (let k = 0; k < n; k++) { const q = D(x, C[k]); if (q < d) { d = q; b = k; } } roots[i].cell = b; for (let k = 0; k < 9; k++) s[b][k] += x[k]; s[b][9]++; }); s.forEach((v, k) => { if (v[9]) for (let j = 0; j < 9; j++) C[k][j] = v[j] / v[9]; }); }
  return C.map(c => ({ mid: c.slice(0, 3).map(v => v * v), tip: c.slice(3, 6).map(v => (v / .7) ** 2), root: c.slice(6, 9).map(v => (v / .5) ** 2) }));
}
// Draws the shared picture: hair or feather shapes, root at the bottom, with colour carried on under the gaps.
export function sheet(colours, vane, { size, across, down } = SHEET) {
  const data = new Uint8Array(size * size * 4), w = size / across, h = size / down, enc = v => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)); }; let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  // Shapes are worked out once per variant as (coverage, brightness), then tinted for every colour.
  const shapes = [0, 1].map(() => { const cov = new Float32Array(w * h), lum = new Float32Array(w * h).fill(.72); if (vane) { for (let y = 0; y < h; y++) { const t = 1 - (y + .5) / h; for (let x = 0; x < w; x++) { const u = (x + .5) / w * 2 - 1, half = .94 * Math.pow(Math.max(0, Math.sin(3.1416 * Math.min(.98, .16 + .80 * t))), .6), e = Math.abs(u) / half, barb = .5 + .5 * Math.sin((t * 60 + Math.abs(u) * 14) * 3); cov[y * w + x] = Math.min(1, Math.max(0, (1 - e) * half * w * .5 + .5)) * (e > 1 - .18 * smooth(t, .8, 1) * barb ? 0 : 1); lum[y * w + x] = (.80 + .20 * barb) * mix(.6, 1.08, smooth(t, .15, .75)) * (1 + .7 * (1 - smooth(Math.abs(u), .03, .09))); } } return { cov, lum }; }
    const hairs = Array.from({ length: 38 }, (_, i) => { const r = (i + rnd()) / 38 * 2 - 1; return { x0: r * .86, x1: r * (.42 + .3 * rnd()) + (rnd() - .5) * .22, bend: (rnd() - .5) * .22, end: 1 - .36 * rnd() - .16 * r * r, wide: 1.3 + 1.5 * rnd(), lum: .76 + .38 * rnd() }; });
    for (const s of hairs) for (let y = 0; y < h; y++) { const t = 1 - (y + .5) / h; if (t > s.end) continue; const q = t / s.end, X = ((mix(s.x0, s.x1, q ** 1.3) + s.bend * Math.sin(q * Math.PI)) * .5 + .5) * w, half = Math.max(.55, s.wide * (1 - q * q * .8)); for (let x = Math.max(0, Math.floor(X - half - 1)); x <= Math.min(w - 1, Math.ceil(X + half + 1)); x++) { const c = Math.min(1, Math.max(0, half + .5 - Math.abs(x + .5 - X))); if (c <= 0) continue; const i = y * w + x; lum[i] = mix(lum[i], s.lum * (1 - .25 * Math.abs(x + .5 - X) / half), c); cov[i] = Math.max(cov[i], c); } } return { cov, lum }; });
  for (let cy = 0; cy < down; cy++) for (let cx = 0; cx < across; cx++) { const k = cy * across + cx, C = colours[k >> 1], { cov, lum } = shapes[k & 1]; if (!C) continue; for (let y = 0; y < h; y++) { const t = 1 - (y + .5) / h, a = smooth(t, .02, .45), b = smooth(t, .62, 1), col = [0, 1, 2].map(j => mix(mix(C.root[j], C.mid[j], a), C.tip[j], b)); for (let x = 0; x < w; x++) { const i = y * w + x, o = ((cy * h + y) * size + cx * w + x) * 4; for (let j = 0; j < 3; j++) data[o + j] = enc(col[j] * lum[i]); data[o + 3] = Math.round(255 * cov[i]); } } }
  return { data, width: size, height: size };
}
// Locks as strips of triangles, shaded like the skin they grow from.
export function strips({ roots, vane }, raise, { size, across, down } = SHEET) {
  const S = vane ? 2 : 3, n = roots.length * (S + 1) * 2, o = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2), joints: new Uint16Array(n * 4), weights: new Float32Array(n * 4), index: new Uint32Array(roots.length * S * 6) }, pad = 2.5 / size; let v = 0, t = 0;
  for (const r of roots) {
    const base = v, long = r.len * (vane ? .80 + .45 * r.rnd[0] : .95 + .35 * r.rnd[0]), up = raise(r.len), cell = r.cell * 2 + (r.pick > .5 ? 1 : 0), cx = cell % across, cy = Math.floor(cell / across), u0 = cx / across + pad, u1 = (cx + 1) / across - pad, v0 = cy / down + pad, v1 = (cy + 1) / down - pad, sum = r.bones.reduce((s, b) => s + b[1], 0);
    for (let k = 0; k <= S; k++) { const f = k / S, p = strand(r.n, r.d, long, f, r.rnd), a = strand(r.n, r.d, long, Math.min(1.02, f + .1), r.rnd), b = strand(r.n, r.d, long, Math.max(0, f - .1), r.rnd), T = [0, 1, 2].map(j => a[j] - b[j]), l = Math.hypot(...T) || 1; for (let j = 0; j < 3; j++) T[j] /= l;
      let s = [T[1] * r.n[2] - T[2] * r.n[1], T[2] * r.n[0] - T[0] * r.n[2], T[0] * r.n[1] - T[1] * r.n[0]]; const m = Math.hypot(...s) || 1; s = s.map(q => q / m); const q = [s[1] * T[2] - s[2] * T[1], s[2] * T[0] - s[0] * T[2], s[0] * T[1] - s[1] * T[0]], c = Math.cos(r.twist), e = Math.sin(r.twist), across_ = [0, 1, 2].map(j => s[j] * c + q[j] * e), half = r.width * (vane ? 1 : 1 - .25 * f);
      for (const g of [-1, 1]) { for (let j = 0; j < 3; j++) { o.position[v * 3 + j] = r.p[j] + r.n[j] * (up * .82 + (vane ? .0012 * r.rnd[1] : 0)) + p[j] + across_[j] * g * half; o.normal[v * 3 + j] = r.n[j] + T[j] * .18 + across_[j] * g * .22; } const N = Math.hypot(o.normal[v * 3], o.normal[v * 3 + 1], o.normal[v * 3 + 2]); for (let j = 0; j < 3; j++) o.normal[v * 3 + j] /= N; o.uv[v * 2] = g < 0 ? u0 : u1; o.uv[v * 2 + 1] = mix(v1, v0, f); r.bones.forEach(([b, w], j) => { if (w / sum > 1e-4) { o.joints[v * 4 + j] = b; o.weights[v * 4 + j] = w / sum; } }); v++; }
      if (k) { const x = base + k * 2; o.index.set([x - 2, x - 1, x, x - 1, x + 1, x], t); t += 6; } } }
  return o;
}
