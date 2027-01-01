// Where the camera stands, so that the whole creature is seen in the part of the page that the controls leave free.
// Lengths on screen are tangents here: how far from the middle of the view something appears, one unit away.
import { pose } from './motion.js';
export const TAN = Math.tan(13 * Math.PI / 180), HOME = { yaw: .66, pitch: .13, zoom: 1 };
export const FILL = .8, FULL = .92, LEAST = .72, SMALL = .45;          // at rest, while it moves; in a dance never smaller than this share of its size at rest, and only for a pose twice its size as small as the last, so that nothing is cut off
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), WAYS = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) { const l = Math.hypot(x, y, z); if (l) WAYS.push(x / l, y / l, z / l); }

// The corners that reach furthest, for every bone and in every direction. A few hundred of them tell how far the whole
// creature reaches, however it is bent, so its true size is known in every picture and in every quality.
export function corners(model) {
  const pos = [], joints = [], weights = [], part = []; let nth = 0;
  for (const e of [model.skin, ...(model.extras || []), ...(model.hair ? [model.hair] : [])]) {
    const { pos: P, joints: J, weights: W } = e, n = P.length / 3, best = new Map(), step = Math.max(1, Math.floor(n / 9000)); for (let i = 0; i < n; i += step) {
      const o = i * 3, q = i * 4; let b = 0; if (W) { let w = -1; for (let k = 0; k < 4; k++) if (W[q + k] > w) { w = W[q + k]; b = J[q + k]; } } let far = best.get(b); if (!far) best.set(b, far = { s: new Float64Array(26).fill(-1e9), i: new Int32Array(26) });
      for (let w = 0, k = 0; w < 26; w++, k += 3) { const s = P[o] * WAYS[k] + P[o + 1] * WAYS[k + 1] + P[o + 2] * WAYS[k + 2]; if (s > far.s[w]) { far.s[w] = s; far.i[w] = i; } }
    }
    const whose = new Map(); for (const [b, f] of best) for (const i of f.i) whose.set(i, e === model.hair ? -1 : nth * 4096 + b); nth++;          // hair is no body
    for (const i of new Set([...best.values()].flatMap(f => [...f.i]))) { pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); part.push(whose.get(i)); for (let k = 0; k < 4; k++) { joints.push(W ? J[i * 4 + k] : 0); weights.push(W ? W[i * 4 + k] : k ? 0 : 1); } }
  }
  return { pos: new Float32Array(pos), joints: new Uint16Array(joints), weights: new Float32Array(weights), part: Int32Array.from(part), out: new Float32Array(pos.length) };
}
// The same corners as the creature stands now.
export function posed(c, M, out = c.out) { pose(c, M, out); return out; }

