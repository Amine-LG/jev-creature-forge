// A hand that goes where it is told: mo.reach.L = { to: [x, y, z], k, elbow, palm }. `to` is where the middle of the hand should be, in the creature's own space
// (y up, z ahead, x its left), k from 0 to 1 how far the arm follows, elbow [x, y, z] which way the elbow points, palm [x, y, z] which way the inside of the hand looks.
// A machine's hand stops at the outside of its own head, unless through is set.
// Two bones and a hand, worked out after everything else has moved; what the hand holds comes along. Any arm with an elbow can do it.
import { about, clamp, cross, dot, len, plus, sub, swing, times, turned, unit } from './motion.js';
const back = q => [-q[0], -q[1], -q[2], q[3]], some = (q, k) => { const s = q[3] < 0 ? -1 : 1, x = [q[0] * k * s, q[1] * k * s, q[2] * k * s, 1 - k + q[3] * k * s], l = len(...x); return x.map(v => v / l); };
// A hard head does not give way: a hand that would go into it stays on its outside. p comes back where it is allowed to be.
const ROOM = .034;
function outside(mo, p, from = null, long = 0) {          // from, long: the shoulder, and how far this arm reaches
  if (from) { let at = p; for (let i = 0; i < 6; i++) { const to = outside(mo, at); if (to === at) break; const d = sub(to, from), l = len(...d); at = l > long ? plus(from, d, long / l) : to; } return at; }
  const { head: b, skull: s } = mo.gear, q = sub(turned(back(mo.R[b]), sub(p, mo.P[b])), sub(s.at, mo.H[b])), r = s.half.map(v => v + ROOM * mo.U), g = q.reduce((n, v, i) => n + Math.abs(v / r[i]) ** 4, 0) ** .25; if (g >= 1) return p;
  const o = q.map((v, i) => v / r[i] / (g || 1)), out = g > .02 ? o.map((v, i) => v * r[i]) : [0, 0, r[2]]; return plus(turned(mo.R[b], plus(out, sub(s.at, mo.H[b]))), mo.P[b]);
}
// Every arm of a machine that is not told anything keeps out of its head, too: the arm bends just as much as it needs.
export function clearHead(mo) {
  const asked = mo.reach, own = {}; for (const a of mo.arms) { const side = a.side > 0 ? 'L' : 'R'; if (asked?.[side]?.to || a.pair || a.bones.length < 3) continue; const [u, l, h] = a.bones, { P, R, H } = mo, grip = turned(R[h], sub(mo.bones[h].tail, H[h])), at = plus(P[h], grip, .9), long = len(...sub(H[l], H[u])) + len(...sub(H[h], H[l])) + .9 * len(...grip), to = outside(mo, at, P[u], long); if (to === at) continue; const mid = plus(P[u], sub(P[h], P[u]), .5); own[side] = { to, along: grip, elbow: sub(P[l], mid) }; }
  if (own.L || own.R) { mo.reach = own; reachOut(mo); mo.reach = asked; }
}
export function reachOut(mo) {
  for (const a of mo.arms) {
    const ask = mo.reach[a.side > 0 ? 'L' : 'R']; if (!ask?.to || a.pair || a.bones.length < 3) continue; const k = clamp(ask.k ?? 1); if (k <= 0) continue; const { H, P, R, parent } = mo, [u, l, h] = a.bones, tail = mo.bones[h].tail, grip = sub(tail, H[h]);
    const A = P[u], one = len(...sub(H[l], H[u])), two = len(...sub(H[h], H[l])), aim = mo.gear?.skull && !ask.through ? outside(mo, ask.to, A, (one + two + len(...grip) * .9) * .99) : ask.to, way = sub(aim, A), hand = ask.along ? unit(ask.along) : unit(way), wrist = plus(aim, hand, -len(...grip) * .9), d = sub(wrist, A), D = clamp(len(...d), Math.abs(one - two) + 1e-4, (one + two) * .9985), dir = unit(d);
    const x = (D * D + one * one - two * two) / (2 * D), y = Math.sqrt(Math.max(0, one * one - x * x)), pole = ask.elbow || [a.side * .75, -.75, -.55], flat = plus(pole, dir, -dot(pole, dir)), knee = plus(plus(A, dir, x), unit(len(...flat) > 1e-4 ? flat : [0, -1, 0]), y), end = plus(A, dir, D);
    const go = (b, from, to) => times(swing(unit(turned(R[b], from)), unit(to)), R[b]), up = go(u, sub(H[l], H[u]), sub(knee, A)), fore = go(l, sub(H[h], H[l]), sub(end, knee)); let palm = go(h, grip, hand);
    if (ask.palm) { const inside = turned(palm, [-a.side, 0, 0]), want = plus(ask.palm, hand, -dot(ask.palm, hand)), now = plus(inside, hand, -dot(inside, hand)); if (len(...want) > .05 && len(...now) > .05) { const p = unit(now), q = unit(want), turn = Math.atan2(dot(cross(p, q), hand), dot(p, q)); palm = times(about(hand, turn), palm); } }
    const was = [R[u], R[l], R[h]], goal = [up, fore, palm], mine = new Set([u, l, h]); goal.forEach((q, i) => { const b = a.bones[i]; R[b] = times(some(times(q, back(was[i])), k), was[i]); if (i) P[b] = plus(turned(R[a.bones[i - 1]], sub(H[b], H[a.bones[i - 1]])), P[a.bones[i - 1]]); });
    for (const i of mo.order) if (!mine.has(i) && mine.has(parent[i])) { mine.add(i); const p = parent[i]; R[i] = times(R[p], mo.L[i]); P[i] = plus(turned(R[p], sub(H[i], H[p])), P[p]); }
  }
}
