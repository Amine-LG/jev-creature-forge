// Turns an assembled body and its phenotype into one light, finished picture of the creature: a mesh, a texture that
// already holds colour, fur, relief and wear, light per corner, and a few thousand locks of hair. Everything is worked
// out here once, so drawing it later costs almost nothing. Pure and synchronous: runs in a worker and in Node.
import { BLOCK, clamp, fbm, mix, pn, smooth } from './noise.js';
import { FLAT, unwrap } from './atlas.js';
import { COVERS, PART_NAMES, W, covering, inkOf, looksOf, paint, patterned, scarred, scars } from './coat.js';
import { KIND, NATURAL, PAINT, PLAIN, SEE, kindOf, matter } from './matter.js';
import { cover as lay, grow, layer, mask, thick } from './over.js';
import { SUN, Shade, lit, mood } from './light.js';
import { hair, hairMap } from './hair.js';
export { PART_NAMES };
const GLOSS = [.10, .20, .75, .42, .12, .60, .85, .05, .10];
const ENC = new Uint8Array(4097); for (let i = 0; i <= 4096; i++) { const v = (i / 4096) ** 2; ENC[i] = Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)); }

// A body keeps its texture layout, so a new colour on the same body skips that work.
const layouts = new WeakMap(), room = new Map();
function layoutOf(body, size) { let m = layouts.get(body); if (m?.size !== size) layouts.set(body, m = { ...unwrap(body.pos, body.normal, body.tri, size), size }); return m; }
// Large work arrays are kept between creatures: asking the system for fresh ones costs more than the work itself.
function scratch(name, Type, n, fill = 0) { let a = room.get(name); if (!a || a.length !== n) room.set(name, a = new Type(n)); a.fill(fill); return a; }

