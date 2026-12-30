// Nothing goes through the ground. When a pose is ready, what hangs down (arms, tails, trunks, tentacles, a low head with what it wears) is looked at from its
// root to its tip: a joint whose own piece would be in the ground turns up just as far as it must, and carries the rest with it. So a long tail comes to lie
// on the ground, and a hand too low rests on it. A body without legs is lifted as a whole, with its wings. All of it follows the pose smoothly, so nothing jumps.
import { about, times, turned } from './motion.js';
const DIRS = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) { const l = Math.hypot(x, y, z); DIRS.push([x / l, y / l, z / l]); }

// The outermost corners of what follows each bone, each with all the bones it hangs on: enough to know the lowest place in any pose.
function corners(mo, model) {
  const best = mo.H.map(() => null), hem = /drape|hem|skirt|trouser|cape|coat|shadow|bubble/;
  for (const s of [model.skin, ...(model.extras || [])]) { if (!s?.joints || s.drape || hem.test(s.name || '')) continue; const P = s.pos, J = s.joints, W = s.weights, n = P.length / 3; for (let i = 0; i < n; i++) { let k = i * 4; for (let j = k + 1; j < i * 4 + 4; j++) if (W[j] > W[k]) k = j; const b = J[k], h = mo.H[b]; if (!h) continue; const x = P[i * 3] - h[0], y = P[i * 3 + 1] - h[1], z = P[i * 3 + 2] - h[2], t = best[b] ||= DIRS.map(() => [-9e9, null, 0]); for (let d = 0; d < DIRS.length; d++) { const v = DIRS[d][0] * x + DIRS[d][1] * y + DIRS[d][2] * z, e = t[d]; if (v > e[0]) { e[0] = v; e[1] = s; e[2] = i; } } } }
  return best.map(t => { if (!t) return null; const seen = new Set(), out = []; for (const [, s, i] of t) { if (!s || seen.has(`${s.name} ${i}`)) continue; seen.add(`${s.name} ${i}`); const on = []; let all = 0; for (let k = i * 4; k < i * 4 + 4; k++) if (s.weights[k] > .02 && mo.H[s.joints[k]]) { const h = mo.H[s.joints[k]]; on.push([s.joints[k], s.weights[k], [s.pos[i * 3] - h[0], s.pos[i * 3 + 1] - h[1], s.pos[i * 3 + 2] - h[2]]]); all += s.weights[k]; } for (const o of on) o[1] /= all; out.push(on); } return out; });
}
function plan(mo) {
  const model = mo.model, points = model.touching ??= corners(mo, model), kids = mo.H.map(() => []); mo.parent.forEach((p, i) => { if (p >= 0) kids[p].push(i); });
  const under = (i, stop, out = []) => { out.push(i); for (const k of kids[i]) if (!stop.has(k)) under(k, stop, out); return out; }, taken = new Set(mo.legs.flatMap(g => g.bones)), hang = [];
  const chain = (bones, arm) => { if (!bones.length || bones.some(b => taken.has(b))) return; const on = new Set(bones); hang.push({ arm, bones, own: bones.map(b => under(b, on)), all: under(bones[0], new Set()) }); hang.at(-1).all.forEach(b => taken.add(b)); };
  for (const c of mo.chains) if (!/feeler/.test(c.kind)) chain(c.bones); if (mo.sting) chain(mo.sting); for (const a of [...mo.arms, ...mo.fins]) if (!a.hard) chain(a.bones, a.side || 1); for (const g of mo.soft) chain(g.bones); if (mo.kind === 'legs') for (const g of mo.wings) chain(g.bones, g.side || 1);
  const neck = mo.upper ? mo.upper.ids.slice(4, 6) : mo.necks; if (mo.heads[0] !== undefined && mo.heads.length === 1) chain([...neck, mo.heads[0]].filter(b => !taken.has(b)));
  return { points, hang, feet: mo.legs.filter(g => !g.stiff).map(g => g.bones.slice(-3)), body: mo.H.map((_, i) => i).filter(i => !taken.has(i)) };
}
// The lowest of these corners, or the ground when none is below it. A bone whose farthest corner cannot get down to the ground is passed over, so a standing creature costs next to nothing.
const spans = on => { const far = new Map(); for (const c of on) for (const [i, , p] of c) far.set(i, Math.max(far.get(i) || 0, Math.hypot(p[0], p[1], p[2]))); return [...far]; };
const low = (mo, points, bones) => {
  let y = mo.ground; const near = points.near ||= [];
  for (const b of bones) {
    if (!points[b]) continue; let can = false; for (const [i, r] of near[b] ||= spans(points[b])) if (mo.P[i][1] - r < y) { can = true; break; } if (!can) continue;
    for (const on of points[b]) { let v = 0; for (const [i, w, p] of on) { const [a, c, d, q] = mo.R[i]; v += w * (mo.P[i][1] + 2 * (a * c + d * q) * p[0] + (1 - 2 * (a * a + d * d)) * p[1] + 2 * (c * d - a * q) * p[2]); } if (v < y) y = v; }
  }
  return y;
};
// The least turn about a level axis through O that brings p up to `to`: towards where it already points, or forward when it hangs straight down.
function raise(O, p, to, arm) {
  const x = p[0] - O[0], y = p[1] - O[1], z = p[2] - O[2], r = Math.hypot(x, y, z), t = to - O[1], TAU = Math.PI * 2; if (r < 1e-6) return null; const k = arm ? .22 * r : .02 * r, dx = x + (arm ? arm * k * .5 : 0), dz = z + k, l = Math.hypot(dx, dz) || 1, n = [-dz / l, 0, dx / l], s = n[2] * x - n[0] * z; let turn = Math.atan2(s, y) - Math.acos(Math.max(-1, Math.min(1, t / (Math.hypot(s, y) || 1)))); turn %= TAU; if (turn < 0) turn += TAU; return turn < 1.5 ? about(n, turn) : null;
}
// How deep the trunk itself lies in the ground (a low body on short legs): the legs then lift it.
export function beneath(mo) { if (mo.kind !== 'legs' || mo.hover) return 0; const F = mo.fall ||= plan(mo); return Math.max(0, mo.ground - low(mo, F.points, F.body)); }
export function above(mo, share = 1, dt = 0) {
  if (share <= 0 || mo.steady && mo.mode === 'dance') return; const F = mo.fall ||= plan(mo), { points, hang, feet, body } = F, ground = mo.ground;
  if (mo.aloft) { const up = (ground - low(mo, points, mo.H.map((_, i) => i))) * share; if (up > 0) mo.P.forEach((p, i) => { mo.P[i] = [p[0], p[1] + up, p[2]]; }); return; }      // in the air: a beat of the wings may not reach under the ground
  for (const f of feet) { const up = Math.max(ground - low(mo, points, f.slice(1)), (ground - low(mo, points, f.slice(0, 1))) * 1.5) * share; if (up > 0) { for (const [i, k] of [[f[0], .5], [f[1], 1], [f[2], 1]]) mo.P[i] = [mo.P[i][0], mo.P[i][1] + up * k, mo.P[i][2]]; } }
  if (mo.kind !== 'legs' && body.length) { const y = low(mo, points, body), up = (ground - y) * share; if (up > 0) mo.P.forEach((p, i) => { mo.P[i] = [p[0], p[1] + up, p[2]]; }); }
  for (const c of hang) {
    if (low(mo, points, c.all) >= ground && !c.held) continue; const R0 = c.all.map(i => mo.R[i]), P0 = c.all.map(i => mo.P[i]);
    // Joint by joint, as if every corner followed one bone only; what the soft places between two bones still leave in the ground is added to the goal of the next round.
    // Corners close to a joint cannot be lifted by it: they are the task of the joint before.
    c.lift ||= c.bones.map((b, j) => { const next = c.bones[j + 1], of = (list, k, near) => { const reach = .4 * (k + 1 < c.bones.length ? Math.hypot(...mo.H[c.bones[k + 1]].map((v, x) => v - mo.H[c.bones[k]][x])) : 0); return list.flatMap(o => (points[o] || []).flatMap(on => { const p = on.find(e => e[0] === o)?.[2]; if (!p) return []; const at = p.map((v, x) => v + mo.H[o][x] - mo.H[c.bones[k]][x]); return (Math.hypot(...at) < reach) === near ? [[o, p]] : []; })); }; return [...of(c.own[j], j, false), ...(j ? [] : of(c.own[0], 0, true)), ...(next === undefined ? [] : of(c.own[j + 1], j + 1, true))]; });
    let goal = ground; for (let round = 0; round < 4; round++) { const left = ground - low(mo, points, c.all); if (left <= .001 * mo.U) break; goal += left * (round ? 1 : 0); c.bones.forEach((b, j) => lay(mo, c, b, c.lift[j], goal, share)); }
    settle(mo, c, R0, P0, dt);
  }
}
// Each joint goes over into its new place within a tenth of a second, and out of it again: the ground is firm, but nothing snaps.
function settle(mo, c, R0, P0, dt) {
  const at = new Map(c.all.map((i, n) => [i, n])), k = c.held ? 1 - Math.exp(-dt * 14) : 1; let still = true; c.held = c.bones.map((b, j) => { const r = R0[at.get(b)], to = times(mo.R[b], [-r[0], -r[1], -r[2], r[3]]), was = c.held?.[j] || to, s = was[0] * to[0] + was[1] * to[1] + was[2] * to[2] + was[3] * to[3] < 0 ? -1 : 1, q = was.map((v, x) => v + (to[x] * s - v) * k), l = Math.hypot(...q) || 1; if (Math.abs(q[3] / l) < .999999) still = false; return q.map(v => v / l); });
  c.bones.forEach((b, j) => { const n = at.get(b), q = c.held[j], O = P0[n]; if (j) { const p = at.get(c.bones[j - 1]), v = turned(c.held[j - 1], [0, 1, 2].map(x => O[x] - P0[p][x])), o = mo.P[c.bones[j - 1]]; mo.P[b] = [o[0] + v[0], o[1] + v[1], o[2] + v[2]]; } else mo.P[b] = O; for (const i of c.own[j]) { const m = at.get(i); if (i !== b) { const v = turned(q, [0, 1, 2].map(x => P0[m][x] - O[x])), o = mo.P[b]; mo.P[i] = [o[0] + v[0], o[1] + v[1], o[2] + v[2]]; } mo.R[i] = times(q, R0[m]); } }); if (still) c.held = null;
}
function lay(mo, c, b, corners, goal, share) {
  for (let go = 0; go < 3; go++) {
    let y = goal - 1e-4, at = null; for (const [o, p] of corners) { const v = turned(mo.R[o], p), h = v[1] + mo.P[o][1]; if (h < y) { y = h; at = [v[0] + mo.P[o][0], h, v[2] + mo.P[o][2]]; } }
    if (!at) return; const O = mo.P[b], q = raise(O, at, y + (goal - y) * share, c.arm); if (!q) return;
    for (const i of c.all) { if (!follows(mo, i, b)) continue; const v = turned(q, [mo.P[i][0] - O[0], mo.P[i][1] - O[1], mo.P[i][2] - O[2]]); mo.P[i] = [v[0] + O[0], v[1] + O[1], v[2] + O[2]]; mo.R[i] = times(q, mo.R[i]); }
  }
}
const follows = (mo, i, b) => { for (let k = 0; i >= 0 && k < 200; k++) { if (i === b) return true; i = mo.parent[i]; } return false; };

