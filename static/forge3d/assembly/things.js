// A body in the shape of a thing (library/things.json): a box, a pot, a star. Its outline is a list of points; it is turned on a lathe, cut from a
// slab or heaped up from balls, and melts into the one skin like flesh. Measures are shares of half its height.
// `way` turns an outline: "side" is what one sees from the side (a car, a ship), "flat" lies down (a wing, or a hull turned on a lathe that lies). `more` are
// further pieces with an outline and a place of their own, `wheels` are [x, y, z, radius, half width]. `region` names whose colour a piece has.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), SIZE = .29, SUNK = .042, SHOULDER = .0705, HIP = .0445;          // of the plain figure: half its shoulders, half its hips

// How far a point lies from a closed outline: below zero inside.
function outline(P) {
  return (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9), 0, 1); d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); const a = y >= P[i][1], b = y < P[j][1], c = ex * wy > ey * wx; if (a && b && c || !a && !b && !c) s = -s; } return s * Math.sqrt(d); };
}
const WAY = { side: f => (x, y, z) => f(z, y, x), flat: f => (x, y, z) => f(x, z, y) };
function solid(Q) { const f = shape(Q); return WAY[Q.way]?.(f) || f; }
function shape(Q) {
  if (Q.balls) return (x, y, z) => { let d = 1e9; for (const [a, b, c, r] of Q.balls) { const e = Math.hypot(x - a, y - b, z - c) - r, k = .16, t = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - t * t * k * .25; } return d; };
  if (Q.cut) { const flat = outline(Q.cut), r = Q.round || 0; return (x, y, z) => { const a = flat(x, y) + r, b = Math.abs(z) - Q.deep + r; return Math.min(Math.max(a, b), 0) + Math.hypot(Math.max(a, 0), Math.max(b, 0)) - r; }; }
  const side = outline([...Q.turned, ...Q.turned.toReversed().map(([r, y]) => [-r, y])]), e = Q.square || 2, deep = Q.deep || 1;
  return (x, y, z) => { const r = e === 2 ? Math.hypot(x, z / deep) : (Math.abs(x) ** e + Math.abs(z / deep) ** e) ** (1 / e), rib = Q.ribs ? .045 * Math.cos(Math.atan2(x, z) * Q.ribs) * clamp(r * 3, 0, 1) : 0; return (side(r, y) - rib) * Math.min(1, deep) * (Q.ribs ? .9 : 1); };
}
// How far it reaches from its middle, to each side, up and down, and to the front.
function reach(Q) {
  const P = Q.cut || Q.turned || Q.balls.flatMap(([x, y, , r]) => [[x - r, y - r], [x + r, y + r]]), a = Math.max(...P.map(p => Math.abs(p[0]))), ys = P.map(p => p[1]), b = Q.cut ? Q.deep : Q.balls ? Math.max(...Q.balls.map(b => Math.abs(b[2]) + b[3])) : a * (Q.deep || 1), lo = Math.min(...ys), hi = Math.max(...ys);
  return Q.way === 'side' ? { x: b, z: a, lo, hi } : Q.way === 'flat' ? { x: a, z: Math.max(-lo, hi), lo: -b, hi: b } : { x: a, z: b, lo, hi };
}
export const half = Q => Q.face ?? reach(Q).x;          // half the width of its front: wings are no face
// Where it stands: on the hips; under a head that somebody gave it, up to the neck.
export function place(Q, B, U, headed) { const s = SIZE * U * (Q.size ?? 1), low = B.joints[0], top = B.joints[4], { lo, hi } = reach(Q); return { s, at: [0, headed ? top[1] - hi * s : low[1] - lo * s - .05 * U, (low[2] + top[2]) / 2] }; }
// Its arms come out of its sides and its legs stand under it, however wide it is: the shoulders and the hips of the figure inside are as wide as the thing is there.
export function broad(Q, B, U, headed) {
  const { s, at } = place(Q, B, U, headed), P = Q.cut || Q.turned, even = Q.way && reach(Q), half = y => { const v = (y - at[1]) / s; return s * (even ? v < even.lo || v > even.hi ? 0 : even.x : P ? Math.max(0, ...P.map((p, i) => { const q = P[(i + 1) % P.length], t = (v - p[1]) / (q[1] - p[1] || 1e-9); return t < 0 || t > 1 ? 0 : p[0] + (q[0] - p[0]) * t; })) : Math.max(0, ...Q.balls.map(([x, h, , r]) => Math.abs(v - h) < r ? Math.abs(x) + Math.sqrt(r * r - (v - h) ** 2) : 0))); };
  const width = clamp((half(B.joints[3][1] + .02 * U) - SUNK * U) / (SHOULDER * U), .8, 5), foot = Math.max(half(B.joints[0][1] + .02 * U), half(B.joints[0][1] + .08 * U));
  // The figure inside is no taller than the thing round it, so its arms come out of the sides and not out of the roof.
  const tall = B.joints[4][1] - B.joints[0][1], top = at[1] + reach(Q).hi * s, length = inner(Q) ? clamp((top - B.joints[0][1]) * .8 / tall, .3, 1) * (B.spec.length ?? 1) : null;
  return { width, hips: clamp(foot * .52, .042 * U, .13 * U) / (HIP * U * width), ...(length ? { length } : {}) };
}
// Where its eyes stand when they are on stalks: above it, a little apart.
export const tips = (Q, B, U) => { const { s, at } = place(Q, B, U, false), top = reach(Q).hi; return [1, -1].map(side => [[side * .20 * s, at[1] + top * s * .82, at[2]], [side * .30 * s, at[1] + (top + .34) * s, at[2] + .04 * s], [side * .52 * s, at[1] + (top + .72) * s, at[2] + .12 * s]]); };
const inner = Q => !!(Q.way || Q.more || Q.wheels || Q.slim);
// What still shows of the figure inside is drawn in under the surface of the thing. `arm` tells how far a corner belongs to an arm, which stays outside.
export function hidden(Q, B, U, arm) {
  if (!inner(Q)) return; const { s, at } = place(Q, B, U, false), f = solid(Q), e = reach(Q), P = B.mesh.pos, deep = Math.min(.05 * U, .3 * s * Math.min(e.x, e.z, (e.hi - e.lo) / 2)) / s, mid = [0, clamp((e.lo + e.hi) / 2, e.lo, e.hi), 0];
  for (let i = 0; i < P.length / 3; i++) {
    const w = 1 - arm(i); if (w <= .02) continue; const p = [0, 1, 2].map(k => (P[i * 3 + k] - at[k]) / s); if (f(...p) < -deep) continue;
    let lo = 0, hi = 1; for (let go = 0; go < 9; go++) { const t = (lo + hi) / 2; if (f(...p.map((v, k) => v + (mid[k] - v) * t)) < -deep) hi = t; else lo = t; }
    for (let k = 0; k < 3; k++) P[i * 3 + k] = at[k] + s * (p[k] + (mid[k] - p[k]) * hi * w);
  }
}
// How high its roof is, where a hat sits: a chimney, a stem or a chopstick is no place for one.
export const roof = (Q, B, U) => { const { s, at } = place(Q, B, U, false); return at[1] + s * Math.max(reach(Q).hi, ...(Q.more || []).filter(q => q.balls).map(q => (q.at?.[1] || 0) + reach(q).hi)); };
export function thing(Q, B, U, headed, stalk) {
  const { s, at } = place(Q, B, U, headed), y0 = B.joints[0][1], y1 = B.joints[4][1];
  const bones = (_, x, y) => { const t = clamp((y - y0) / (y1 - y0), 0, 1) * 4 - .5, i = clamp(Math.floor(t), 0, 3), k = clamp(t - i, 0, 1); return i < 3 && k ? [[B.ids[i], 1 - k], [B.ids[i + 1], k]] : [[B.ids[i], 1]]; }, down = () => [0, -1, 0], world = p => p.map((v, k) => at[k] + v * s), owner = B.spec.owner || 0;
  const piece = (q, o, region, k) => { const f = solid(q), e = reach(q), n = q.size && q !== Q ? q.size : 1; return { lo: world([o[0] - e.x * n, o[1] + e.lo * n, o[2] - e.z * n]), hi: world([o[0] + e.x * n, o[1] + e.hi * n, o[2] + e.z * n]), k: k * U, region, along: down, bones, owner, sdf: (x, y, z) => f(((x - at[0]) / s - o[0]) / n, ((y - at[1]) / s - o[1]) / n, ((z - at[2]) / s - o[2]) / n) * s * n, path: [], radius: () => 0 }; };
  const made = [piece(Q, [0, 0, 0], Q.region ? { [Q.region]: 1 } : { flank: .6, saddle: .4 }, .012), ...(Q.more || []).map(q => piece(q, q.at || [0, 0, 0], { [q.region || 'leg_upper']: 1 }, q.melt ?? .006))];
  for (const [x, y, z, r, w] of Q.wheels || []) for (const side of x ? [1, -1] : [1]) made.push(piece({ way: 'side', cut: Array.from({ length: 24 }, (_, i) => [r * Math.cos(i / 12 * Math.PI), r * Math.sin(i / 12 * Math.PI)]), deep: w, round: w * .35 }, [x * side, y, z], { nape: 1 }, .003));
  for (const T of Q.tubes || []) { const path = T.path.map(world), r = [T.r].flat(); made.push({ path, k: .014 * U, region: T.region ? { [T.region]: 1 } : Q.perch ? { flank: .6, saddle: .4 } : { leg_upper: .7, tail: .3 }, owner, ...(T.flat ? { flat: [[0, 1, 0], 1 / T.flat] } : {}), radius: t => { const q = t * (r.length - 1), i = Math.min(r.length - 1, Math.floor(q)), n = Math.min(r.length - 1, i + 1); return (r[i] + (r[n] - r[i]) * (q - i)) * s; }, bones: t => { const q = path[Math.round(t * (path.length - 1))]; return bones(0, ...q); } }); }
  if (stalk) for (const path of tips(Q, B, U)) made.push({ path, k: .012 * U, region: { flank: .8, saddle: .2 }, owner, radius: t => (.075 - .025 * t) * s, bones: () => [[B.ids[3], 1]], along: () => [0, 1, 0] });
  if (Q.trim) for (const p of made) p.near = .02 * U;          // pieces of different colours hardly melt together, and still every corner of the skin has to find its own
  return made;
}