export function axes({ yaw, pitch }) { const c = Math.cos(pitch), s = Math.sin(pitch), x = Math.cos(yaw), z = Math.sin(yaw); return { X: [x, 0, -z], Y: [-s * z, c, -s * x], Z: [z * c, s, x * c] }; }
// The free part of a picture of W by H points, as tangents. Controls that would leave nothing free are believed only so far.
export function area(W, H, { left = 0, top = 0, right = 0, bottom = 0 } = {}) {
  const share = (a, b, most) => { const k = Math.min(1, most / Math.max(1e-6, a + b)); return [a * k, b * k]; }, [l, r] = share(left, right, W * .6), [t, b] = share(top, bottom, H * .7), a = TAN * W / H; return { l: (l / W * 2 - 1) * a, r: (1 - r / W * 2) * a, t: (1 - t / H * 2) * TAN, b: (b / H * 2 - 1) * TAN };
}
// How far the creature reaches on screen, seen from `d` away, measured from the point the camera turns around.
export function reach(P, centre, { X, Y, Z }, d, close = .1) {
  let l = 9, r = -9, b = 9, t = -9; const [cx, cy, cz] = centre, least = d * close; for (let i = 0; i < P.length; i += 3) { const x = P[i] - cx, y = P[i + 1] - cy, z = P[i + 2] - cz, w = Math.max(least, d - (x * Z[0] + y * Z[1] + z * Z[2])), u = (x * X[0] + y * X[1] + z * X[2]) / w, v = (x * Y[0] + y * Y[1] + z * Y[2]) / w; if (u < l) l = u; if (u > r) r = u; if (v < b) b = v; if (v > t) t = v; } return { l, r, b, t };
}
// The first view: the middle of the body, how far away, and where on screen that middle stands.
export function frame(P, view, A, fill = FILL) {
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; } const centre = lo.map((v, k) => (v + hi[k]) / 2), size = Math.hypot(...hi.map((v, k) => v - lo[k])) || 1, ax = axes(view), w = (A.r - A.l) * fill, h = (A.t - A.b) * fill; let d = size * 3, e;
  for (let go = 0; go < 14; go++) { e = reach(P, centre, ax, d); const k = Math.max((e.r - e.l) / w, (e.t - e.b) / h); d *= k; if (Math.abs(k - 1) < .001) break; } e = reach(P, centre, ax, d); return { centre, dist: d, at: [(A.l + A.r - e.l - e.r) / 2, (A.b + A.t - e.b - e.t) / 2], size: hi.map((v, k) => (v - lo[k]) / 2) };
}
// The least distance from which nothing leaves the free part, with the middle of the body at `at`.
export function need(P, centre, { X, Y, Z }, at, A, edge = .03) {
  const m = edge * Math.min(A.r - A.l, A.t - A.b), R = Math.max(.01, A.r - m - at[0]), L = Math.max(.01, at[0] - A.l - m), T = Math.max(.01, A.t - m - at[1]), B = Math.max(.01, at[1] - A.b - m); let d = 0; const [cx, cy, cz] = centre;
  for (let i = 0; i < P.length; i += 3) { const x = P[i] - cx, y = P[i + 1] - cy, z = P[i + 2] - cz, u = x * X[0] + y * X[1] + z * X[2], v = x * Y[0] + y * Y[1] + z * Y[2], n = x * Z[0] + y * Z[1] + z * Z[2]; d = Math.max(d, n + (u > 0 ? u / R : -u / L), n + (v > 0 ? v / T : -v / B)); } return d;
}
// --- Where the camera may look and stand -----------------------------------------------------------------------------
// How far the creature reaches from its middle in 26 directions: its outline, as a solid without hollows.
export function hull(P, [cx, cy, cz], least = 0) {
  const h = new Float64Array(26).fill(least); for (let i = 0; i < P.length; i += 3) { const x = P[i] - cx, y = P[i + 1] - cy, z = P[i + 2] - cz; for (let w = 0, k = 0; w < 26; w++, k += 3) { const s = x * WAYS[k] + y * WAYS[k + 1] + z * WAYS[k + 2]; if (s > h[w]) h[w] = s; } } return h;
}
// A point, pulled towards the middle until it is inside `k` times that outline. Inside already, it is given back as it is.
export function within(q, h, k = 1) {
  if (k <= 0) return q.some(Boolean) ? [0, 0, 0] : q; let most = 1; for (let w = 0, j = 0; w < 26; w++, j += 3) most = Math.max(most, (q[0] * WAYS[j] + q[1] * WAYS[j + 1] + q[2] * WAYS[j + 2]) / (h[w] * k)); return most > 1 ? q.map(v => v / most) : q;
}
// Every part of the body as a solid of its own, as its corners stand in `P`: the head, each piece of a leg, a wing.
export function shells(c, P = c.rest) {
  const by = new Map(); for (let n = 0, i = 0; n < (c.part?.length || 0); n++, i += 3) { const id = c.part[n]; if (id < 0) continue; let h = by.get(id); if (!h) by.set(id, h = new Float64Array(26).fill(-9e9)); for (let w = 0, k = 0; w < 26; w++, k += 3) { const s = P[i] * WAYS[k] + P[i + 1] * WAYS[k + 1] + P[i + 2] * WAYS[k + 2]; if (s > h[w]) h[w] = s; } } return [...by.values()];
}
// The camera stands `d` along `V` from the point it looks at. Were that inside a part, it has to stand back until it is out of all of
// them, with `air` between it and the skin. Round a long body that distance changes smoothly; past a leg or an ear it changes at once,
// so whoever uses it goes there in a few pictures instead of jumping.
export function outside(parts, from, V, d, air) {
  for (let go = 0; go < 5; go++) {
    const x = from[0] + V[0] * d, y = from[1] + V[1] * d, z = from[2] + V[2] * d; let more = 0;
    for (const h of parts) { let out = Infinity; for (let w = 0, k = 0; w < 26; w++, k += 3) { const left = h[w] + air - (x * WAYS[k] + y * WAYS[k + 1] + z * WAYS[k + 2]); if (left <= 0) { out = 0; break; } const n = V[0] * WAYS[k] + V[1] * WAYS[k + 1] + V[2] * WAYS[k + 2]; if (n > 1e-6 && left / n < out) out = left / n; } if (out < Infinity && out > more) more = out; }
    if (!more) break; d += more + 1e-5;
  }
  return d;
}
// While it walks or dances, the camera keeps the last few seconds of movement in view: it steps back or aside only as far as
// it must, stays there while the movement repeats, and comes back slowly. What a dance throws too high or too wide for that goes
// behind the controls for a moment, so the creature is never made tiny for it. The feet stay in view, and it does not leave the picture.
export class Follow {
  constructor() { this.clear(); }
  clear() { this.k = 1; this.x = this.y = 0; this.seen = []; this.time = 0; return this; }
  get still() { return this.k === 1 && !this.x && !this.y; }
  // P: its corners now, or nothing when it stands still again. base: the first view. A: the free part of the picture, all: the whole of
  // it. dance: the head may go behind the controls above, and there is a limit to how small it becomes. One that stretches out to walk is long, not small.
  step(dt, P, base, ax, A, all, dance = false) {
    if (dance) A = { ...A, t: all.t };
    this.time += dt; const { at, dist } = base; let k = 1, x = 0, y = 0, out = false;
    if (P) {
      const seen = reach(P, base.centre, ax, dist * this.k, .5), e = { l: seen.l * this.k, r: seen.r * this.k, b: seen.b * this.k, t: seen.t * this.k }, hold = dance ? 3 : 7; out = at[1] + this.y + seen.b < A.b + .02 || at[1] + this.y + seen.t > all.t || at[0] + this.x + seen.l < all.l || at[0] + this.x + seen.r > all.r;
      const slot = Math.floor(this.time * 2), last = this.seen.at(-1), join = (a, b) => ({ slot: a.slot, l: Math.min(a.l, b.l), r: Math.max(a.r, b.r), b: Math.min(a.b, b.b), t: Math.max(a.t, b.t) }); if (last?.slot === slot) this.seen[this.seen.length - 1] = join(last, e); else this.seen.push({ slot, ...e }); while (this.seen[0].slot < slot - hold) this.seen.shift();
      const s = this.seen.reduce(join), w = A.r - A.l, h = A.t - A.b, m = (1 - FULL) / 2, off = (lo, hi, from, to) => hi - lo > to - from ? from - lo : lo < from ? from - lo : hi > to ? to - hi : 0; const wide = s.r - s.l, tall = s.t - s.b; k = Math.max(clamp(Math.max(wide / (FULL * w), tall / (FULL * h)), 1, dance ? 1 / LEAST : 4), Math.min(dance ? 1 / SMALL : 4, Math.max(wide / (all.r - all.l) / .96, tall / (all.t - A.b - m * h) / .98)));
      x = wide / k > FULL * w ? (A.l + A.r - (s.l + s.r) / k) / 2 - at[0] : off(at[0] + s.l / k, at[0] + s.r / k, A.l + m * w, A.r - m * w); x += off(at[0] + x + s.l / k, at[0] + x + s.r / k, all.l * .98, all.r * .98); y = off(at[1] + s.b / k, at[1] + s.t / k, A.b + m * h, A.t - m * h);
    } else this.seen.length = 0;
    const q = 1 - Math.exp(-dt * (k > this.k ? out ? 18 : 10 : P ? 1.4 : 4)), near = (a, b, t) => Math.abs(b - a) < t ? b : a + (b - a) * q; this.k = near(this.k, k, .002); const p = 1 - Math.exp(-dt * (out ? 12 : 6)), ease = (a, b) => Math.abs(b - a) < 4e-4 ? b : a + (b - a) * p; this.x = ease(this.x, x); this.y = ease(this.y, y); return this;
  }
}