export function bake(body0, ph, extras0 = [], { size = 1024, hairs = 2000 } = {}) {
  const now = () => performance.now(), ms = {}; let t0 = now(); const lap = k => { const t = now(); ms[k] = Math.round(t - t0); t0 = t; };
  const S = ph.state || {}, wet = S.wet || 0, moss = 0, looks = looksOf(ph, layer), base = looks.list[0], coverA = COVERS[ph.cover] ?? 0, coverB = COVERS[ph.second?.cover] ?? coverA, coverH = COVERS[ph.head_cover] ?? null;
  const map = layoutOf(body0, size); lap('layout');
  const coat = paint(body0, ph, looks), look = belongs(coat, body0.count), laid = looks.list.some(l => l.over) ? layers(body0, looks, look) : null, sleek = polished(looks, coverA), body1 = laid ? { ...body0, ...laid.shape } : body0, body = sleek ? { ...body1, normal: polish(body1, look, sleek) } : body1; lap('coat');
  const extras = extras0.map(e => dress(e, ph, base)), box = bounds(body.pos), M = mood(ph.scene, ph.habitat), shade = new Shade([body, ...extras.filter(e => e.pos.length)], box), light = lightOf(body, shade, M, body.ao); smoothLight(light, body.tri); lap('light');
  const { out: color, kinds } = texture(body0, ph, map, coat, { size, coverA, coverB, coverH, wet, moss, scale: S.scale || 92, looks, laid }, lap);
  const src = map.source, take = (A, w, Type = A.constructor) => { const o = new Type(src.length * w); for (let i = 0; i < src.length; i++) for (let k = 0; k < w; k++) o[i * w + k] = A[src[i] * w + k]; return o; };
  // Shine is one number for the whole skin, or one per corner when parts differ.
  const shiny = c => kindOf(c) ? 0 : Math.max(GLOSS[c] ?? .1, wet * (c === 4 ? .45 : .7)), mixed = looks.list.length > 1 || laid; let glossAt = null; if (mixed) { glossAt = new Float32Array(body.count); for (let i = 0; i < body.count; i++) glossAt[i] = shiny(looks.list[look[i]].cover ?? coverA) * (1 - .9 * (laid ? laid.amount[i] : 0)); }
  const whole = looks.list.length === 1 && SEE[kindOf(base.cover)] ? base.color || (ph.coat.flank || NATURAL.glass).slice(0, 3) : null;
  const skin = { pos: take(body.pos, 3), normal: take(body.normal, 3), uv: map.uv.slice(), tri: map.tri.slice(), light: take(light, 3), joints: take(body.joints, 4, Uint16Array), weights: take(body.weights, 4), part: take(coat.part, 1), gloss: mixed ? 1 : shiny(base.cover ?? coverA), clear: whole };
  if (glossAt) skin.glossAt = take(glossAt, 1);
  // Hair grows only where the coat is still a coat, and not through moss or armour.
  const soft = c => c === 0 || c === 8, vane = (base.cover ?? coverA) === 8, furry = [base.cover ?? coverA, ...(base.cover === null ? [coverB, coverH] : []), ...looks.list.map(l => l.cover)].some(soft) || Object.values(ph.coat).some(r => r[3] > .07 * body0.unit); let len = null;
  if (furry && (!looks.plain || !soft(coverA))) { len = new Float32Array(body.count); for (let i = 0; i < body.count; i++) { const l = looks.list[look[i]], other = coat.blend && coat.blend[i] > 0, c = l.cover ?? (other ? coverB : coverA), have = (other ? coat.other : coat.one)[i * W + 9]; len[i] = soft(c) ? (laid ? 1 - laid.amount[i] : 1) * have : have > .07 * body.unit && !SEE[kindOf(c)] && kindOf(c) !== KIND.energy ? have * .9 : 0; } }          // a metal horse still has a mane and a tail, of metal
  const cards = furry ? hair(body, coat, light, ph, vane, hairs, len, looks.list.some(l => l.color) ? i => looks.list[look[i]].color : null) : null; lap('hair');
  for (const e of extras) e.light = lightOf({ pos: e.pos, normal: e.normal, count: e.pos.length / 3 }, shade, M, null, e.twoSided);
  if (laid) for (const l of laid.list) { const g = grow(l.L, { ...body, light, part: coat.part }, l.m, body.unit, 5, 1, l.here); if (g) extras.push(g); }
  for (const e of [...extras]) if (e.over) { const g = laden(e, body.unit); if (g) extras.push(g); delete e.over; }
  lap('extras'); return { skin, map: { size, color, ...(kinds ? { kind: kinds } : {}) }, hair: cards, hairMap: cards ? hairMap(vane) : null, eyes: body.eyes, eye: gaze(ph), extras: extras.map(e => PART_NAMES.includes(e.part || e.name) ? { part: e.name, ...e } : e), ms, charts: map.charts, box };
}
// Eyes of gold, glass or stone: the ball itself is made of it.
function gaze(ph) { const M = ph.looks?.eyes?.material; if (!M || PAINT[M] === undefined) return ph.eye; const c = ph.looks.eyes.color || NATURAL[M] || [.3, .3, .3]; return { ...ph.eye, mat: KIND[M] || 0, made: c }; }
// The look each corner mostly has.
function belongs({ shares, K }, n) { const o = new Uint8Array(n); if (shares) for (let i = 0; i < n; i++) { let b = -1; for (let k = 0; k < K; k++) if (shares[i * K + k] > b) { b = shares[i * K + k]; o[i] = k; } } return o; }
// Coverings: how much lies at each corner, and the skin raised by it.
function layers(body, looks, look) {
  const n = body.count, U = body.unit, P = body.pos, N = body.normal, amount = new Float32Array(n), free = new Float32Array(n).fill(1), pos = P.slice(), list = looks.list.map(l => l.over && { L: l.over, m: new Float32Array(n), here: new Uint8Array(n) });
  for (const e of body.eyes) for (let i = 0; i < n; i++) { const d = Math.hypot(P[i * 3] - e.at[0], P[i * 3 + 1] - e.at[1], P[i * 3 + 2] - e.at[2]) / e.r; if (d < 3.4) free[i] = Math.min(free[i], smooth(d, 1.7, 3.2)); }
  for (let i = 0; i < n; i++) { const R = i * 24; free[i] *= 1 - clamp((body.regions[R + 2] + body.regions[R + 3] + body.regions[R + 4]) * 1.4) * .95; const l = list[look[i]]; if (!l) continue; l.here[i] = 1; const x = P[i * 3] / U, y = P[i * 3 + 1] / U, z = P[i * 3 + 2] / U, m = l.m[i] = amount[i] = mask(l.L, x, y, z, N[i * 3 + 1], free[i]), h = thick(l.L, m, x, y, z) * U * (.35 + .65 * clamp(body.ao[i])); for (let k = 0; k < 3; k++) pos[i * 3 + k] += N[i * 3 + k] * h; }
  return { amount, free, list: list.filter(Boolean), shape: { pos, normal: normals(pos, body.tri) } };
}
// Mirrors and glass show every bump of a mesh, so their corners turn more smoothly than fur needs.
function polished(looks, whole) { const s = looks.list.map(l => { const k = kindOf(l.cover ?? whole); return k && k !== KIND.crystal && k !== KIND.smoke; }); return s.some(Boolean) ? s : null; }
function polish({ normal, tri, count }, look, on) { let N = normal; for (let pass = 0; pass < 4; pass++) { const s = new Float32Array(N.length); for (let t = 0; t < tri.length; t += 3) { const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3; for (let k = 0; k < 3; k++) { const m = N[a + k] + N[b + k] + N[c + k]; s[a + k] += m; s[b + k] += m; s[c + k] += m; } } for (let i = 0; i < count; i++) { const o = i * 3; if (!on[look[i]]) { s[o] = normal[o]; s[o + 1] = normal[o + 1]; s[o + 2] = normal[o + 2]; continue; } const l = Math.hypot(s[o], s[o + 1], s[o + 2]) || 1; s[o] /= l; s[o + 1] /= l; s[o + 2] /= l; } N = s; } return N; }
function normals(P, I) { const N = new Float32Array(P.length); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (let k = 0; k < 3; k++) { const o = k ? k === 1 ? b : c : a; N[o] += x; N[o + 1] += y; N[o + 2] += z; } } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; }
// Wings, horns, a sting, a beak or fins in their own material. Without one they are made of what the whole creature is made of.
const THROUGH = { 4: 'stone', 7: 'bark', 9: 'metal' };
function dress(e, ph, base) {
  const P = ph.parts?.[e.name] || ph.parts?.[e.part] || {}, own = PAINT[P.material], whole = base.cover ?? (THROUGH[COVERS[ph.cover]] ? COVERS[ph.cover] : null), cover = own ?? whole, over = layer(P.over) || (ph.looks?.all?.over || ph.state?.moss > .05 ? base.over : null), kind = kindOf(cover); if (over) e = { ...e, color: e.color.slice(), over }; if (cover === null || !kind && cover !== 4 && cover !== 7 && cover !== 5) return e;
  const n = e.color.length / 3, U = 1 / (ph.plan?.unit || .75), color = new Float32Array(n * 3), mine = P.color || (own !== undefined ? null : base.color || (ph.coat?.flank || NATURAL[THROUGH[cover]] || [.5, .5, .5]).slice(0, 3)), c = [0, 0, 0], tip = [0, 0, 0]; let mean = 0; for (let i = 0; i < n; i++) mean += .3 * e.color[i * 3] + .55 * e.color[i * 3 + 1] + .15 * e.color[i * 3 + 2]; mean = mean / n || 1;
  for (let i = 0; i < n; i++) { const o = i * 3, x = e.pos[o] * U, y = e.pos[o + 1] * U, z = e.pos[o + 2] * U, l = (.3 * e.color[o] + .55 * e.color[o + 1] + .15 * e.color[o + 2]) / mean, k = SEE[kind] ? .85 + .15 * Math.min(2, l) : .6 + .4 * Math.min(2, l); for (let q = 0; q < 3; q++) tip[q] = c[q] = mine ? mine[q] * k : e.color[o + q]; if (kind) matter(cover, c, x, y, z, .5, e.normal[o + 1], 0); else covering(cover, c, tip, x, y, z, [0, 0, 1], [1, 0, 0], pn(x * 9, y * 9, z * 9), 0, e.normal[o + 1], 1, 0, 0, 92); color.set(c, o); }
  return { ...e, color, gloss: kind ? 0 : cover === 5 ? .6 : .08, ...(kind ? { mat: kind } : {}) };
}
// Moss, frost, crystals or armour on such a part.
function laden(e, U) {
  const n = e.pos.length / 3, m = new Float32Array(n), c = [0, 0, 0], T = [0, 0, 1], X = [1, 0, 0]; for (let i = 0; i < n; i++) { const o = i * 3, x = e.pos[o] / U, y = e.pos[o + 1] / U, z = e.pos[o + 2] / U, up = e.twoSided ? Math.abs(e.normal[o + 1]) : e.normal[o + 1]; m[i] = mask(e.over, x, y, z, up, 1); if (e.over.kind === 'armour') { e.color.set(e.over.color, o); continue; } for (let k = 0; k < 3; k++) c[k] = e.color[o + k]; lay(e.over, c, x, y, z, T, X, up, m[i]); e.color.set(c, o); }
  if (e.over.kind === 'armour') { e.mat = KIND.metal; return null; } return grow(e.over, { ...e, partId: Math.max(0, PART_NAMES.indexOf(e.part || e.name)) }, m, U, 9, .30);
}
function bounds(p) { const min = [9e9, 9e9, 9e9], max = [-9e9, -9e9, -9e9]; for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < min[k]) min[k] = p[i]; if (p[i] > max[k]) max[k] = p[i]; } return { min, max }; }
function lightOf(m, shade, M, ao, two) { const n = m.count, L = new Float32Array(n * 3), P = m.pos, N = m.normal, other = [0, 0, 0]; for (let i = 0; i < n; i++) { const o = i * 3, a = ao ? clamp(ao[i]) : 1; lit(L, o, M, shade, P[o], P[o + 1], P[o + 2], N[o], N[o + 1], N[o + 2], a * a); if (two) { lit(other, 0, M, shade, P[o], P[o + 1], P[o + 2], -N[o], -N[o + 1], -N[o + 2], a); for (let k = 0; k < 3; k++) L[o + k] = Math.max(L[o + k], .5 * (L[o + k] + other[k])); } } return L; }
// One gentle pass over the mesh hides the grid the shadow was drawn on.
function smoothLight(L, tri) { const n = L.length / 3, s = new Float32Array(L.length), c = new Uint16Array(n); for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], d = tri[t + 2]; for (let k = 0; k < 3; k++) { const m = L[a * 3 + k] + L[b * 3 + k] + L[d * 3 + k]; s[a * 3 + k] += m; s[b * 3 + k] += m; s[d * 3 + k] += m; } c[a] += 3; c[b] += 3; c[d] += 3; } for (let i = 0; i < n; i++) if (c[i]) for (let k = 0; k < 3; k++) L[i * 3 + k] = s[i * 3 + k] / c[i]; }