// Where it touches the ground at this moment: a few hundred points of its soles (or of its belly), each as x, z and how close it is, 1 on the ground and 0 a hand's breadth above.
// The dark spot right under a foot is what tells the eye that it stands; it goes as the foot lifts.
function treadsOf(mo) {
  const model = mo.model, all = [], near = .035 * mo.U; for (const s of [model.skin, ...(model.extras || [])]) { if (!s?.joints || s.drape || /drape|hem|skirt|cape|coat|shadow|bubble|hair|wing|vane/.test(s.name || '')) continue; for (let i = 0; i < s.pos.length / 3; i++) if (s.pos[i * 3 + 1] - mo.ground < near) all.push([s, i]); }
  const step = Math.max(1, all.length / 520), out = []; for (let n = 0; n < all.length; n += step) { const [s, i] = all[n | 0], on = []; let sum = 0; for (let k = i * 4; k < i * 4 + 4; k++) { const w = s.weights[k], h = mo.H[s.joints[k]]; if (w > .02 && h) { on.push([s.joints[k], w, s.pos[i * 3] - h[0], s.pos[i * 3 + 1] - h[1], s.pos[i * 3 + 2] - h[2]]); sum += w; } } if (sum) { for (const o of on) o[1] /= sum; out.push(on); } } return out;
}
export function tread(mo) {
  if (!mo?.model?.skin?.joints) return null; const list = mo.model.treads ??= treadsOf(mo), out = new Float32Array(list.length * 3), high = .055 * mo.U; let n = 0;
  for (const on of list) { let x = 0, y = 0, z = 0; for (const [i, w, p, q, r] of on) { const [a, b, c, d] = mo.R[i], P = mo.P[i], tx = 2 * (b * r - c * q), ty = 2 * (c * p - a * r), tz = 2 * (a * q - b * p); x += w * (P[0] + p + d * tx + b * tz - c * ty); y += w * (P[1] + q + d * ty + c * tx - a * tz); z += w * (P[2] + r + d * tz + a * ty - b * tx); } const k = 1 - (y - mo.ground) / high; if (k > 0) { out[n++] = x; out[n++] = z; out[n++] = Math.min(1, k); } } return out.subarray(0, n);
}
// Those points as a small soft picture of the ground, `wide` metres from edge to edge round x, z.
const ROW = new Float32Array(512);
export function trodden(points, into, size, x, z, wide) {
  into.fill(0); const k = size / wide, dot = Math.max(1, Math.round(size / 96)); if (points) for (let i = 0; i < points.length; i += 3) { const u = (points[i] - x) * k + size / 2 | 0, v = (points[i + 1] - z) * k + size / 2 | 0, w = points[i + 2] ** 1.5; for (let b = v - (dot >> 1); b < v - (dot >> 1) + dot; b++) for (let a = u - (dot >> 1); a < u - (dot >> 1) + dot; a++) if (a >= 0 && b >= 0 && a < size && b < size && into[b * size + a] < w) into[b * size + a] = w; }
  const r = Math.max(1, Math.round(size / 110)), one = 1 / (2 * r + 1); for (let go = 0; go < 2; go++) for (const [s, d] of [[1, size], [size, 1]]) for (let l = 0; l < size; l++) { const o = l * d; let q = 0; for (let j = 0; j <= r; j++) q += into[o + j * s]; for (let i = 0; i < size; i++) { ROW[i] = q * one; if (i + r + 1 < size) q += into[o + (i + r + 1) * s]; if (i - r >= 0) q -= into[o + (i - r) * s]; } for (let i = 0; i < size; i++) into[o + i * s] = ROW[i]; } return into;
}
