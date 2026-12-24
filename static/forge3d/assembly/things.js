// A body in the shape of a thing (library/things.json): a box, a pot, a star. Its outline is a list of points; it is turned on a lathe, cut from a
// slab or heaped up from balls, and melts into the one skin like flesh. Measures are shares of half its height.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), SIZE = .29, SUNK = .042, SHOULDER = .0705, HIP = .0445;          // of the plain figure: half its shoulders, half its hips

// How far a point lies from a closed outline: below zero inside.
function outline(P) {
  return (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9), 0, 1); d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); const a = y >= P[i][1], b = y < P[j][1], c = ex * wy > ey * wx; if (a && b && c || !a && !b && !c) s = -s; } return s * Math.sqrt(d); };
}
function solid(Q) {
  if (Q.balls) return (x, y, z) => { let d = 1e9; for (const [a, b, c, r] of Q.balls) { const e = Math.hypot(x - a, y - b, z - c) - r, k = .16, t = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - t * t * k * .25; } return d; };
  if (Q.cut) { const flat = outline(Q.cut), r = Q.round || 0; return (x, y, z) => { const a = flat(x, y) + r, b = Math.abs(z) - Q.deep + r; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - r; }; }
  const side = outline([...Q.turned, ...Q.turned.toReversed().map(([r, y]) => [-r, y])]), e = Q.square || 2, deep = Q.deep || 1;
  return (x, y, z) => { const r = e === 2 ? Math.hypot(x, z / deep) : (Math.abs(x) ** e + Math.abs(z / deep) ** e) ** (1 / e), rib = Q.ribs ? .045 * Math.cos(Math.atan2(x, z) * Q.ribs) * clamp(r * 3, 0, 1) : 0; return (side(r, y) - rib) * Math.min(1, deep) * (Q.ribs ? .9 : 1); };
}
// Where it stands: on the hips; under a head that somebody gave it, up to the neck.
export function place(Q, B, U, headed) { const s = SIZE * U * (Q.size ?? 1), low = B.joints[0], top = B.joints[4], P = Q.cut || Q.turned, foot = P ? Math.min(...P.map(p => p[1])) : Math.min(...Q.balls.map(b => b[1] - b[3])), head = P ? Math.max(...P.map(p => p[1])) : Math.max(...Q.balls.map(b => b[1] + b[3])); return { s, at: [0, headed ? top[1] - head * s : low[1] - foot * s - .05 * U, (low[2] + top[2]) / 2] }; }
// Its arms come out of its sides and its legs stand under it, however wide it is: the shoulders and the hips of the figure inside are as wide as the thing is there.
export function broad(Q, B, U, headed) {
  const { s, at } = place(Q, B, U, headed), P = Q.cut || Q.turned, half = y => { const v = (y - at[1]) / s; return s * (P ? Math.max(0, ...P.map((p, i) => { const q = P[(i + 1) % P.length], t = (v - p[1]) / (q[1] - p[1] || 1e-9); return t < 0 || t > 1 ? 0 : p[0] + (q[0] - p[0]) * t; })) : Math.max(0, ...Q.balls.map(([x, h, , r]) => Math.abs(v - h) < r ? Math.abs(x) + Math.sqrt(r * r - (v - h) ** 2) : 0))); };
  const width = clamp((half(B.joints[3][1] + .02 * U) - SUNK * U) / (SHOULDER * U), .8, 5), foot = Math.max(half(B.joints[0][1] + .02 * U), half(B.joints[0][1] + .08 * U));
  return { width, hips: clamp(foot * .52, .042 * U, .13 * U) / (HIP * U * width) };
}
// Where its eyes stand when they are on stalks: above it, a little apart.
export const tips = (Q, B, U) => { const { s, at } = place(Q, B, U, false), P = Q.cut || Q.turned, top = P ? Math.max(...P.map(p => p[1])) : Math.max(...Q.balls.map(b => b[1] + b[3])); return [1, -1].map(side => [[side * .20 * s, at[1] + top * s * .82, at[2]], [side * .30 * s, at[1] + (top + .34) * s, at[2] + .04 * s], [side * .52 * s, at[1] + (top + .72) * s, at[2] + .12 * s]]); };
export function thing(Q, B, U, headed, stalk) {
  const { s, at } = place(Q, B, U, headed), f = solid(Q), P = Q.cut || Q.turned, all = P || Q.balls.flatMap(([x, y, , r]) => [[x - r, y - r], [x + r, y + r]]), wide = Math.max(...all.map(p => Math.abs(p[0]))), deep = Q.cut ? Q.deep : Q.balls ? Math.max(...Q.balls.map(b => Math.abs(b[2]) + b[3])) : wide * (Q.deep || 1), ys = all.map(p => p[1]), y0 = B.joints[0][1], y1 = B.joints[4][1];
  const bones = (_, x, y) => { const t = clamp((y - y0) / (y1 - y0), 0, 1) * 4 - .5, i = clamp(Math.floor(t), 0, 3), k = clamp(t - i, 0, 1); return i < 3 && k ? [[B.ids[i], 1 - k], [B.ids[i + 1], k]] : [[B.ids[i], 1]]; }, down = () => [0, -1, 0], lo = [-wide, Math.min(...ys), -deep], hi = [wide, Math.max(...ys), deep], world = p => p.map((v, k) => at[k] + v * s), owner = B.spec.owner || 0;
  const made = [{ lo: world(lo), hi: world(hi), k: .012 * U, region: { flank: .6, saddle: .4 }, along: down, bones, owner, sdf: (x, y, z) => f((x - at[0]) / s, (y - at[1]) / s, (z - at[2]) / s) * s, path: [], radius: () => 0 }];
  for (const T of Q.tubes || []) { const path = T.path.map(world), r = [T.r].flat(); made.push({ path, k: .014 * U, region: { leg_upper: .7, tail: .3 }, owner, ...(T.flat ? { flat: [[0, 1, 0], 1 / T.flat] } : {}), radius: t => { const q = t * (r.length - 1), i = Math.min(r.length - 1, Math.floor(q)), n = Math.min(r.length - 1, i + 1); return (r[i] + (r[n] - r[i]) * (q - i)) * s; }, bones: t => { const q = path[Math.round(t * (path.length - 1))]; return bones(0, ...q); } }); }
  if (stalk) for (const path of tips(Q, B, U)) made.push({ path, k: .012 * U, region: { neck: .8, ruff: .2 }, owner, radius: t => (.075 - .025 * t) * s, bones: () => [[B.ids[3], 1]], along: () => [0, 1, 0] });
  return made;
}