function texture(body, ph, map, coat, { size, coverA, coverB, coverH, wet, moss, scale, looks, laid }, lap) {
  const { shares, K } = coat, LL = looks.list, special = LL.some(l => kindOf(l.cover) || l.over?.kind === 'armour') || [coverA, coverB, coverH].some(kindOf), kinds = special ? new Uint8Array(size * size).fill(PLAIN) : null;
  const { uv, source, tri, face, scale: ppu } = map, P = body.pos, N = body.normal, D = body.dir, U = body.unit, area = size * size, T = tri.length / 3, own = scratch('own', Int32Array, area, -1), BU = scratch('u', Float32Array, area), BV = scratch('v', Float32Array, area);
  // 1. Which triangle, and where in it, each texel shows.
  for (let t = 0; t < T; t++) {
    const a = tri[t * 3] * 2, b = tri[t * 3 + 1] * 2, c = tri[t * 3 + 2] * 2, ax = uv[a] * size - .5, ay = uv[a + 1] * size - .5, bx = uv[b] * size - .5, by = uv[b + 1] * size - .5, cx = uv[c] * size - .5, cy = uv[c + 1] * size - .5, det = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(det) < 1e-9) continue; const e = 1 / det, x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .01)), x1 = Math.min(size - 1, Math.floor(Math.max(ax, bx, cx) + .01)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .01)), y1 = Math.min(size - 1, Math.floor(Math.max(ay, by, cy) + .01));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) * e, v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) * e; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const i = y * size + x; own[i] = t; BU[i] = u; BV[i] = v; }
  }
  lap('raster');
  // 2. Fur: noise combed along the groom, in a fine grain and in locks.
  const furA = LL.some(l => (l.cover ?? coverA) === 0), furB = coverB === 0, combing = furA || furB || coverH === 0, head = coverH === null ? null : headOf(body), fine = combing ? scratch('fine', Float32Array, area) : null, lock = combing ? scratch('lock', Float32Array, area) : null;
  if (combing) comb(own, size, tri, source, face, P, D, U, ppu, fine, lock); lap('comb');
  // 3. Colour and height.
  const n = body.count, big = new Float32Array(n), tone = new Float32Array(n), cuts = scars(body, S(ph)), hurt = cuts.length ? new Uint8Array(n) : null; for (let i = 0; i < n; i++) { const x = P[i * 3] / U, y = P[i * 3 + 1] / U, z = P[i * 3 + 2] / U; big[i] = fbm(x * 9, y * 9, z * 9); tone[i] = pn(x * 7, y * 7, z * 7) - .5; if (hurt && scarred(cuts.map(c => ({ ...c, w: c.w + .02 * U })), P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) > 0) hurt[i] = 1; }
  const RGB = scratch('rgb', Float32Array, area * 3), H = scratch('height', Float32Array, area), c = [0, 0, 0], tip = [0, 0, 0], root = [0, 0, 0], Tn = [0, 0, 0], Sn = [0, 0, 0], { one, other, blend, mark, kind } = coat, ink = inkOf(kind, ph.ink) || [.01, .006, .004], v = new Float64Array(W), claw = body.claw, along = body.along, ao = body.ao, FACE = PART_NAMES.indexOf('eyes'), CLAW = [.055, .044, .036];
  let mid = 0; for (let i = 0; i < n; i += 7) mid += .3 * one[i * W] + .55 * one[i * W + 1] + .15 * one[i * W + 2]; mid /= Math.ceil(n / 7);
  for (let i = 0; i < area; i++) {
    const t = own[i]; if (t < 0) continue; const u = BU[i], w = BV[i], q = 1 - u - w, a = source[tri[t * 3]], b = source[tri[t * 3 + 1]], d = source[tri[t * 3 + 2]], A = a * 3, B = b * 3, E = d * 3;
    const px = P[A] * q + P[B] * u + P[E] * w, py = P[A + 1] * q + P[B + 1] * u + P[E + 1] * w, pz = P[A + 2] * q + P[B + 2] * u + P[E + 2] * w, x = px / U, y = py / U, z = pz / U;
    let set = one, cover = coverA; if (blend) { let k = blend[a] * q + blend[b] * u + blend[d] * w; if (k > -1.8 && k < 1.8) k += (pn(x * 60, y * 40, z * 60) - .5) * .9 + (combing ? (lock[i] - .5) * 1.2 + (fine[i] - .5) * 1.4 : (pn(x * 160, y * 110, z * 160) - .5) * 1.4); if (k > 0) { set = other; cover = coverB; } } if (head) { const k = head[a] * q + head[b] * u + head[d] * w; if (k > .02 && k + (pn(x * 45, y * 45, z * 45) - .5) * .5 > .5) cover = coverH; }
    let look = LL[0]; if (shares) { let best = -9, at = 0; for (let k = 0; k < K; k++) { const s = shares[a * K + k] * q + shares[b * K + k] * u + shares[d * K + k] * w; if (s < .01) continue; const e = s > .985 ? 9 : s + (pn(x * 26 + k * 9, y * 26, z * 26) - .5) * .55 + (pn(x * 95, y * 95 + k * 7, z * 95) - .5) * .35; if (e > best) { best = e; at = k; } } look = LL[at]; } if (look.cover !== null) cover = look.cover;
    const oa = a * W, ob = b * W, od = d * W; for (let k = 0; k < W; k++) v[k] = set[oa + k] * q + set[ob + k] * u + set[od + k] * w; if (look.color) { const l = .3 * v[0] + .55 * v[1] + .15 * v[2], g = clamp(.80 + .20 * l / (mid || 1), .7, 1.25); for (let k = 0; k < 3; k++) { v[k] = look.color[k] * g; v[3 + k] = Math.min(1, look.color[k] * 1.35 * g); v[6 + k] = look.color[k] * .5 * g; } } c[0] = v[0]; c[1] = v[1]; c[2] = v[2]; let stuff = kinds ? kindOf(cover) : 0, tilt = 0; const len = v[9], cl = claw[a] * q + claw[b] * u + claw[d] * w, o = ao[a] * q + ao[b] * u + ao[d] * w, B0 = big[a] * q + big[b] * u + big[d] * w, tn = tone[a] * q + tone[b] * u + tone[d] * w, m = mark[a] * q + mark[b] * u + mark[d] * w; let h = 0;
    if (kind && !look.color && look.cover === null && !stuff) patterned(c, px, py, pz, along[a] * q + along[b] * u + along[d] * w, m, kind, ink, 1);
    const scar = hurt && (hurt[a] || hurt[b] || hurt[d]) ? scarred(cuts, px, py, pz) : 0;
    if (cover === 0) {
      const bare = 1 - smooth(len, .0008, .0032), deep = smooth(len / U, .010, .040), f = fine[i], l = lock[i], r = .30 + .45 * deep; let s = clamp(mix(f, .62 * f + .38 * l, .3 + .7 * deep));
      if (bare < 1) { const lift = smooth(s, .12, .60), light = smooth(f, 1 - v[10] * 1.1, 1.02) * .75; for (let k = 0; k < 3; k++) c[k] = mix(c[k] * mix(mix(1, clamp(v[6 + k] / Math.max(1e-4, v[k]), .2, 2), r), 1, lift), kind ? c[k] * clamp(v[3 + k] / Math.max(1e-4, v[k]), .5, 2.2) : v[3 + k], light); const g = mix(.96 + .10 * l, .74 + .46 * l, deep) * mix(.84 + .24 * s, .56 + .62 * s, deep) * (1 - .42 * wet) * (1 + .30 * tn) * (1 - bare) + bare; c[0] *= g * (1 + .07 * tn); c[1] *= g; c[2] *= g * (1 - .10 * tn); h = s * mix(.0010, .0034, deep) * (1 - bare); }
      if (bare > 0) { const k = .95 + .10 * pn(x * 120, y * 120, z * 120); c[0] *= mix(1, k, bare); c[1] *= mix(1, k, bare); c[2] *= mix(1, k, bare); h += bare * .0005 * pn(x * 170, y * 170, z * 170); }
    } else {
      let tx = D[A] * q + D[B] * u + D[E] * w, ty = D[A + 1] * q + D[B + 1] * u + D[E + 1] * w, tz = D[A + 2] * q + D[B + 2] * u + D[E + 2] * w, l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const nx = N[A] * q + N[B] * u + N[E] * w, ny = N[A + 1] * q + N[B + 1] * u + N[E + 1] * w, nz = N[A + 2] * q + N[B + 2] * u + N[E + 2] * w; Tn[0] = tx; Tn[1] = ty; Tn[2] = tz; Sn[0] = ty * nz - tz * ny; Sn[1] = tz * nx - tx * nz; Sn[2] = tx * ny - ty * nx; tip[0] = v[3]; tip[1] = v[4]; tip[2] = v[5];
      if (stuff) { const g = matter(cover, c, x, y, z, B0, ny, wet); h = g[0]; tilt = g[1]; if (g[2]) stuff = 0; } else {
      const smoothSkin = v[11] > .3 && cover !== 4 && cover !== 7 && cover !== 6 ? 1 : cover; h = covering(smoothSkin, c, tip, x, y, z, Tn, Sn, B0, coat.part[a] < 3 ? 1 : 0, ny, o, wet, moss, scale); c[0] *= 1 + .18 * tn; c[1] *= 1 + .16 * tn; c[2] *= 1 + .12 * tn; }
    }
    if (scar) { const k = scar * .7, s = .8 + .4 * pn(x * 160, y * 160, z * 160); c[0] = mix(c[0], (cover === 4 ? .16 : .42) * s, k); c[1] = mix(c[1], (cover === 4 ? .15 : .20) * s, k); c[2] = mix(c[2], (cover === 4 ? .14 : .17) * s, k); h -= .002 * scar; }
    if (cl > .05 && !look.color && cover !== 4 && cover !== 7 && !stuff) { const k = smooth(cl, .25, .6), s = .75 + .5 * pn(x * 22, y * 90, z * 22); for (let j = 0; j < 3; j++) c[j] = mix(c[j], CLAW[j] * s, k); h *= 1 - k; }
    if (cl < -.05) { const k = smooth(-cl, .25, .6); for (let q = 0; q < 3; q++) c[q] = mix(c[q], [.62, .55, .42][q], k); h *= 1 - k; }          // teeth
    if (look.over) { const tx = D[A] * q + D[B] * u + D[E] * w, ty = D[A + 1] * q + D[B + 1] * u + D[E + 1] * w, tz = D[A + 2] * q + D[B + 2] * u + D[E + 2] * w, l = Math.hypot(tx, ty, tz) || 1, nx = N[A] * q + N[B] * u + N[E] * w, ny = N[A + 1] * q + N[B + 1] * u + N[E + 1] * w, nz = N[A + 2] * q + N[B + 2] * u + N[E + 2] * w; Tn[0] = tx / l; Tn[1] = ty / l; Tn[2] = tz / l; Sn[0] = Tn[1] * nz - Tn[2] * ny; Sn[1] = Tn[2] * nx - Tn[0] * nz; Sn[2] = Tn[0] * ny - Tn[1] * nx; const m = mask(look.over, x, y, z, ny, laid.free[a] * q + laid.free[b] * u + laid.free[d] * w); if (m > .01) { const g = lay(look.over, c, x, y, z, Tn, Sn, ny, m); h = h * (1 - g[2]) + g[0]; if (g[1] !== 255) { stuff = g[1] >> 4; tilt = g[1] & 15; } else if (g[2] > .45) stuff = 0; } }
    if (stuff) kinds[i] = stuff << 4 | tilt;
    const j = i * 3; RGB[j] = c[0]; RGB[j + 1] = c[1]; RGB[j + 2] = c[2]; H[i] = h;
  }
  lap('shade');
  // 4. Relief: light the small bumps from the key light's side and paint the result in.
  const out = new Uint8ClampedArray(area * 4), dir = Array.from({ length: 6 }, (_, f) => { const F = FLAT[f >> 1]; return [SUN[F[0]], SUN[F[1]]]; }), k = ppu * U * .5 * .85;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { const t = own[i]; if (t < 0) continue; const h = H[i], L = x && own[i - 1] >= 0 ? H[i - 1] : h, R = x < size - 1 && own[i + 1] >= 0 ? H[i + 1] : h, B = y && own[i - size] >= 0 ? H[i - size] : h, F = y < size - 1 && own[i + size] >= 0 ? H[i + size] : h, s = dir[face[t]]; let g = -((R - L) * s[0] + (F - B) * s[1]) * k; g = 1 + (g > 0 ? .75 * g / (1 + g) : .85 * g / (1 - g)); const o = i * 4, j = i * 3; out[o] = ENC[(Math.sqrt(clamp(RGB[j] * g)) * 4096) | 0]; out[o + 1] = ENC[(Math.sqrt(clamp(RGB[j + 1] * g)) * 4096) | 0]; out[o + 2] = ENC[(Math.sqrt(clamp(RGB[j + 2] * g)) * 4096) | 0]; out[o + 3] = 255; }
  // 5. Colours run on past every cut, so filtering never picks up emptiness.
  let edge = []; for (let i = 0; i < area; i++) if (out[i * 4 + 3] === 0) { const x = i % size; if (x && out[i * 4 - 1] || x < size - 1 && out[i * 4 + 7] || i >= size && out[(i - size) * 4 + 3] || i < area - size && out[(i + size) * 4 + 3]) edge.push(i); }
  for (let pass = 0; pass < 5 && edge.length; pass++) { const vals = new Uint8Array(edge.length * 3), next = []; edge.forEach((i, e) => { let r = 0, g = 0, b = 0, n = 0; const x = i % size, y = (i / size) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= size || Y >= size) continue; const o = (Y * size + X) * 4; if (out[o + 3]) { r += out[o]; g += out[o + 1]; b += out[o + 2]; n++; } } vals[e * 3] = r / n; vals[e * 3 + 1] = g / n; vals[e * 3 + 2] = b / n; }); edge.forEach((i, e) => { const o = i * 4; out[o] = vals[e * 3]; out[o + 1] = vals[e * 3 + 1]; out[o + 2] = vals[e * 3 + 2]; out[o + 3] = 255; }); if (pass < 4) { for (const i of edge) { const x = i % size; if (x && !out[i * 4 - 1]) { out[i * 4 - 1] = 1; next.push(i - 1); } if (x < size - 1 && !out[i * 4 + 7]) { out[i * 4 + 7] = 1; next.push(i + 1); } if (i >= size && !out[(i - size) * 4 + 3]) { out[(i - size) * 4 + 3] = 1; next.push(i - size); } if (i < area - size && !out[(i + size) * 4 + 3]) { out[(i + size) * 4 + 3] = 1; next.push(i + size); } } for (const i of next) out[i * 4 + 3] = 0; } edge = next; }
  // Far mip levels average in the empty ground: give it the creature's own middle colour.
  let r = 0, g = 0, b = 0, m = 0; for (let i = 0; i < area; i += 37) if (own[i] >= 0) { r += out[i * 4]; g += out[i * 4 + 1]; b += out[i * 4 + 2]; m++; } m ||= 1; for (let i = 0; i < area; i++) if (!out[i * 4 + 3]) { out[i * 4] = r / m; out[i * 4 + 1] = g / m; out[i * 4 + 2] = b / m; out[i * 4 + 3] = 255; }
  if (kinds) for (let pass = 0; pass < 3; pass++) { const near = kinds.slice(); for (let i = size; i < area - size; i++) if (own[i] < 0 && near[i] === PLAIN) { const j = near[i - 1] !== PLAIN ? i - 1 : near[i + 1] !== PLAIN ? i + 1 : near[i - size] !== PLAIN ? i - size : near[i + size] !== PLAIN ? i + size : -1; if (j >= 0) kinds[i] = near[j]; } }
  lap('relief'); return { out, kinds };
}
const S = ph => ph.state?.scars || 0;
// How much each corner belongs to the head: it follows the head bone or one of the bones that hang from it.
function headOf({ bones, joints, weights, count }) { const on = bones.map(b => /^(head|skull)/.test(b.name)); bones.forEach((b, i) => { let p = i; for (let k = 0; k < 40 && p >= 0; k++) { if (on[p]) { on[i] = true; break; } p = bones[p].parent; } }); const o = new Float32Array(count); for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) if (on[joints[i * 4 + k]]) o[i] += weights[i * 4 + k]; return o; }

