// A neck suits the head it carries. The trunk's own neck takes the length, the lean and, ring by ring, the girth of the neck the
// head was sculpted with, and fades back into the shoulders it grows from. The same rule serves every head on every trunk.
import { add, cross, dot, len, mix, mul, pitch, sub, unit } from './pose.js';
import { outline } from './skin.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, tilt = v => Math.atan2(v[1], v[2]), BINS = 13;

// Before the trunk is laid out: how far its neck leans and how long it grows to meet a head that was not born on it.
export function suit(T, part, head, H, U) {
  if (!head || part.donor === head.donor) return T; const s = U * (T.size ?? 1) / part.height, N = T.neck || {}, b = part.bones, [nb] = head.bones, hs = U / head.height * (H.size ?? 1), own = i => len(sub(b[i].tail, b[i].head)) * s * (N.length ?? 1), want = len(sub(nb.tail, nb.head)) * hs;
  const now = tilt(sub(b[5].tail, b[5].head)) + (N.pitch || 0) + (T.pitch || 0) * (part.upright ? 1 : .35), lean = clamp((tilt(sub(nb.tail, nb.head)) - now) * .42, -.62, .5), tip = clamp(mix([own(5)], [want], .72)[0], own(5) * .55, Math.max(own(5) * 1.2, .13 * U)) / own(5), base = clamp(.55 + .45 * tip, .7, 1.6);
  return { ...T, neck: { ...N, pitch: (N.pitch || 0) + lean, length: (N.length ?? 1) * base, tip: tip / base } };
}
// Where a head leaves its neck: the shortest single line round it, wherever the throat and the nape put it.
export function waist(m, root, h1) {
  let best = null; const D = sub(h1, root); for (const a of [0, -.3, -.6, -.9, .3]) for (const t of [.5, .36, .7]) { const cut = { at: mix(root, h1, t), dir: unit(pitch(D, a)) }, lines = outline(m, cut); if (lines.length !== 1) continue; const L = lines[0], long = L.reduce((s, p, i) => s + len(sub(p, L[(i + 1) % L.length])), 0), cost = long * (1 + .22 * Math.abs(a) + .10 * Math.abs(t - .45)); if (!best || cost < best.cost) best = { cost, dir: cut.dir, at: mul(L.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / L.length) }; } return best;
}
// How much of a head part is neck, spread softly over its skin.
export function neckness(p) {
  if (p.neckness) return p.neckness; const n = p.count, W = new Float32Array(n), m = new Float32Array(n), a = new Float32Array(n); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] === 0) W[i] += p.weights[i * 4 + j];
  for (let it = 0; it < (p.donor === 'owl' ? 60 : 24); it++) { a.fill(0); m.fill(0); for (let t = 0; t < p.tri.length; t += 3) for (let k = 0; k < 3; k++) { const x = p.tri[t + k], y = p.tri[t + (k + 1) % 3]; a[x] += W[y]; m[x]++; } for (let i = 0; i < n; i++) if (m[i]) W[i] = W[i] * .5 + a[i] / m[i] * .5; } return p.neckness = W;
}
// A head without a neck of its own bends over its whole nape, not along one line.
export function supple(p) {
  if (p.supple || p.donor !== 'owl') return p; const W = neckness(p), J = p.joints.slice(), V = p.weights.slice(); for (let i = 0; i < p.count; i++) { V.set([W[i], 1 - W[i], 0, 0], i * 4); J.set([0, 1, 0, 0], i * 4); } return Object.assign(p, { supple: true, joints: J, weights: V });
}
// Mean distance of the skin from a line, by direction around it. Both sides of the body are read as one.
export function profile(pos, at, dir, slab, most = 9) {
  const d = unit(dir), up = unit(sub([0, 1, 0], mul(d, d[1]))), S = Array.from({ length: BINS }, () => []); if (!isFinite(up[0]) || Math.abs(d[1]) > .985) up.splice(0, 3, ...unit(cross(d, [1, 0, 0])).map(v => -v));
  for (let i = 0; i < pos.length; i += 3) { const q = [pos[i] - at[0], pos[i + 1] - at[1], pos[i + 2] - at[2]], h = dot(q, d); if (Math.abs(h) > slab) continue; const u = dot(q, up), r = Math.hypot(q[0], u); if (r > most || r < 1e-5) continue; const a = Math.atan2(Math.abs(q[0]), u) / Math.PI * (BINS - 1), k = Math.round(a); S[k].push(r); }
  const R = S.map(v => v.length > 1 ? v.sort((a, b) => a - b)[Math.floor(v.length * .4)] : 0), good = R.map((v, k) => v ? k : -1).filter(k => k >= 0); if (good.length < 4) return null; for (let k = 0; k < BINS; k++) if (!R[k]) { const a = good.filter(g => g < k).at(-1) ?? good.find(g => g > k), b = good.find(g => g > k) ?? a; R[k] = a === b ? R[a] : R[a] + (R[b] - R[a]) * (k - a) / (b - a); }
  const soft = R.map((v, k) => (R[Math.max(0, k - 1)] + 2 * v + R[Math.min(BINS - 1, k + 1)]) / 4), mean = soft.reduce((s, v) => s + v, 0) / BINS; return { d, up, R: soft, mean, read: (x, u) => { const a = Math.atan2(Math.abs(x), u) / Math.PI * (BINS - 1), k = Math.min(BINS - 2, Math.floor(a)); return soft[k] + (soft[k + 1] - soft[k]) * (a - k); } };
}
// The skin of the trunk's neck moves out or in, by direction, until it runs into the ring `to`; shoulders and chest stay where they are.
export function taper(mesh, joints, seam, from, to, girth, U) {
  const axis = mix(joints[5], joints[6], clamp(dot(sub(seam, joints[5]), sub(joints[6], joints[5])) / (len(sub(joints[6], joints[5])) ** 2 || 1), -.5, 1.5)), off = sub(seam, axis), gap = Math.max(...from.R.map((v, k) => Math.abs(v - to.R[k]))), line = [seam]; for (let i = 5; i >= 1; i--) if (dot(sub(seam, joints[i]), sub(joints[Math.min(6, i + 1)], joints[i])) > 0) line.push(i > 3 ? add(joints[i], off, (i - 3) / 2 * .9) : joints[i]);
  const total = line.slice(1).reduce((s, p, i) => s + len(sub(p, line[i])), 0), zone = Math.min(total * .92, Math.max(len(sub(seam, joints[4])) * 1.05, gap * 1.7, .10 * U)), wide = Math.max(...from.R, ...to.R, girth * 1.15), P = mesh.pos;
  for (let i = 0; i < P.length; i += 3) {
    const p = [P[i], P[i + 1], P[i + 2]]; let best = 1e9, c = null, s = 0, run = 0, beyond = dot(sub(p, seam), from.d); if (beyond > 0) { c = add(seam, from.d, beyond); s = 0; } else for (let k = 0; k + 1 < line.length; k++) { const a = line[k], e = sub(line[k + 1], a), L = len(e) || 1, t = clamp(dot(sub(p, a), e) / L / L, 0, 1), q = add(a, e, t), m = len(sub(p, q)); if (m < best) { best = m; c = q; s = run + t * L; } run += L; }
    if (s >= zone) continue; const v = sub(p, c), r = len(v); if (r < 1e-6) continue; const u = dot(v, from.up), a = from.read(v[0], u), b = to.read(v[0], u), e = ease(1 - s / zone) * (1 - ease((r - wide * 1.25) / (wide * 1.1))), under = beyond > 0 ? 1 - .4 * ease(beyond / (.07 * U)) : 1, k = (r <= a ? (b - a) * r / a : b - r) * e, back = (r + k) * (under - 1); for (let j = 0; j < 3; j++) P[i + j] += v[j] / r * (k + back);
  }
}
