// What grows or lies on a creature: moss, frost, crystals, armour, flowers. Each is painted into the skin, thickens it a
// little, and sends out real shapes (tufts, hanging strands, shards, icicles, blossoms), so it shows in the outline too.
import { clamp, fbm, mix, pn, random, smooth } from './noise.js';
import { KIND } from './matter.js';
import { TILE, tile } from './coat.js';
export const OVER = { moss: [.062, .125, .020], frost: [.80, .90, .98], crystals: [.50, .30, .95], armour: [.50, .52, .56], flowers: [.055, .125, .028] };
const lay = o => ({ kind: OVER[o.kind] ? o.kind : 'moss', amount: clamp(o.amount ?? .7, .05, 1), color: o.color || OVER[o.kind] || OVER.moss, own: !!o.color, patches: (o.amount ?? .7) <= .5, edge: .84, low: 0, tall: 1 });
export const layer = o => o && o.kind ? lay(o) : null;

// Up to one half, the amount is a share of the skin: patches where rain and light arrive (back, shoulders, crown), with
// clean skin between them. Plates of armour lie from the top down to one line: a bare patch among them looks like a hole. `level` finds the edge that gives exactly this share on this body. More than half covers it all.
const lies = ({ kind, low, tall }, x, y, z, up) => (kind === 'armour' ? 1.1 : .34) * (y - low) / tall + (kind === 'armour' ? .16 * up + .10 * fbm(x * 3 + 2, y * 3 + 2, z * 3 + 2) : .42 * up + 1.15 * fbm(x * 3.4 + 2, y * 3.4 + 2, z * 3.4 + 2) + .22 * pn(x * 19, y * 19, z * 19));
export function level(L, P, N, free, area, U) {
  const n = area.length, s = new Float32Array(n), at = []; let all = 0, lo = 9e9, hi = -9e9; for (let i = 1; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } L.low = lo / U; L.tall = Math.max(.1, (hi - lo) / U); for (let i = 0; i < n; i++) { all += area[i]; if (free[i] < .5 || !area[i]) continue; s[i] = lies(L, P[i * 3] / U, P[i * 3 + 1] / U, P[i * 3 + 2] / U, N[i * 3 + 1]); at.push(i); }
  at.sort((a, b) => s[b] - s[a]); let sum = 0; for (const i of at) { sum += area[i]; L.edge = s[i]; if (sum >= all * L.amount) break; }
}

// How much of it lies at this point. up: how much the skin looks at the sky. free: 0 at the eyes, nose and mouth.
export function mask(L, x, y, z, up, free) {
  const { kind, amount } = L; if (L.patches) { const e = kind === 'armour' ? .01 : .05; return smooth(lies(L, x, y, z, up), L.edge - e, L.edge + e) * (kind === 'armour' ? smooth(free, .45, .55) : free); }
  const big = fbm(x * 5 + 2, y * 5 + 2, z * 5 + 2), mid = pn(x * 17, y * 17, z * 17), t = 1.30 - .95 * amount - (kind === 'crystals' ? .25 : .95) * smooth(amount, .66, .82);          // "covered in" means everywhere; less than that leaves gaps
  if (kind === 'armour') return smooth(.80 + .25 * up + .2 * big, t - .02, t + .02) * smooth(free, .45, .55);
  const f = kind === 'frost' ? big * 1.1 + mid * .35 + .38 * up : kind === 'crystals' ? big * 1.2 + mid * .3 + .25 * up - .18 : kind === 'flowers' ? big * 1.2 + mid * .3 + .30 * up - .05 : big * 1.3 + mid * .25 + .30 * up + (up < -.5 ? .16 : 0);
  return smooth(f, t - .08, t + .08) * free;
}
// How far it stands off the skin, in units of the body.
export const thick = ({ kind, patches }, m, x, y, z) => (patches && kind !== 'armour' ? .45 : 1) * (kind === 'moss' ? m * (.006 + .034 * pn(x * 13, y * 13, z * 13)) : kind === 'armour' ? m * .013 : kind === 'frost' ? m * .004 : kind === 'flowers' ? m * .008 * pn(x * 20, y * 20, z * 20) : 0);