// Smears noise along the hair direction inside each piece of skin.
function comb(own, size, tri, source, face, P, D, U, ppu, fine, lock) {
  const area = size * size, dx = new Float32Array(tri.length / 3), dy = new Float32Array(tri.length / 3), white = scratch('white', Float32Array, area), soft = scratch('soft', Float32Array, area);
  for (let t = 0; t < dx.length; t++) { const F = FLAT[face[t] >> 1]; let u = 0, v = 0; for (let j = 0; j < 3; j++) { const q = source[tri[t * 3 + j]] * 3; u += D[q + F[0]]; v += D[q + F[1]]; } const l = Math.hypot(u, v) || 1; dx[t] = u / l; dy[t] = v / l; }
  let s = 77; for (let i = 0; i < area; i++) { if (own[i] < 0) continue; s = (Math.imul(s, 1664525) + 1013904223) >>> 0; white[i] = s / 4294967296; }
  // Locks are a few texels wide.
  const c = 1 / 3.4; for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { if (own[i] < 0) continue; const X = x * c, Y = y * c, a = X | 0, b = Y | 0, u = X - a, v = Y - b, p = BLOCK[(b * 97 + a) & 32767], q = BLOCK[(b * 97 + a + 1) & 32767], r = BLOCK[(b * 97 + 97 + a) & 32767], w = BLOCK[(b * 97 + 98 + a) & 32767]; soft[i] = p + (q - p) * u + (r + (w - r) * u - p - (q - p) * u) * v; }
  const run = (from, to, steps, stride, gain) => { for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { if (own[i] < 0) continue; let sum = from[i] * 1.2, w = 1.2; for (let way = -1; way <= 1; way += 2) { let X = x + .5, Y = y + .5, t = own[i]; for (let k = 1; k <= steps; k++) { X += dx[t] * way * stride; Y += dy[t] * way * stride; const j = (Y | 0) * size + (X | 0), e = own[j]; if (e === undefined || e < 0) break; const g = 1 - .6 * k / steps; sum += from[j] * g; w += g; t = e; } } const v = (sum / w - .5) * gain + .5; to[i] = v < 0 ? 0 : v > 1 ? 1 : v; } };
  run(white, fine, 7, 1, 2.7); run(soft, lock, 7, 2, 2.4);
}
