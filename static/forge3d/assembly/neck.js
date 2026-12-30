// A neck suits the head it carries. The trunk's own neck takes the length, the lean and, ring by ring, the girth of the neck the
// head was sculpted with, and fades back into the shoulders it grows from. The same rule serves every head on every trunk.
import { add, cross, dot, len, mix, mul, normals, pitch, radius, sub, unit } from './pose.js';
import { REGION } from './grown.js';
import { outline } from './skin.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, tilt = v => Math.atan2(v[1], v[2]), BINS = 13;

// Before the trunk is laid out: how far its neck leans and how long it grows to meet a head that was not born on it.
export function suit(T, part, head, H, U) {
  if (!head || part.donor === head.donor) return T; const s = U * (T.size ?? 1) / part.height, N = T.neck || {}, b = part.bones, [nb] = head.bones, hs = U / head.height * (H.size ?? 1), own = i => len(sub(b[i].tail, b[i].head)) * s * (N.length ?? 1), want = len(sub(nb.tail, nb.head)) * hs;
  const now = tilt(sub(b[5].tail, b[5].head)) + (N.pitch || 0) + (T.pitch || 0) * (part.upright ? 1 : .35), lean = clamp((tilt(sub(nb.tail, nb.head)) - now) * .42, -.62, .5), tip = clamp(mix([own(5)], [want], .72)[0], own(5) * .55, Math.max(own(5) * 1.2, .13 * U)) / own(5), base = clamp(.55 + .45 * tip, .7, 1.6);
  return { ...T, neck: { ...N, pitch: (N.pitch || 0) + lean, length: (N.length ?? 1) * base, tip: tip / base } };
}
// A borrowed neck is as slim against its length as on its own animal: the skin of the neck draws in toward the line of its
// bones, most along the middle and not at all where it meets the shoulders.
export function slimNeck(top, r) {
  const [a, b, c] = [4, 5, 6].map(i => top.joints[i]), want = (len(sub(b, a)) + len(sub(c, b))) / 2 / top.spec.neck.slim, f = clamp(want / (r || 1), .66, 1); if (f > .97) return;
  const neck = new Set([top.ids[4], top.ids[5]]), M = top.mesh, P = M.pos;
  for (let i = 0; i < P.length / 3; i++) { let w = 0; for (let j = 0; j < 4; j++) if (neck.has(M.joints[i * 4 + j])) w += M.weights[i * 4 + j]; if (w <= 0) continue;
    const p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; let near = null, best = 1e9; for (const [u, v] of [[a, b], [b, c]]) { const e = sub(v, u), t = clamp(((p[0] - u[0]) * e[0] + (p[1] - u[1]) * e[1] + (p[2] - u[2]) * e[2]) / (len(e) ** 2 || 1), 0, 1), q = add(u, e, t), d = len(sub(p, q)); if (d < best) { best = d; near = q; } }
    const k = 1 + (f - 1) * ease(w * 1.25); for (let j = 0; j < 3; j++) P[i * 3 + j] = near[j] + (p[j] - near[j]) * k; }
  M.normal = normals(P, M.tri); if (top.bare !== M) top.bare.pos = P;
}
// Where a head leaves its neck: the shortest single line round it, wherever the throat and the nape put it.
export function waist(m, root, h1, p) {
  let best = null; const D = sub(h1, root), skull = []; for (let i = 0; i < p.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] === 1) w += p.weights[i * 4 + j]; if (w > .85) skull.push(i); } for (const a of [0, -.3, -.6, -.9, .3]) for (const t of [.5, .36, .7]) { const cut = { at: mix(root, h1, t), dir: unit(pitch(D, a)) }, lines = outline(m, cut); if (lines.length !== 1) continue; const L = lines[0], long = L.reduce((s, p, i) => s + len(sub(p, L[(i + 1) % L.length])), 0), lost = skull.reduce((s, i) => s + (dot(sub([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], cut.at), cut.dir) < 0), 0) / (skull.length || 1), cost = long * (1 + .22 * Math.abs(a) + .10 * Math.abs(t - .45) + 12 * Math.max(0, lost - .02)); if (globalThis.FORGE_WAIST) console.log('waist', a, t, long.toFixed(3), lost.toFixed(3), cost.toFixed(3));          // a line across the skull is short too, but it would leave part of the head behind
     if (!best || cost < best.cost) best = { cost, dir: cut.dir, at: mul(L.reduce((s, p) => add(s, p), [0, 0, 0]), 1 / L.length) }; } return best;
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
  const d = unit(dir), up = unit(sub([0, 1, 0], mul(d, d[1]))), side = unit(cross(d, up)), S = Array.from({ length: BINS }, () => []); if (!isFinite(up[0]) || Math.abs(d[1]) > .985) up.splice(0, 3, ...unit(cross(d, [1, 0, 0])).map(v => -v));
  for (let i = 0; i < pos.length; i += 3) { const q = [pos[i] - at[0], pos[i + 1] - at[1], pos[i + 2] - at[2]], h = dot(q, d); if (Math.abs(h) > slab) continue; const u = dot(q, up), x = dot(q, side), r = Math.hypot(x, u); if (r > most || r < 1e-5) continue; const a = Math.atan2(Math.abs(x), u) / Math.PI * (BINS - 1), k = Math.round(a); S[k].push(r); }
  const R = S.map(v => v.length > 1 ? v.sort((a, b) => a - b)[Math.floor(v.length * .4)] : 0), good = R.map((v, k) => v ? k : -1).filter(k => k >= 0); if (good.length < 4) return null; for (let k = 0; k < BINS; k++) if (!R[k]) { const a = good.filter(g => g < k).at(-1) ?? good.find(g => g > k), b = good.find(g => g > k) ?? a; R[k] = a === b ? R[a] : R[a] + (R[b] - R[a]) * (k - a) / (b - a); }
  const soft = R.map((v, k) => (R[Math.max(0, k - 1)] + 2 * v + R[Math.min(BINS - 1, k + 1)]) / 4), mean = soft.reduce((s, v) => s + v, 0) / BINS; return { d, up, side, R: soft, mean, read: (x, u) => { const a = Math.atan2(Math.abs(x), u) / Math.PI * (BINS - 1), k = Math.min(BINS - 2, Math.floor(a)); return soft[k] + (soft[k + 1] - soft[k]) * (a - k); } };
}
// The skin of the trunk's neck moves out or in, by direction, until it runs into the ring `to`; shoulders and chest stay where they are.
// torso: the bones of the trunk itself. Arms that hang in front of a neck which points forward are not part of it.
export function taper(mesh, joints, seam, from, to, girth, U, torso) {
  const axis = mix(joints[5], joints[6], clamp(dot(sub(seam, joints[5]), sub(joints[6], joints[5])) / (len(sub(joints[6], joints[5])) ** 2 || 1), -.5, 1.5)), off = sub(seam, axis), gap = Math.max(...from.R.map((v, k) => Math.abs(v - to.R[k]))), line = [seam]; for (let i = 5; i >= 1; i--) if (dot(sub(seam, joints[i]), sub(joints[Math.min(6, i + 1)], joints[i])) > 0) line.push(i > 3 ? add(joints[i], off, (i - 3) / 2 * .9) : joints[i]);
  const total = line.slice(1).reduce((s, p, i) => s + len(sub(p, line[i])), 0), zone = Math.min(total * .92, Math.max(len(sub(seam, joints[4])) * 1.05, gap * 1.7, .10 * U)), wide = Math.max(...from.R, ...to.R, girth * 1.15), P = mesh.pos;
  for (let i = 0; i < P.length; i += 3) {
    if (torso && mesh.joints) { let w = 0; for (let j = 0; j < 4; j++) if (torso.has(mesh.joints[i / 3 * 4 + j])) w += mesh.weights[i / 3 * 4 + j]; if (w < .5) continue; }
    const p = [P[i], P[i + 1], P[i + 2]]; let best = 1e9, c = null, s = 0, run = 0, beyond = dot(sub(p, seam), from.d); if (beyond > 0) { c = add(seam, from.d, beyond); s = 0; } else for (let k = 0; k + 1 < line.length; k++) { const a = line[k], e = sub(line[k + 1], a), L = len(e) || 1, t = clamp(dot(sub(p, a), e) / L / L, 0, 1), q = add(a, e, t), m = len(sub(p, q)); if (m < best) { best = m; c = q; s = run + t * L; } run += L; }
    if (s >= zone) continue; const v = sub(p, c), r = len(v); if (r < 1e-6) continue; const u = dot(v, from.up), x = dot(v, from.side), a = from.read(x, u), b = to.read(x, u), e = ease(1 - s / zone) * (1 - ease((r - wide * 1.25) / (wide * 1.1))), under = beyond > 0 ? 1 - .4 * ease(beyond / (.07 * U)) : 1, k = (r <= a ? (b - a) * r / a : b - r) * e, back = (r + k) * (under - 1); for (let j = 0; j < 3; j++) P[i + j] += v[j] / r * (k + back);
  }
}
// A head without outer ears: the skin that made the ear is drawn flat like a drumhead across the ring it grew from, once per part, so
// the rest of the head keeps its exact sculpted skin. A rabbit's ears lie along its back and were cut off with the body: a body that
// carries another head, or a rabbit with other ears, loses them the same way.
export function noEars(p) {
  if (p.smooth) return p.smooth; const n = p.count, ear = new Uint8Array(n), start = new Int32Array(n + 1), pos = Float32Array.from(p.pos), regions = Float32Array.from(p.regions), joints = p.joints.slice(), weights = p.weights.slice(), [e0, e1, nape] = [REGION.ear_in, REGION.ear_out, REGION.nape], lying = p.name === 'trunk_rabbit', near = (i, k) => lying ? p.pos[i * 3 + 1] > .70 - (k - 1.35) * .16 && p.pos[i * 3 + 2] > .30 : [2, 3].some(b => len(sub([p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]], p.bones[b].head)) < k * len(sub(p.bones[b].tail, p.bones[b].head)));
  for (let i = 0; i < n; i++) { if (lying) { ear[i] = +near(i, 1.35); continue; } let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] === 2 || p.joints[i * 4 + j] === 3) w += p.weights[i * 4 + j]; if ((w > .12 || regions[i * 24 + e0] + regions[i * 24 + e1] > .4) && near(i, 1.35)) ear[i] = 1; }          // the ear itself: on a thick coat its bone also moves the cheek, which stays as it is
  for (let t = 0; t < p.tri.length; t++) start[p.tri[t] + 1]++; for (let i = 0; i < n; i++) start[i + 1] += start[i]; const at = start.slice(), to = new Int32Array(p.tri.length); for (let t = 0; t < p.tri.length; t += 3) for (let k = 0; k < 3; k++) to[at[p.tri[t + k]]++] = p.tri[t + (k + 1) % 3];
  for (let g = 0; g < 2; g++) { const more = []; for (let i = 0; i < n; i++) if (!ear[i] && near(i, 1.6)) for (let e = start[i]; e < start[i + 1]; e++) if (ear[to[e]]) { more.push(i); break; } for (const i of more) ear[i] = 1; }
  const live = []; for (let i = 0; i < n; i++) if (ear[i]) live.push(i); for (let it = 0; it < 400; it++) for (let g = 0; g < live.length; g++) { const i = live[it & 1 ? live.length - 1 - g : g], m = start[i + 1] - start[i]; if (!m) continue; for (let c = 0; c < 3; c++) { let a = 0; for (let e = start[i]; e < start[i + 1]; e++) a += pos[to[e] * 3 + c]; pos[i * 3 + c] += (a / m - pos[i * 3 + c]) * 1.6; } }
  // A drumhead is flat and a skull is not: each patch swells a little, most in its middle.
  const swell = new Float32Array(n), out = normals(pos, p.tri); for (let it = 0; it < 160; it++) for (const i of live) { const m = start[i + 1] - start[i]; if (!m) continue; let a = 0; for (let e = start[i]; e < start[i + 1]; e++) a += swell[to[e]]; swell[i] = a / m + 1; }
  for (const side of [-1, 1]) { const own = live.filter(i => pos[i * 3] * side > 0), c = [0, 1, 2].map(k => own.reduce((a, i) => a + pos[i * 3 + k], 0) / (own.length || 1)), r = Math.max(0, ...own.map(i => len(sub([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], c)))), most = Math.max(1e-6, ...own.map(i => swell[i])); for (const i of own) for (let k = 0; k < 3; k++) pos[i * 3 + k] += out[i * 3 + k] * r * .3 * swell[i] / most; }
  for (const i of live) { regions[i * 24 + nape] += regions[i * 24 + e0] + regions[i * 24 + e1]; regions[i * 24 + e0] = regions[i * 24 + e1] = 0; if (!lying) for (let j = 0; j < 4; j++) if (joints[i * 4 + j] === 2 || joints[i * 4 + j] === 3) joints[i * 4 + j] = 1; }
  return p.smooth = { ...p, pos, regions, joints, weights, normal: normals(pos, p.tri), ao: p.ao.map((a, i) => ear[i] ? Math.max(a, .9) : a), neckness: null, deltas: Object.fromEntries(Object.entries(p.deltas || {}).filter(([k]) => !/^ear/.test(k))) };
}
// An upright body carries its head where a face can be read: not smaller than a share of its standing height (face.least), its chin clear
// of the shoulders by as much neck as it was given, and its face not hidden behind a deep chest. Returns the size of the head and
// the two upper joints of the neck; nothing is ever lowered, drawn back or made smaller. A head without a neck
// of its own (an owl's) stays where it sits.
export function bearing(B, head, H, face, { U, stands, neckR }) {
  const [nb, hb] = head.bones, base = U / head.height, r0 = radius(head.pos, mix(nb.head, nb.tail, .25), sub(nb.tail, nb.head), .05 * head.height), lo = [9, 9, 9], hi = [-9, -9, -9];
  for (let i = 0; i < head.count; i++) if (head.joints[i * 4] === 1 && head.weights[i * 4] > .8) { const q = pitch(sub([head.pos[i * 3], head.pos[i * 3 + 1], head.pos[i * 3 + 2]], hb.head), H.pitch || 0); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], q[c]); hi[c] = Math.max(hi[c], q[c]); } }
  const J = B.joints, tall = Math.max(hi[1] - lo[1], (hi[1] - lo[1] + hi[0] - lo[0]) / 2), foot = stands ? 0 : J[0][1] - .5 * U, own = base * (H.size ?? 1), carried = head.donor !== B.donor && !B.spec.neck?.slim ? clamp(neckR / (head.collar ?? r0) / 1.18, own, own * 2.2) : own;
  // The shelf a chin has to clear: the top of the shoulders and of the chest, beside the neck and before it.
  const P = B.mesh.pos, own_ = new Set([...B.ids.slice(1, 4), ...B.sc]), ys = [], zs = [], beside = Math.max(1.5 * neckR, .10 * U);
  for (let i = 0; i < P.length / 3; i++) { let w = 0; for (let j = 0; j < 4; j++) if (own_.has(B.mesh.joints[i * 4 + j])) w += B.mesh.weights[i * 4 + j]; if (w < .7) continue; const x = Math.abs(P[i * 3]), z = P[i * 3 + 2] - J[4][2]; if (z > -.04 * U && (x > beside || z > beside)) ys.push(P[i * 3 + 1]); }
  ys.sort((a, b) => a - b); const bent = J[4][2] - J[1][2] > .8 * (J[4][1] - J[1][1]), shelf = ys.length < 9 || bent ? J[4][1] - .5 * tall * own : ys[Math.floor(ys.length * .985)];          // a bent back has no shoulders before the neck: its head stays low
  for (let i = 0; i < P.length / 3; i++) if (P[i * 3 + 1] > shelf - .12 * U && Math.abs(P[i * 3]) < .25 * U && own_.has(B.mesh.joints[i * 4])) zs.push(P[i * 3 + 2]); const front = zs.length ? Math.max(...zs) : J[4][2], broad = 2 * Math.max(...B.sc.map((_, n) => { let x = 0; for (let i = 0; i < P.length; i += 3) if (own_.has(B.mesh.joints[i / 3 * 4]) && P[i] * (n ? -1 : 1) > x) x = P[i] * (n ? -1 : 1); return x; }));
  const seen = clamp(((B.spec.neck?.length ?? 1) - .72) * 1.6, 0, .34), at = k => Math.max(J[6][1], shelf + seen * tall * k - lo[1] * k); let k = carried; for (let n = 0; n < 6; n++) { const high = at(k) + hi[1] * k - foot; k = Math.max(carried, face.least * (high + .5 * Math.max(0, broad - .6 * high)) / tall); }          // a body much broader than usual needs a larger head to be read at the same size
  k = Math.min(k, carried * 3.2); const y = at(k), low = y + lo[1] * k, close = 1 - clamp((low - shelf) / (tall * k) - .5, 0, 1), z = J[6][2] + Math.max(0, front + .06 * tall * k - (J[6][2] + hi[2] * k)) * close;
  const top = [J[6][0], y, z], rise = head.donor !== 'owl' && len(sub(top, J[6])) > .002 * U; return { size: k / base, joints: rise ? [add(J[4], mix(sub(J[5], J[4]), mul(sub(top, J[4]), .5), .75)), top] : null };
}