// Paints it over colour c. Returns [height, stuff and tilt or 255, how much].
const out = [0, 255, 0];
export function cover(L, c, x, y, z, T, S, up, m) {
  const { kind, color } = L; let h = 0, stuff = 255; const fine = pn(x * 190, y * 190, z * 190), mid = pn(x * 60, y * 60, z * 60);
  if (kind === 'moss') { const e = clamp(m * 1.3 + (fine - .5) * .7 * (m < 1 ? 1 : 0)), v = (.34 + .85 * mid) * (.55 + .95 * fine), warm = pn(x * 9, y * 9, z * 9); c[0] = mix(c[0], color[0] * v * (.75 + .8 * warm), e); c[1] = mix(c[1], color[1] * v, e); c[2] = mix(c[2], color[2] * v, e); h = e * (.005 * mid + .003 * fine); }
  else if (kind === 'flowers') { const e = clamp(m * 1.2 + (fine - .5) * .8) * .85, v = (.45 + .8 * mid) * (.6 + .8 * fine), leaf = L.own ? OVER.flowers : color; for (let k = 0; k < 3; k++) c[k] = mix(c[k], leaf[k] * v, e); h = e * .004 * mid; }
  else if (kind === 'frost') { const vein = 1 - smooth(Math.abs(pn(x * 34 + mid * 2, y * 34, z * 34 + mid * 2) * 2 - 1), .03, .30), e = clamp(m * (.22 + .55 * vein + .5 * fine + .35 * clamp(up))); const s = .72 + .32 * fine; for (let k = 0; k < 3; k++) c[k] = mix(c[k], color[k] * s, e); if (fine > .86 && m > .3) for (let k = 0; k < 3; k++) c[k] = mix(c[k], 1, .8); h = e * (.002 + .002 * vein); }
  else if (kind === 'crystals') { const e = clamp(m * .42 + (fine - .5) * .6 * m), v = .2 + .35 * mid + .4 * fine; for (let k = 0; k < 3; k++) c[k] = mix(c[k], color[k] * v * .5, e); h = e * .003 * mid; }
  else if (m > .5) {                                   // armour: overlapping plates with a bevel, dark gaps and rivets
    const f = 7.5; tile(x * f, y * f, z * f, T, S, .80); const g = TILE[1], a = TILE[3], b = TILE[4], r = Math.hypot(a, b), w = Math.atan2(b, a), gap = 1 - smooth(g, .025, .05), bevel = smooth(g, .04, .07) * (1 - smooth(g, .15, .20)), riv = (1 - smooth(Math.hypot(r - .30, (((w / 1.5708 % 1) + 1.5) % 1 - .5) * 1.5708 * r), .030, .042)) * smooth(g, .12, .18), scratch = pn(x * 150, y * 12, z * 150);
    const k = (.80 + .30 * TILE[2]) * (.90 + .16 * scratch) * (1 - .92 * gap) * (1 + .35 * bevel) * (1 + .5 * riv); for (let q = 0; q < 3; q++) c[q] = Math.min(1, color[q] * k); const j = riv > .3 ? 4 : bevel > .4 ? 1 + ((((w / 6.2832 + 1) % 1) * 15) | 0) : 0; stuff = gap > .5 ? 255 : KIND.metal << 4 | j; h = .010 * (1 - gap) + .004 * riv + .003 * a; out[0] = h; out[1] = stuff; out[2] = 1; return out;
  } else { out[0] = 0; out[1] = 255; out[2] = 0; return out; }
  out[0] = h; out[1] = stuff; out[2] = m; return out;
}

// --- shapes that stand on the skin --------------------------------------------------------------------------------------
class Growth {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.h = []; }
  v(p, n, c, host) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(c[0], c[1], c[2]); this.h.push(host); return this.h.length - 1; }
  done(name, host, extra) { const k = this.h.length; if (!k) return null; const joints = new Uint16Array(k * 4), weights = new Float32Array(k * 4), light = new Float32Array(k * 3), parts = new Uint8Array(k), H = this.h; for (let i = 0; i < k; i++) { const o = H[i]; for (let j = 0; j < 4; j++) { joints[i * 4 + j] = host.joints[o * 4 + j]; weights[i * 4 + j] = host.weights[o * 4 + j]; } for (let j = 0; j < 3; j++) light[i * 3 + j] = host.light[o * 3 + j]; parts[i] = host.part ? host.part[o] : host.partId; } return { name, part: 'coat', parts, pos: Float32Array.from(this.p), normal: Float32Array.from(this.n), color: Float32Array.from(this.c), tri: Uint32Array.from(this.i), joints, weights, light, gloss: 0, twoSided: true, ...extra }; }
}
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], go = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k], tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
// Picks points on the surface, more where `want` (one number per corner) says so.
function spots(host, count, want, rnd) {
  const { pos: P, normal: N, tri: I } = host, T = I.length / 3, sum = new Float64Array(T); let s = 0; for (let t = 0; t < T; t++) { const a = I[t * 3], b = I[t * 3 + 1], c = I[t * 3 + 2], w = (want[a] + want[b] + want[c]) / 3; if (w > .02) { const A = a * 3, B = b * 3, E = c * 3, ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[E] - P[A], vy = P[E + 1] - P[A + 1], vz = P[E + 2] - P[A + 2]; s += w * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; } sum[t] = s; }
  const list = []; if (s > 0) for (let k = 0; k < count; k++) { const x = (k + rnd()) / count * s; let lo = 0, hi = T - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < x) lo = m + 1; else hi = m; } let q = rnd(), r = rnd(); if (q + r > 1) { q = 1 - q; r = 1 - r; } const a = I[lo * 3], b = I[lo * 3 + 1], c = I[lo * 3 + 2], w = 1 - q - r, at = (A, j) => A[a * 3 + j] * w + A[b * 3 + j] * q + A[c * 3 + j] * r; list.push({ p: [at(P, 0), at(P, 1), at(P, 2)], n: unit([at(N, 0), at(N, 1), at(N, 2)]), host: w > .4 ? a : q > .4 ? b : c }); } return list;
}
const frame = (n, rnd) => { const r = unit([rnd() - .5, rnd() - .5, rnd() - .5]), a = unit(cross(n, r)); return [a, cross(n, a)]; };
// One six-sided shard with flat faces. Grows from p along d.
function shard(g, p, d, len, r, c, host, rnd, { sides = 6, shoulder = .70 } = {}) { const [a, b] = frame(d, rnd), ring = (t, w) => Array.from({ length: sides }, (_, k) => { const q = k / sides * 6.2832; return go(go(go(p, d, len * t), a, Math.cos(q) * r * w), b, Math.sin(q) * r * w); }), A = ring(-.10, .85), B = ring(shoulder, 1), top = go(p, d, len); for (let k = 0; k < sides; k++) { const e = (k + 1) % sides, q = (k + .5) / sides * 6.2832, n = unit([a[0] * Math.cos(q) + b[0] * Math.sin(q), a[1] * Math.cos(q) + b[1] * Math.sin(q), a[2] * Math.cos(q) + b[2] * Math.sin(q)]), m = unit(go(tint(n, len * (1 - shoulder)), d, r)), s = .75 + .5 * rnd(), lo = tint(c, .55 * s), hi = tint(c, 1.05 * s), i = g.v(A[k], n, lo, host); g.v(A[e], n, lo, host); g.v(B[k], n, hi, host); g.v(B[e], n, hi, host); g.i.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); const j = g.v(B[k], m, hi, host); g.v(B[e], m, hi, host); g.v(top, m, tint(c, 1.5), host); g.i.push(j, j + 1, j + 2); } }
const PETALS = [[.86, .86, .80], [.90, .32, .48], [.95, .62, .10], [.55, .30, .85], [.85, .12, .14], [.40, .60, .95]];

// host: { pos, normal, tri, joints, weights, light, part | partId }; m: how much lies at each corner; U: unit of the body.
// here: which corners wear it at all, when it lies on one part only.
export function grow(L, host, m, U, seed = 5, share = 1, here = null) {
  const g = new Growth(), rnd = random(seed * 977 + 13), N = host.normal, { kind, amount, color: C, patches } = L; if (patches) share *= kind === 'crystals' ? 1.8 : .62;          // as dense as before, on less skin
  if (kind === 'moss') {
    for (const { p, n: q, host: h } of spots(host, Math.round(2300 * (.35 + .65 * amount) * share), m, rnd)) { const [a, b] = frame(q, rnd), w = rnd() * 6.28, big = (.6 + .9 * rnd() * rnd()) * (patches ? .72 : 1), sun = .7 + .6 * rnd(), yellow = rnd() * .9; for (let k = 0; k < 3; k++) { const t = w + k * 2.1, s = [a[0] * Math.cos(t) + b[0] * Math.sin(t), a[1] * Math.cos(t) + b[1] * Math.sin(t), a[2] * Math.cos(t) + b[2] * Math.sin(t)], x = cross(q, s), d = unit(go(go(q, s, .75), [0, 1, 0], .15)), l = (.022 + .030 * rnd()) * U * big, r = .0085 * U * big, o = go(p, q, -.004 * U), i = g.v(go(o, x, r), q, tint(C, .42 * sun), h); g.v(go(o, x, -r), q, tint(C, .42 * sun), h); g.v(go(o, d, l), unit(go(q, d, .6)), [C[0] * (2.0 + yellow) * sun, C[1] * 2.1 * sun, C[2] * 1.6 * sun], h); g.i.push(i, i + 1, i + 2); } }
    // strands that hang from the belly, the jaw and the tail
    const low = m.map((v, i) => v * smooth(-N[i * 3 + 1], .25, .75)); for (const { p, n: q, host: h } of spots(host, Math.round((patches ? 60 : 260) * amount * share), low, rnd)) { const l = Math.min((.05 + .17 * rnd() * rnd()) * U, Math.max(.02 * U, p[1] - L.low * U)), r = (.0035 + .004 * rnd()) * U, yaw = rnd() * 6.28, sun = .55 + .6 * rnd(), a = [Math.cos(yaw), 0, Math.sin(yaw)], sway = (rnd() - .5) * .3; let last = -1; for (let k = 0; k <= 4; k++) { const t = k / 4, o = go(go(p, q, .003 * U), [sway * Math.sin(t * 2.6), -1, sway * .4], l * t), w = r * (1 - .8 * t * t), c = tint(C, (.55 + 1.2 * t) * sun), i = g.v(go(o, a, w), q, c, h); g.v(go(o, a, -w), q, c, h); if (last >= 0) g.i.push(last, last + 1, i, last + 1, i + 1, i); last = i; } }
    return g.done('moss', host);
  }
  if (kind === 'flowers') {
    const leaf = L.own ? OVER.flowers : C, want = L.own ? [C, tint(C, 1.35).map(v => Math.min(.95, v + .08)), tint(C, .8)] : PETALS;
    for (const { p, n: q, host: h } of spots(host, Math.round((60 + 330 * amount) * share), m, rnd)) { const [a, b] = frame(q, rnd), R = (.016 + .024 * rnd()) * U, c = want[(rnd() * rnd() * want.length * 1.3 | 0) % want.length], o = go(p, q, (.010 + .012 * rnd()) * U), five = rnd() > .3 ? 5 : 6, at = (t, r, up) => go(go(go(o, a, Math.cos(t) * r), b, Math.sin(t) * r), q, up); for (let k = 0; k < five; k++) { const t = k / five * 6.2832, w = 3.1 / five, i = g.v(o, q, tint(c, .45), h); g.v(at(t - w * .8, R * .68, R * .18), q, tint(c, .85), h); g.v(at(t, R, R * .30), q, c, h); g.v(at(t + w * .8, R * .68, R * .18), q, tint(c, 1.05), h); g.i.push(i, i + 1, i + 2, i, i + 2, i + 3); }
      const mid = g.v(go(o, q, R * .26), q, [.95, .62, .06], h); for (let k = 0; k < 5; k++) g.v(at(k / 5 * 6.2832, R * .24, R * .12), q, [.62, .32, .03], h); for (let k = 0; k < 5; k++) g.i.push(mid, mid + 1 + k, mid + 1 + (k + 1) % 5);
      for (let k = 0; k < 2; k++) { const t = rnd() * 6.28, i = g.v(p, q, tint(leaf, .6), h); g.v(at(t - .35, R * 1.0, -R * .2), q, tint(leaf, 1.4), h); g.v(at(t, R * 1.75, 0), q, tint(leaf, 2.4), h); g.v(at(t + .35, R * 1.0, -R * .2), q, tint(leaf, 1.1), h); g.i.push(i, i + 1, i + 2, i, i + 2, i + 3); } }
    return g.done('flowers', host);
  }
  if (kind === 'crystals') {
    const want = m.map((v, i) => (.15 + v) * smooth(N[i * 3 + 1], -.35, .45) * (v > .02 ? 1 : 0)), clumps = Math.max(3, Math.round((8 + 34 * amount) * share));
    for (const { p, n: q, host: h } of spots(host, clumps, want, rnd)) { const [a, b] = frame(q, rnd), many = 3 + (rnd() * 4 | 0), size = .5 + .9 * rnd() * rnd() + .35 * amount; for (let k = 0; k < many; k++) { const t = k / many * 6.28 + rnd(), s = k ? .35 + .45 * rnd() : .12 * rnd(), d = unit(go(go(go(q, a, Math.cos(t) * s), b, Math.sin(t) * s), [0, 1, 0], .22)), l = (k ? .05 + .05 * rnd() : .115) * size * U, off = k ? .014 * U * size : 0; shard(g, go(go(go(p, a, Math.cos(t) * off), b, Math.sin(t) * off), q, -.006 * U), d, l, l * (.13 + .06 * rnd()), C, h, rnd, { shoulder: .62 + .15 * rnd() }); } }
    return g.done('crystals', host, { mat: KIND.crystal });
  }
  if (kind === 'frost') { const low = m.map((v, i) => here && !here[i] ? 0 : (patches ? v > .02 ? 1 : 0 : .2 + v) * smooth(-N[i * 3 + 1], patches ? -.1 : .45, patches ? .4 : .85)); for (const { p, host: h } of spots(host, Math.round(90 * amount * share), low, rnd)) { const l = (.025 + .085 * rnd() * rnd()) * U; shard(g, go(p, [0, 1, 0], .006 * U), [0, -1, 0], l, l * .10 + .0025 * U, [.72, .88, 1], h, rnd, { sides: 5, shoulder: .12 }); } return g.done('icicles', host, { mat: KIND.ice }); }
  return null;
}
