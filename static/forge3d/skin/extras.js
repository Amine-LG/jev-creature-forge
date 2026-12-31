import { folded, tail as plumes } from './plumage.js';
import { tresses } from './tresses.js';
import { KIND } from './matter.js';
import { look } from './look.js';
import { wearables } from './wear.js';
import { garments } from './garments.js';
// Parts that join the body at anatomy sockets: wings, horns, antlers, a crown, pincers and a scorpion's sting.
// Plain arithmetic on typed arrays, no DOM and no three.js, so it runs in the worker with the rest of the build.
// extras(body, phenotype) -> [{ name, pos, normal, color, tri, joints, weights, gloss, twoSided }]
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const turn = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d]; };
const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
// a smooth curve through points (Catmull-Rom), read at t in 0..1
const curve = pts => t => { const n = pts.length - 1, f = clamp(t) * n, k = Math.min(n - 1, Math.floor(f)), u = f - k, p = i => pts[clamp(i, 0, n)], a = p(k - 1), b = p(k), c = p(k + 1), d = p(k + 2); return b.map((_, i) => .5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u * u * u)); };
const table = rows => t => { let k = 0; while (k < rows.length - 2 && t > rows[k + 1][0]) k++; const [a, ...p] = rows[k], [b, ...q] = rows[k + 1], u = smooth(a, b, t); return p.map((v, i) => v + (q[i] - v) * u); };

export class Mesh {
  constructor() { this.p = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(q, c) { this.p.push(q[0], q[1], q[2]); this.c.push(c[0], c[1], c[2]); return this.count - 1; }
  flip(from) { for (let t = from; t < this.i.length; t += 3) { const x = this.i[t + 1]; this.i[t + 1] = this.i[t + 2]; this.i[t + 2] = x; } }
  // rings of the same length, joined; `closed` wraps each ring round, caps close the ends
  loft(rings, paint, { closed = true, capA = false, capB = false } = {}) {
    const s = this.count, n = rings[0].length; rings.forEach((ring, r) => ring.forEach((q, c) => this.vert(q, paint(r / (rings.length - 1), c / n, r, c))));
    for (let r = 1; r < rings.length; r++) for (let c = 0; c < (closed ? n : n - 1); c++) { const a = s + (r - 1) * n + c, b = s + (r - 1) * n + (c + 1) % n, d = s + r * n + c, e = s + r * n + (c + 1) % n; this.i.push(a, b, d, b, e, d); }
    for (const [on, r] of [[capA, 0], [capB, rings.length - 1]]) if (on) { const m = mul(rings[r].reduce((a, q) => add(a, q), [0, 0, 0]), 1 / n), k = this.vert(m, paint(r ? 1 : 0, 0, r, 0)); for (let c = 0; c < n; c++) { const a = s + r * n + c, b = s + r * n + (c + 1) % n; r ? this.i.push(a, b, k) : this.i.push(b, a, k); } }
  }
  // a closed solid, turned outside out if its volume comes out negative
  solid(rings, paint, caps = { capA: true, capB: true }) { const from = this.i.length, o = rings[0][0]; this.loft(rings, paint, caps); let v = 0; const q = i => [this.p[i * 3] - o[0], this.p[i * 3 + 1] - o[1], this.p[i * 3 + 2] - o[2]]; for (let t = from; t < this.i.length; t += 3) v += dot(q(this.i[t]), cross(q(this.i[t + 1]), q(this.i[t + 2]))); if (v < 0) this.flip(from); }
  // a tube along points: parallel-transported frame, radius(t) -> [across, over]
  sweep(points, radius, paint, { sides = 10, up = [0, 0, 1], relief = () => 1 } = {}) {
    const N = points.length, T = points.map((_, k) => unit(sub(points[Math.min(N - 1, k + 1)], points[Math.max(0, k - 1)]))); let a = unit(add(up, T[0], -dot(up, T[0])));
    this.solid(points.map((q, k) => { a = unit(add(a, T[k], -dot(a, T[k]))); const b = cross(T[k], a), [ra, rb] = radius(k / (N - 1)); return Array.from({ length: sides }, (_, j) => { const w = j / sides * Math.PI * 2, m = relief(k / (N - 1), w); return add(add(q, a, Math.cos(w) * ra * m), b, Math.sin(w) * rb * m); }); }), paint);
  }
  // left and right in one mesh: the right half is the mirror image, wound the other way round
  mirror() { const n = this.count, k = this.i.length; for (let i = 0; i < n; i++) { this.p.push(-this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); this.c.push(this.c[i * 3], this.c[i * 3 + 1], this.c[i * 3 + 2]); } for (let t = 0; t < k; t += 3) this.i.push(this.i[t] + n, this.i[t + 2] + n, this.i[t + 1] + n); return this; }
  done(name, joint, gloss, twoSided = false) {
    const n = this.count, pos = Float32Array.from(this.p), color = Float32Array.from(this.c), tri = Uint32Array.from(this.i), normal = new Float32Array(n * 3);
    for (let t = 0; t < tri.length; t += 3) { const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3, x = cross([pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]]); for (const k of [a, b, c]) for (let j = 0; j < 3; j++) normal[k + j] += x[j]; }
    for (let i = 0; i < n; i++) normal.set(unit([normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]]), i * 3);
    const joints = new Uint16Array(n * 4), weights = new Float32Array(n * 4); for (let i = 0; i < n; i++) { joints[i * 4] = joint; weights[i * 4] = 1; }
    return { name, pos, normal, color, tri, joints, weights, gloss, twoSided };
  }
}

// --- where things grow ---------------------------------------------------------------------------------------------
function frame(body) {
  const B = Object.fromEntries(body.bones.map((b, i) => [b.name, { ...b, i }])), pel = B.pelvis || { ...body.bones[0], i: 0 }, che = B.chest || B.spine2 || pel, s = unit(sub(che.head, pel.head)), upright = smooth(.45, .9, s[1]), k = B['scapula.L']?.head || add(che.head, [.06 * body.unit, .04 * body.unit, 0]);
  return { B, chest: che, pelvis: pel, upright, back: unit(mix([0, 1, 0], [0, .12, -1], upright)), spine: s, scapula: k };
}
// the skin seen from outside along `d`, near the line through `at`: where a part leaves the body
function surface(body, at, d, reach) {
  const p = body.pos; let best = -1e9, out = at;
  for (let r = reach; best < -1e8 && r < reach * 9; r *= 1.6) for (let i = 0; i < p.length; i += 3) { const x = p[i] - at[0], y = p[i + 1] - at[1], z = p[i + 2] - at[2], h = x * d[0] + y * d[1] + z * d[2]; if (h > best && h < body.unit * .4 && Math.hypot(x - d[0] * h, y - d[1] * h, z - d[2] * h) < r) { best = h; out = [p[i], p[i + 1], p[i + 2]]; } }
  return out;
}

// --- wings ---------------------------------------------------------------------------------------------------------
// A wing is drawn in its own plane: s runs out along the arm, c runs back along the feathers, h stands off the plane.
function wingSpace(F, k, pair, open = 0) {
  const lean = pair * .34, A = unit(add(mix(mix([.58, .66, -.48], [.80, .56, -.20], open), [.84, .40, -.36], F.upright), [0, -lean, -lean])), back = unit(add(mix([.06, -.42, -.90], [.16, -.93, -.34], F.upright), [0, -lean * .3, 0])), C = unit(add(back, A, -dot(back, A))), H = unit(cross(C, A));
  // cupped like a hand: the far end bends back over the body
  return (o, s, c, h) => add(add(add(o, A, s * k), C, c * k), H, (h - .30 * s * s + .16 * c * c) * k);
}
// one feather: a closed, rounded blade with a raised quill and a soft rounded end
const HEX = [[-1, 0], [-.52, .62], [0, 1.25], [.55, .55], [1, -.05], [0, -.75]], QUAD = [[-1, 0], [0, 1.25], [1, -.05], [0, -.75]];
function feather(m, put, [s, c, h], angle, length, width, curl, shade, { rows = 6, under = 1, tilt = 0, plain = false } = {}) {
  const d = [Math.cos(angle), Math.sin(angle)], e = [-d[1], d[0]], rings = [];
  for (let r = 0; r <= rows; r++) { const x0 = r / rows, t = x0 > .55 ? 1 - (1 - x0) ** 1.6 / .45 ** .6 : x0, round = t > .7 ? Math.sqrt(Math.max(.012, 1 - ((t - .7) / .3) ** 2)) : 1, w = width * (.42 + .58 * smooth(0, .3, t)) * round, thick = width * (.20 - .10 * t) * (.35 + .65 * round), l = length * t, off = curl * length * t * t;
    rings.push((plain ? QUAD : HEX).map(([u, v]) => { const x = u * w * (u < 0 ? .78 : 1.12); return put(s + d[0] * l + e[0] * (x - off), c + d[1] * l + e[1] * (x - off), h + v * thick * under - u * u * w * .10 * under + tilt * x - .06 * length * t * t * under); })); }
  m.solid(rings, (t, _, r, j) => shade(t, plain ? [0, 2, 4, 5][j] : j), { capB: true });
}
function featherWing(m, put, W, seed, lite) {
  const R = rng(seed), main = W.main, tip = W.tip || mul(main, .35), pale = mix(mul(main, 1.55), [.85, .82, .76], .16).map(v => Math.min(.95, v)), S = curve([[-.15, .03], [.02, .035], [.17, .085], [.29, .055], [.41, -.035], [.52, -.02], [.63, .06]]), n = k => Math.max(4, Math.round(k * (lite ? .7 : 1)));
  const shade = (layer, tint) => (t, j) => { let q = layer < 2 ? mix(mix(pale, main, smooth(0, .34, t) * .75 + .25), tip, smooth(.28, .82, t)) : mix(mul(main, .72), mix(main, pale, .42), smooth(.45, .95, t)); q = mul(q, tint * (j === 5 ? .72 : 1) * (.60 + .40 * smooth(0, .22, t))); if (j === 2) q = mix(q, pale, layer < 2 ? .62 * (1 - .55 * t) : .22); return (j === 0 || j === 4) && layer < 2 ? mul(q, .80) : q; };
  const row = (from, to, count, length, width, back, h, angle, layer, curl, o = {}) => { for (let i = 0; i < count; i++) { const u = count > 1 ? i / (count - 1) : 0, q = S(from + (to - from) * u); feather(m, put, [q[0], q[1] + back, h + (i % 2 ? .0016 : -.0016)], angle(u) + (R() - .5) * .05, length(u) * (.96 + .08 * R()), width(u) * (lite ? 1.35 : 1) * (.95 + .1 * R()), curl, shade(layer, .84 + .3 * R()), o); } };
  const P = Math.PI / 2, rows = lite ? 4 : 6, small = { rows: 3, plain: true }, inside = { ...small, under: -1 };
  // flight feathers: secondaries on the forearm, primaries half folded on the hand
  row(.14, .63, n(10), u => .33 + .10 * u, () => .043, 0, -.004, u => P + .30 - .20 * u, 1, .05, { rows: rows - 1, tilt: .10 });
  row(.64, 1, n(9), u => .46 + .13 * Math.sin(u * 2.5) - .04 * u, u => .037 - .008 * u, 0, -.002, u => P + .06 - .66 * u ** 1.05, 0, .07, { rows, tilt: .14 });
  // coverts: each row shorter, higher and further forward, like tiles on a roof
  row(.10, .99, n(14), u => .245 - .03 * u, () => .045, -.004, .014, u => P + .28 - .76 * smooth(.45, 1.1, u), 2, .04, { rows: 3, tilt: .08 });
  row(.08, .98, n(15), () => .160, () => .042, -.018, .025, u => P + .26 - .74 * smooth(.48, 1.1, u), 3, .03, small);
  row(.07, .97, n(16), () => .108, () => .038, -.032, .033, u => P + .24 - .72 * smooth(.5, 1.1, u), 4, .02, small);
  row(.07, .96, n(17), () => .074, () => .033, -.050, .036, u => P + .22 - .7 * smooth(.5, 1.1, u), 5, .02, small);
  // the inner face has its own two rows
  row(.12, .98, n(11), () => .19, () => .050, -.004, -.018, u => P + .26 - .74 * smooth(.48, 1.1, u), 3, .03, inside);
  row(.10, .96, n(11), () => .10, () => .046, -.022, -.030, u => P + .24 - .72 * smooth(.5, 1.1, u), 4, .02, inside);
  arm(m, put, S, table([[0, .035, .03], [.12, .080, .052], [.24, .076, .050], [.38, .056, .042], [.5, .046, .034], [.66, .042, .031], [.84, .026, .018], [1, .008, .006]]), (t, w) => mul(mix(main, pale, .18 + .16 * Math.sin(w * 18.85 + t * 40)), .74 + .12 * Math.sin(t * 90)), 15, 10);
}
// the arm inside the wing: a thick shoulder buried in the back, the swell of the upper arm, elbow, wrist and hand
function arm(m, put, S, radius, paint, rows, sides = 12) {
  m.solid(Array.from({ length: rows + 1 }, (_, r) => { const t = r / rows, q = S(t), e = S(Math.min(1, t + .02)), f = S(Math.max(0, t - .02)), d = Math.hypot(e[0] - f[0], e[1] - f[1]) || 1, x = [(e[0] - f[0]) / d, (e[1] - f[1]) / d], [ra, rb] = radius(t); return Array.from({ length: sides }, (_, j) => { const w = j / sides * Math.PI * 2, a = Math.cos(w) * ra; return put(q[0] - x[1] * a, q[1] + x[0] * a, Math.sin(w) * rb); }); }), paint);
}
// a thin sheet with two faces, so it is solid from both sides
function sheet(m, at, rows, cols, thick, paint) { for (const side of [1, -1]) { const from = m.i.length; m.loft(Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cols }, (_, j) => at(r / rows, j / (cols - 1), side * thick))), (t, _, r, j) => paint(t, j / (cols - 1), r, j), { closed: false }); if (side < 0) m.flip(from); } }
function batWing(m, put, W) {
  const main = W.main, dark = mul(main, .42), bone = mix(mul(main, .7), [.30, .24, .20], .15), S = [0, .02], E = [.20, .16], T = [.40, -.05], tips = [[.88, .10], [.80, .42], [.56, .60], [.27, .62]], hip = [.02, .46];
  const line = (a, c, sag) => t => { const h = sag * Math.sin(t * Math.PI); return [a[0] + (c[0] - a[0]) * t + (c[1] - a[1]) * h, a[1] + (c[1] - a[1]) * t + (a[0] - c[0]) * h]; }, rays = [...tips.map((q, k) => line(T, q, .10 - .03 * k)), t => t < .4 ? line(T, E, 0)(t / .4) : line(E, hip, -.05)((t - .4) / .6)];
  rays.slice(0, 4).forEach((f, k) => { const r = .0125 - .001 * k; arm(m, put, f, t => { const v = r * (1 - .72 * t) * (1 + .55 * Math.exp(-((t - .36) ** 2) * 500) + .45 * Math.exp(-((t - .68) ** 2) * 600) + .7 * Math.exp(-t * t * 300)); return [v, v * 1.15]; }, t => mul(bone, 1 - .35 * t), 16, 8); });
  arm(m, put, curve([[-.15, -.01], S, [.10, .11], E, [.29, .07], [.36, -.02], T, [.43, -.10]]), table([[0, .035, .03], [.12, .078, .050], [.22, .064, .044], [.32, .044, .036], [.42, .034, .030], [.60, .026, .024], [.82, .022, .021], [.90, .024, .022], [1, .003, .003]]), (t, w) => mul(bone, .85 + .15 * Math.cos(w * 6.283)), 24);
  // skin between the fingers, scalloped at the edge, slack in the middle
  for (let f = 0; f < 4; f++) sheet(m, (t, u, h) => { const a = rays[f](t), b = rays[f + 1](t), pull = Math.sin(u * Math.PI), q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], k = pull * .20 * t * t; return put(q[0] + (T[0] - q[0]) * k, q[1] + (T[1] - q[1]) * k, -pull * .05 * t + h); }, 11, 9, .0022, (t, u) => mul(mix(main, dark, .25 + .35 * Math.abs(u - .5) * 2 + Math.max(0, Math.sin(u * 19 + t * 5)) ** 4 * .16), .82 + .3 * Math.sin(u * Math.PI) * t));
}
function insectWing(m, put, W) {
  const vein = mul(W.main, .22), pale = mix(W.main, [.75, .82, .85], .45); arm(m, put, curve([[-.05, .02], [.02, 0], [.08, -.01]]), table([[0, .06, .05], [.5, .034, .03], [1, .010, .010]]), () => vein, 6);
  for (const [len, wide, ang, off] of [[.86, .17, .10, 0], [.60, .19, .62, -.012]]) sheet(m, (t, u, h) => { const rear = Math.sin(Math.PI * clamp(t ** .72 * .985 + .02)) ** .75, fore = .077 * Math.sin(Math.PI * clamp(t * 1.02)) ** .6, x = len * t, y = (u * (fore * 1.6 + rear * 1.25) - fore * 1.6) * wide; return put(x * Math.cos(ang) - y * Math.sin(ang), x * Math.sin(ang) + y * Math.cos(ang), off + .010 * Math.sin(u * 16) * (1 - t) + h); }, 26, 13, .0016, (t, u, r, j) => mix(pale, vein, j === 0 || j === 12 || j % 3 === 1 || r % 5 === (j & 1) * 2 ? .85 : .08 + .2 * (1 - t)));
}
// Clear or folded insect wings. Each kind says where its wings point (out along the wing, and back across it), and per wing: length, width,
// how far behind the first it starts, and how its rear edge swells from the root to the tip.
const CLEAR = {
  clear: { out: [.74, .46, -.49], across: [.30, -.30, -.90], set: [[.86, .25, 0, 1.25], [.58, .20, .09, 1.1]] },
  fly: { out: [.62, .20, -.76], across: [-.70, -.05, -.70], set: [[.88, .34, 0, 1.1]] },
  long: { out: [.965, .14, .22], across: [0, -.10, -1], set: [[1.02, .155, 0, 1.35], [.96, .200, .115, .75]], sweep: -.20, net: 1 },
  narrow: { out: [.20, .10, -.97], across: [.86, -.10, .10], set: [[.84, .115, 0, 1.0]] },
  sleek: { out: [.36, .17, -.92], across: [.64, -.34, .30], set: [[.92, .165, 0, 1.2], [.62, .13, .05, 1.1]] },
  // A moth at rest is a flat triangle: the front wings lie back over the hind ones, dusty, with zigzag bands and an eye on each.
  dusty: { out: [.80, .03, -.42], across: [-.42, -.10, -.86], set: [[1.02, .50, 0, 1.35], [.66, .46, .16, .8]], solid: true, dusty: true, sweep: 0 },
  folded: { out: [.030, .015, -1], across: [.62, -.78, 0], set: [[1.02, .20, 0, 1.0]], solid: true } };
const dust = (W, first) => (t, u) => { const c = W.main, dark = mul(c, .30), pale = mix(c, [.62, .54, .46], .55), z = t + .035 * Math.abs((u * 6) % 2 - 1) - .02 * Math.sin(u * 9), band = (at, w) => 1 - smooth(w * .5, w, Math.abs(z - at)), d = Math.hypot((t - .56) * (first ? 1 : .9), (u - .46) * .55) / .085; let q = mix(mix(c, pale, .75 * band(.72, .10) + .5 * band(.30, .06)), dark, Math.min(1, .85 * band(.655, .022) + .7 * band(.36, .018) + .75 * band(.80, .02) + smooth(.93, 1, t) + .5 * smooth(.1, 0, t))); if (d < 1.25) q = d < .42 ? [.008, .007, .010] : d < .62 ? [.10, .14, .26] : d < .92 ? [.62, .40, .12] : dark; return mul(q, .9 + .1 * Math.sin(u * 57 + t * 21)); };
function clearWing(m, put, W, look, [len, wide, , swell], first = true) {
  const main = W.main, vein = look.solid ? mul(main, .55) : mul(main, .10), film = look.solid ? main : mix(main, [.80, .86, .88], .55), rows = 170, cols = 67, line = (d, w) => 1 - smooth(w * .45, w, Math.abs(d)), LONG = [.10, .24, .40, .57, .74], cells = look.net ? 26 : 9;
  const veins = (t, u) => { let v = Math.max(line(u, .035), line(u - 1, .022), line(t - 1, .012)); LONG.forEach((at, i) => { v = Math.max(v, line(u - at - .035 * Math.sin(t * 3.1 + i * 1.7), .020 * (1.25 - .6 * t))); }); const lane = LONG.filter(at => u > at + .02).length, x = t * cells + lane * .43 + .35 * Math.sin(u * 9); return Math.max(v, t > .10 ? .85 * line((x - Math.round(x)) / cells, .0075) : 0); };
  arm(m, put, curve([[-.05, .01], [.02, .005], [.10, 0]]), table([[0, .030, .026], [.5, .022, .018], [1, .006, .005]]), () => vein, 6, 8);
  m.loft(Array.from({ length: rows + 1 }, (_, r) => { const t = r / rows, x = Math.min(1, t * 1.0), round = x > .70 ? Math.sqrt(Math.max(0, 1 - ((x - .70) / .30) ** 2)) : 1, rear = (.16 + .84 * smooth(0, .55 / swell, x)) * round, fore = .10 * Math.sin(Math.PI * x) * round; return Array.from({ length: cols }, (_, j) => { const u = j / (cols - 1); return put(len * x, wide * (u * (rear + fore) - fore), .012 * Math.sin(u * 22) * (1 - x) - .03 * Math.sin(u * Math.PI)); }); }),
    look.dusty ? (t, _, r, j) => dust(W, first)(t, j / (cols - 1)) : (t, _, r, j) => mix(film, vein, Math.max(veins(t, j / (cols - 1)), t < .04 ? .7 : 0, look.net && j < 9 && t > .84 && t < .91 ? 1 : 0)), { closed: false });
}
// Butterfly wings: a great fore wing and a round hind wing, dark veins, a dark edge with a row of pale spots.
function broadWing(m, put, W) {
  const main = W.main, dark = mul(main, .07), pale = mix(main, [.95, .92, .86], .8), bend = (t, u) => .05 * Math.sin(u * Math.PI) * t + .05 * t * t;
  arm(m, put, curve([[-.05, .02], [.02, 0], [.08, -.01]]), table([[0, .05, .045], [.5, .034, .03], [1, .010, .010]]), () => dark, 6);
  for (const [from, to, edge, off] of [[-.16, .66, u => 1 - .30 * Math.sin(u * Math.PI * .62) ** 1.3 - .06 * u + .012 * Math.cos(u * 44), 0], [.58, 1.62, u => .60 + .13 * Math.sin(u * Math.PI) + .016 * Math.cos(u * 50), -.014]])
    sheet(m, (t, u, h) => { const a = from + (to - from) * u, r = edge(u) * (t + .10 * Math.sin(t * Math.PI) * (1 - u)); return put(r * Math.cos(a), r * Math.sin(a), off + bend(t, u) + h); }, 22, 19, .0018, (t, u, r, j) => {
      if (t > .84) return r === 20 && j % 2 && j > 0 && j < 18 ? pale : dark; if (j === 0 || j === 18 || r < 2) return dark;
      return t > .30 && j % 3 === 0 ? mix(main, dark, .82) : Math.abs(t - .42) < .03 ? mix(main, dark, .6) : mix(main, pale, .16 * (1 - t)); });
}
// Wings carry the animal, so they are measured against it: from tip to tip at least 1.6 times as wide as the body is long, and a
// butterfly's nearly as high as the body is tall. An upright body keeps the size of its shoulders.
const REACH = { insect: .60, bat: .56, feathered: .61 }, bodyLength = F => 2.35 * Math.hypot(...sub(F.chest.head, F.pelvis.head));
// Wings that reach lower than the ground sweep back instead, as far as they would have hung down.
function offGround(m, body) {
  if (body.swims || !m.count) return; const P = m.p, root = P[1]; let low = 9; for (let i = 1; i < P.length; i += 3) low = Math.min(low, P[i]); const floor = .02 * body.unit; if (low >= floor || root <= floor) return;
  const f = (root - floor) / (root - low); for (let i = 1; i < P.length; i += 3) if (P[i] < root) { const d = root - P[i]; P[i] = root - d * f; P[i + 1] -= d * (1 - f) * .8; }
}
function wings(body, F, W, plan) {
  const look = W.kind === 'insect' && W.shape !== 'broad' && (CLEAR[W.shape] || CLEAR.clear); if (look) {
    const U = body.unit, m = new Mesh(), up = F.upright > .5, k = clamp(W.scale || 1, .35, 2.2) * clamp(.8 * bodyLength(F) / .6, .92 * U, 1.40 * U), pairs = clamp(W.pairs || 1, 1, 3), from = up ? unit([.62, .06, -.78]) : F.back;
    for (let n = 0; n < pairs; n++) for (const [i, w] of look.set.entries()) { const turned = v => up ? unit([v[0], -v[2] * .55 + v[1], v[2] * .55 - .3]) : unit(v), at = add([up ? .012 * U : Math.max(F.scapula[0] * .72, .028 * U), F.scapula[1], F.scapula[2]], F.spine, -(w[2] * k + .15 * n * U)), A = turned(add(look.out, [0, -.12 * n, (look.sweep || 0) * i])), c0 = turned(look.across), C = unit(add(c0, A, -dot(c0, A))), H = unit(cross(C, A)), o = add(surface(body, at, from, .022 * U), from, -.018 * k); clearWing(m, (s, c, h) => add(add(add(o, A, s * k), C, c * k), H, (h - .10 * s * s) * k), W, look, w, !i); }
    offGround(m, body); const e = m.mirror().done('wings', F.chest.i, look.dusty ? .06 : look.solid ? .45 : 0, true); return look.solid ? e : { ...e, mat: KIND.glass };          // you see through the film between the veins
  }
  const U = body.unit, m = new Mesh(), pairs = clamp(W.pairs || 1, 1, 3), up = F.upright > .5, broad = W.kind === 'insect' && W.shape === 'broad', need = up ? 0 : .8 * bodyLength(F) / (REACH[W.kind] || .6), k0 = clamp(W.scale || 1, .35, 2.2) * Math.max(U * .74 * (broad ? 1.1 : 1), need), H0 = plan?.heads?.[0], ears = H0 && H0.ears !== 0 && (H0.part === 'head_elephant' || H0.ears?.kind === 'elephant'), behind = ears && !up ? .42 * Math.hypot(...sub(F.chest.head, F.pelvis.head)) : 0, flat = up && plan?.figure, from = up ? unit([.62, .06, -.78]) : F.back;      // a person's chest is flat: a root as deep as in an animal would come out in front. A four-legged back is open above; an upright one at the side of the shoulder blade
  for (let n = 0; n < pairs; n++) { const k = k0 * (1 - .20 * n), at = add([up ? .012 * U : Math.max(F.scapula[0] * .72, .028 * U), F.scapula[1], F.scapula[2]], F.spine, (-.02 - .15 * n) * U - behind), o = add(surface(body, at, from, .022 * U), from, -(flat ? .035 : .080) * Math.min(k, .74 * U)), W0 = wingSpace(F, k, n, up ? 0 : 1), stub = Math.min(flat ? .3 : 1, .5 * U / k), thin = W.shape === 'blade' ? .50 : 1, put = (s, c, h) => W0(o, s < 0 ? s * stub : s, c * thin, h);      // the root stays inside the shoulder, however large the wing
    if (broad) broadWing(m, put, W); else if (W.kind === 'insect') insectWing(m, put, W); else if (W.kind === 'bat') batWing(m, put, W); else featherWing(m, put, W, 11 + n * 7, pairs > 1); }
  offGround(m, body);
  return m.mirror().done('wings', F.chest.i, { insect: .6, bat: .35 }[W.kind] ?? .18, W.kind === 'insect' || W.kind === 'bat');
}

// --- horns ---------------------------------------------------------------------------------------------------------
// start direction, bend axis, total turn, length, base radii, sideways drift, rings (count, depth), profile
const HORNS = {
  single: { d: [0, .93, .37], axis: [-1, 0, 0], turn: .10, len: .62, r: [.026, .025], rings: [13, .13], fade: .95, power: .8 },
  ibex: { d: [.16, .96, .10], axis: [-1, .10, 0], turn: 2.3, len: .80, r: [.034, .025], rings: [15, .13], power: .75 },
  curved: { d: [.30, .92, .05], axis: [-1, .2, .1], turn: 1.5, len: .42, r: [.030, .027], rings: [9, .06], power: .8 },
  spiral: { d: [.42, .62, -.55], axis: [-.93, .12, -.34], turn: 5.6, len: .95, r: [.046, .036], drift: .17, rings: [26, .055], power: .7 },
  spiral_long: { d: [.32, .86, -.40], helix: [.055, 2.4], len: .95, r: [.030, .024], rings: [0, 0], ridge: 1, power: .7 },
  straight_long: { d: [.13, .82, -.56], axis: [-1, 0, 0], turn: .12, len: .92, r: [.020, .019], rings: [20, .10], fade: .55, power: .65 },
  lyre: { d: [.30, .72, -.62], axis: [.55, .1, .6], turn: 1.1, back: 1, len: .60, r: [.020, .018], rings: [16, .13], fade: .8, power: .7 },
  ringed: { d: [.13, .92, -.36], axis: [-1, 0, 0], turn: .35, back: 1, len: .36, r: [.016, .015], rings: [14, .13], fade: .85, power: .7 },
  short: { d: [.92, .30, 0], axis: [0, 0, 1], turn: 1.35, len: .27, r: [.040, .036], rings: [6, .03], power: .85 },
  cow: { d: [.95, .20, .08], axis: [-.35, .1, .9], turn: 1.15, len: .27, r: [.038, .034], rings: [7, .03], power: .8 },
  wide: { d: [.98, .04, .06], axis: [-.25, .1, .95], turn: 1.25, len: .66, r: [.040, .036], rings: [7, .02], power: .75 },          // from the sides of the head straight outward, then up: a highland cow
  prong: { d: [.18, .97, .02], axis: [-1, 0, .1], turn: .55, len: .34, r: [.028, .013], rings: [0, 0], power: .55, fork: 1 },
  nubs: { d: [.18, .94, -.24], axis: [-1, 0, 0], turn: .1, len: .15, r: [.020, .020], rings: [0, 0], power: .3 },
  pincers: { d: [.55, .25, .80], axis: [0, -1, 0], turn: 1.5, len: .44, r: [.030, .024], rings: [0, 0], power: .7 },
};
const hornPaint = H => (t, a) => mul(mix(H.main, H.tip || H.main, smooth(.45, 1, t)), (.58 + .42 * smooth(0, .16, t)) * (.88 + .14 * Math.sin(a * 25.13 + t * 7))), flare = t => 1 + .42 * Math.exp(-t * 26);
function horn(m, kind, look, put, k) {
  const H = HORNS[kind] || HORNS.curved, [n, depth] = H.rings, N = Math.max(26, n * 4), d = unit(H.d), axis = unit(H.axis || [1, 0, 0]), side = unit(add([1, 0, 0], d, -d[0])), other = cross(d, side), pts = [mul(d, -.05)]; let at = [0, 0, 0];
  for (let i = 0; i <= N; i++) { const t = i / N; if (H.helix) { const a = t * H.helix[1] * Math.PI * 2, r = H.helix[0] * Math.min(1, t * 5) * (1 - .45 * t); pts.push(add(add(mul(d, H.len * t), side, (Math.cos(a) - 1) * -r + t * .16), other, Math.sin(a) * r)); continue; } pts.push(at); const f = H.back ? Math.sin(t * Math.PI * 1.25) * .8 : t ** (H.turn > 3 ? .82 : 1.1); at = add(at, turn(d, axis, H.turn * f), H.len / N * (H.turn > 3 ? 1.35 - .9 * t : 1)); if (H.drift) at = add(at, [H.drift / N, 0, 0]); }
  const fade = H.fade || .92, paint = hornPaint(look), ring = t => n && t < fade ? Math.sin((t * n * (1 + .5 * t) % 1) * Math.PI) : 0;
  m.sweep(pts.map(put), t => { const r = ((1 - t) ** H.power + .02) * flare(t) * k; return [H.r[0] * r, H.r[1] * r]; }, (t, a) => mul(paint(t, a), n && t < fade ? .82 + .30 * ring(t) : 1), { relief: (t, a) => 1 + (n && t < fade ? depth * (Math.max(0, ring(t)) ** 1.4 - .4) * (1 - t / fade * .7) : 0) + (H.ridge ? .22 * Math.max(0, Math.cos(a)) ** 6 : 0) });
  if (H.fork) m.sweep([-.1, .3, .6, 1].map(t => put(add(pts[Math.round(N * .42)], [.01, .045 * t, .085 * t]))), t => [(.014 * (1 - t) + .002) * k, (.009 * (1 - t) + .002) * k], paint, { sides: 7 });
}
// a grown antler: one beam that sweeps back, out and up again, with tines that leave it in turn
function antler(m, look, put, k) {
  const beam = curve([[-.01, -.05, .01], [.02, .05, -.02], [.12, .20, -.12], [.26, .40, -.17], [.33, .62, -.10], [.30, .82, .01]]), paint = hornPaint(look);
  m.sweep(Array.from({ length: 23 }, (_, i) => put(beam(i / 22))), t => { const r = (.034 * (1 - .60 * t) * (1 - smooth(.86, 1, t) * .82) + .001) * (1 + .5 * Math.exp(-((t - .10) ** 2) * 900)) * k; return [r, r]; }, (t, a) => paint(t * .8, a), { sides: 9, relief: (t, a) => 1 + .05 * Math.sin(a * 5 + t * 9) });
  for (const [at, d, bend, len, r] of [[.17, [.25, .35, .9], [0, .55, -.05], .19, .015], [.34, [.45, .25, .8], [-.1, .60, 0], .13, .012], [.55, [.35, .2, .9], [-.1, .75, -.1], .20, .015], [.80, [-.2, .55, .7], [-.15, .4, .05], .17, .013], [.88, [.55, .75, -.2], [-.2, .35, .1], .16, .012]]) { const o = beam(at), q = unit(d), R = t => (r * 1.35 * Math.max(0, 1 - t) ** .7 + .0015) * flare(t) * k; m.sweep([-.05, .12, .3, .5, .7, .86, 1].map(t => put(add(add(o, q, len * t), bend, len * t * t))), t => [R(t), R(t)], (t, a) => paint(.25 + .75 * t, a), { sides: 7 }); }
}
// The antler of a moose or a fallow deer: a short stem out to the side that opens into a broad flat shovel, its rim set with short points.
function shovel(m, look, put, k) {
  const stem = curve([[-.01, -.05, .01], [.07, .02, -.03], [.16, .06, -.06], [.24, .10, -.07]]), blade = curve([[.17, .07, -.06], [.32, .13, -.08], [.47, .24, -.09], [.58, .40, -.07], [.63, .54, -.05]]), paint = hornPaint(look);
  const width = table([[0, .030], [.18, .085], [.45, .155], [.72, .165], [.90, .120], [1, .035]]);
  m.sweep(Array.from({ length: 11 }, (_, i) => put(stem(i / 10))), t => { const r = .034 * (1 - .15 * t) * (1 + .5 * Math.exp(-t * 14)) * k; return [r, r]; }, (t, a) => paint(t * .4, a), { sides: 9 });
  m.sweep(Array.from({ length: 19 }, (_, i) => put(blade(i / 18))), t => { const [w] = width(t); return [.016 * (1 - .5 * t) * k, w * k]; }, (t, a) => paint(.25 + .4 * t, a), { sides: 18, relief: (t, a) => 1 + .06 * Math.sin(a * 6 + t * 11) });
  // Points stand on the upper and outer rim, each leaving the blade the way the blade widens there.
  const rim = (t, side) => { const p = blade(t), d = unit(sub(blade(Math.min(1, t + .03)), blade(Math.max(0, t - .03)))), n = unit([-d[1] * side, d[0] * side, 0]); return [add(p, n, width(t)[0] * .82), n, d]; };
  for (const [t, side, len, lean] of [[.30, 1, .13, .35], [.52, 1, .15, .45], [.74, 1, .15, .6], [.95, 1, .14, .9], [.90, -1, .13, .8], [.62, -1, .09, .9]]) { const [o, n, d] = rim(t, side), q = unit(add(n, d, lean)); m.sweep([0, .25, .5, .75, 1].map(u => put(add(add(o, q, len * u), [0, .05, .02], len * u * u))), u => { const r = (.024 * (1 - u) ** .8 + .002) * k; return [r * .7, r]; }, (u, a) => paint(.55 + .45 * u, a), { sides: 7 }); }
  m.sweep([0, .3, .6, 1].map(u => put(add(stem(.55), [.02, .10, .17], u))), u => { const r = (.024 * (1 - u) ** .7 + .002) * k; return [r, r]; }, (u, a) => paint(.4 + .5 * u, a), { sides: 7 });
}
// A rhinoceros carries its horns on the nose: a great one bent back over a smaller one, both on the middle line.
function noseHorns(body, F, H) {
  const U = body.unit, h = F.B.head, m = new Mesh(), paint = hornPaint(H), L = h ? Math.hypot(...sub(h.tail, h.head)) : .2 * U, k = (H.scale || 1) * L / .24; if (!h) return null; const D = unit([0, h.tail[1] - h.head[1], h.tail[2] - h.head[2]]), N = [0, D[2], -D[1]];
  // no wider than the snout it stands on, and rooted inside it: a crocodile's is a third of a rhinoceros's
  const nose = p => { let wide = 0; const on = []; for (let i = 0; i < body.pos.length; i += 3) { const q = sub([body.pos[i], body.pos[i + 1], body.pos[i + 2]], p), n = q[1] * N[1] + q[2] * N[2]; if (Math.abs(q[1] * D[1] + q[2] * D[2]) > .05 * L || Math.abs(n) > .4 * U) continue; wide = Math.max(wide, Math.abs(q[0])); on.push([Math.abs(q[0]), n]); } return [wide, Math.max(...on.filter(q => q[0] < .35 * wide).map(q => q[1]), -1e9)]; };
  for (const [t, whole] of [[.86, 1], [.58, .52]]) { const p = mix(h.head, h.tail, t), [wide, top] = nose([0, p[1], p[2]]), size = whole * clamp(wide * .9 / (.034 * k * whole) || 1, .3, 1), o = add(top > -1e8 ? add([0, p[1], p[2]], N, top) : surface(body, [0, p[1], p[2]], N, .012 * U), N, -.012 * k * size), put = q => add(add(o, N, q[1] * .75 * k * size), D, q[2] * k * size); m.sweep([[0, -.02, 0], [0, .03, .010], [0, .09, .022], [0, .15, .024], [0, .21, .014], [0, .26, -.008], [0, .295, -.030]].map(put), q => { const r = (.032 * (1 - q) ** .85 + .0012) * (1 + .22 * Math.exp(-q * 14)) * k * size; return [r * .86, r]; }, (q, w) => paint(q, w), { sides: 14, relief: (q, w) => 1 + .05 * Math.sin(w * 9 + q * 5) * (1 - q) }); }
  return m.done('horns', h.i, H.gloss ?? .25);
}
function horns(body, F, H) {
  if (H.kind === 'rhino') { const m = noseHorns(body, F, H); if (m) return m; }
  // Horns are drawn for the skull of a goat or a deer; a smaller skull, such as a person's, carries smaller ones.
  const U = body.unit, h = F.B.head, k = (H.scale || 1) * U / 1.6 * Math.min(1, (body.sockets?.skull || U) / (.072 * U)) ** .8, m = new Mesh(); let s = body.sockets?.horn, skull = 0; if (!s) { s = h ? add(mix(h.head, h.tail, .35), [.03 * U, 0, 0]) : [.03 * U, body.height, 0]; skull = 1; }
  const one = H.count === 1; if (one) { s = [0, s[1], s[2]]; if (H.kind === 'curved') H = { ...H, kind: 'single' }; }          // a single horn stands in the middle of the forehead
  const at = surface(body, s, unit(one ? [0, 1, .2] : [.25, 1, 0]), .012 * U), o = add(skull || Math.hypot(...sub(at, s)) < .06 * U ? at : s, [0, -.010 * U, 0]), put = p => add(o, one ? [p[0] * .15, p[1], p[2]] : p, k);
  if (H.kind === 'antlers') antler(m, H, put, k); else if (H.kind === 'palmate') shovel(m, H, put, k); else if (H.kind === 'crown') for (let [x, z, l] of [[0, 0, 1], [.03, -.05, .9], [.045, -.11, .75], [.05, -.17, .6]]) {
    // Every spike has its own root: on a sloping skull it starts lower, on a high one it is not swallowed, and on a short one the ring is closer.
    const up = unit([.25, 1, 0]), over = () => { const foot = put([x, 0, z]); return dot(sub(surface(body, foot, up, .012 * U), foot), up); }; let h = over(); for (let i = 0; i < 6 && h < -.05 * U; i++) { x *= .9; z *= .72; h = over(); } h = clamp(h, -.08 * U, .05 * U); const tall = .16 * l * k, lift = Math.max(0, h - .2 * tall), root = Math.min(-.25, h / tall - .15);
    m.sweep([root, 0, .25, .5, .75, 1].map(t => add(put([x + .03 * t, .16 * l * t, z - .07 * t * t * l]), up, lift)), t => [(.017 * (1 - t) + .001) * k, (.017 * (1 - t) + .001) * k], hornPaint(H), { sides: 8 }); } else horn(m, H.kind, H, put, k);
  return (one ? m : m.mirror()).done('horns', h?.i ?? 0, H.gloss ?? .3);
}

// --- feelers -------------------------------------------------------------------------------------------------------
// Two of them, from the brow. bend: points from the root to the tip, out to the side, up and forward; thick: girth along it.
const FEELERS = {
  elbowed: { bend: [[0, 0, 0], [.07, .075, .03], [.135, .115, .06], [.165, .095, .12], [.180, .045, .22], [.185, -.02, .31]], thick: [[0, .010], [.40, .008], [.46, .0105], [1, .008]], rings: 13 },
  thread: { bend: [[0, 0, 0], [.03, .10, .10], [.08, .24, .19], [.16, .40, .24], [.27, .54, .22], [.40, .64, .13]], thick: [[0, .011], [.10, .0085], [1, .0022]], rings: 34 },
  clubbed: { bend: [[0, 0, 0], [.045, .09, .08], [.10, .19, .16], [.165, .285, .22]], thick: [[0, .0085], [.10, .0055], [.74, .0055], [.90, .019], [1, .012]], rings: 16 },
  feathered: { bend: [[0, 0, 0], [.06, .10, .06], [.14, .19, .09], [.23, .25, .08]], thick: [[0, .010], [1, .004]], rings: 18, comb: .085 },
  whip: { bend: [[0, 0, 0], [.04, .02, .06], [.13, .07, .22], [.29, .12, .44], [.50, .12, .62], [.72, .07, .74]], thick: [[0, .0105], [.06, .0080], [1, .0018]], rings: 46 },
  short: { bend: [[0, 0, 0], [.010, .012, .035], [.024, .022, .075], [.045, .034, .110]], thick: [[0, .011], [.34, .013], [.44, .0032], [1, .0012]], rings: 5 } };
function feelers(body, F, W) {
  const U = body.unit, h = F.B.head, look = FEELERS[W.kind] || FEELERS.thread, k = clamp(W.scale || 1, .4, 2.5) * U / .75, m = new Mesh(); if (!h) return null; const s = body.sockets?.horn || add(mix(h.head, h.tail, .4), [.03 * U, .05 * U, 0]), far = body.sockets?.nose, reach = Math.hypot(...sub(h.tail, h.head)), o = add(s, unit(sub([0, h.head[1], h.head[2] + reach * .3], s)), .012 * U), line = curve(look.bend), main = W.main, pale = mix(main, [.75, .62, .45], .14), g = table(look.thick), N = W.kind === 'short' ? 12 : 26; void far;
  const at = t => add(o, line(t), k); m.sweep(Array.from({ length: N }, (_, i) => at(i / (N - 1))), t => { const r = g(t)[0] * k * (1 + .14 * Math.sin(t * look.rings * 6.283)); return [r, r]; }, t => Math.sin(t * look.rings * 6.283) > .55 ? pale : main, { sides: 7 });
  if (look.comb) for (let i = 2; i < 24; i++) for (const side of [1, -1]) { const t = i / 24, p = at(t), T = unit(sub(at(t + .02), p)), out = unit(cross(T, [0, 0, 1])), l = look.comb * k * Math.sin(Math.PI * clamp(t * .92 + .08)) ** .8; m.sweep([0, .5, 1].map(q => add(add(p, out, side * l * q), T, l * .55 * q)), q => [(.0042 - .003 * q) * k, (.0042 - .003 * q) * k], () => pale, { sides: 4 }); }
  return m.mirror().done('feelers', h.i, W.gloss ?? .35);
}

// --- outer gills ----------------------------------------------------------------------------------------------------
// Three soft stalks on each side behind the head, each with two rows of fine threads.
function gills(body, F, W) {
  const U = body.unit, h = F.B.head, m = new Mesh(); if (!h) return null; const k = clamp(W.scale || 1, .4, 2.5) * U, D = unit(sub(h.tail, h.head)), up = unit(cross(D, [1, 0, 0])), main = W.main, pale = mix(main, [.9, .5, .48], .35);
  for (const [i, [rise, back, len]] of [[.62, -.34, .30], [.22, -.42, .30], [-.10, -.40, .25]].entries()) {
    const d = unit(add(add([.80, 0, 0], up, rise), D, back)), at = add(add(h.head, D, (.030 - .020 * i) * U), up, (.030 - .034 * i) * U), o = add(surface(body, at, unit([1, .1, 0]), .016 * U), [1, 0, 0], -.012 * U), line = curve([o, add(o, d, .10 * k), add(add(o, d, .20 * k), up, .012 * k), add(add(o, d, len * k), up, .050 * k)]), L = len * k;
    m.sweep(Array.from({ length: 15 }, (_, q) => line(q / 14)), t => { const r = (.0165 * (1 - t) ** .7 + .003) * k; return [r, r]; }, t => mix(main, pale, .3 * t), { sides: 8 });
    for (let q = 2; q < 26; q++) for (const s of [1, -1]) { const t = q / 26, p = line(t), T = unit(sub(line(t + .02), p)), side = unit(add(mul(up, s), cross(T, up), .25)), l = .24 * L * Math.sin(Math.PI * clamp(t * .86 + .10)) ** .7; m.sweep([0, .35, .7, 1].map(v => add(add(add(p, side, s * 0 + l * v), T, l * .40 * v), up, -l * .16 * v * v)), v => { const r = (.0046 * (1 - v) + .0010) * k; return [r, r]; }, v => mix(pale, main, v * .5), { sides: 4 }); }
  }
  return m.mirror().done('gills', h.i, .3);
}

// --- a fan of feathers with eyes, and a crest ---------------------------------------------------------------------------
// Long stems that rise from the root of the tail and spread into a half circle behind the body, in rows, each with an eye near its tip.
function fan(body, F, W) {
  const U = body.unit, m = new Mesh(), k = clamp(W.scale || 1, .4, 2) * Math.max(.80 * U, .62 * bodyLength(F)), up = F.upright > .5, o = up ? add(F.pelvis.head, [0, .04, -.10], U) : add(add(F.pelvis.head, F.back, .05 * U), F.spine, -.07 * U), Y = [0, .985, -.17], Z = [0, .17, .985], main = W.main, blue = W.tip || main, bronze = mix(main, [.42, .22, .06], .62), teal = mix(blue, [.02, .42, .44], .62), ink = mul(blue, .25), pale = mix(main, [.55, .62, .20], .45);
  const place = (a, r, lift) => add(add(add(o, [Math.sin(a), 0, 0], r * k), Y, Math.cos(a) * r * k), Z, (lift - .22 * r * r) * k);
  for (const [row, count, reach, size] of [[0, 23, 1.34, .108], [1, 20, 1.12, .102], [2, 17, .90, .094], [3, 14, .68, .084], [4, 10, .48, .072]]) for (let i = 0; i < count; i++) {
    const a = ((i + .5) / count * 2 - 1) * (1.62 - .05 * row), R = reach * (1 + .02 * Math.sin(i * 7.1 + row)), lift = .016 * row + .004 * (i % 2);
    m.sweep([.04, .35, .7, 1].map(t => place(a, R * t, lift)), t => { const r = (.0062 - .0036 * t) * k; return [r, r]; }, () => pale, { sides: 4 });
    // the loose barbs along the stem: one narrow blade; then the eye: rings of colour in a drop
    const blade = (c0, len, wide, z, ring) => { const n = 14, rows = ring.length, s = m.count; for (let q = 0; q < rows; q++) for (let j = 0; j < n; j++) { const w = j / n * TAU2, e = ring[q][0], x = Math.sin(w) * wide * e, y = Math.cos(w) * len * e * (Math.cos(w) < 0 ? 1.25 : 1), r = c0 + y; m.vert(place(a + x / Math.max(.2, r), r, lift + z - .010 * e * e), ring[q][1]); } for (let q = 1; q < rows; q++) for (let j = 0; j < n; j++) { const A = s + (q - 1) * n + j, B = s + (q - 1) * n + (j + 1) % n, C = s + q * n + j, D = s + q * n + (j + 1) % n; m.i.push(A, C, B, B, C, D); } };
    blade(R * .66, R * .30, .030, .001, [[.02, pale], [.5, main], [1, mul(main, .6)]]);
    blade(R - size * .25, size, size * .80, .006, [[.02, ink], [.26, ink], [.30, mul(blue, 1.1)], [.44, teal], [.48, teal], [.52, bronze], [.74, bronze], [.80, pale], [1, main]]);
  }
  return m.done('fan', F.pelvis.i, .45, true);
}
// The tail of any other bird: a dozen long feathers side by side, each lying a little over the next.
function plume(body, F, W) {
  const U = body.unit, m = new Mesh(), k = clamp(W.scale || 1, .4, 2.6) ** .8 * U, B = body.bones, tip = B.filter(b => /^tail/.test(b.name)).at(-1), o = tip ? mix(tip.head, tip.tail, .2) : add(F.pelvis.head, F.back, .05 * U), D = unit(tip ? sub(tip.tail, tip.head) : [0, -.2, -1]), Y = unit([0, D[1] * .30 - .04, Math.min(-.6, D[2])]), Z = unit(cross([1, 0, 0], Y)), n = 11, main = W.main, dark = W.tip || mul(main, .5);
  for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, a = u * .42, L = (.40 - .05 * u * u) * k, wide = .036 * k, d = [Math.sin(a), Math.cos(a)], s = [Math.cos(a), -Math.sin(a)], at = (t, w, h) => { const l = L * (t - .22), x = d[0] * l + s[0] * w, y = d[1] * l + s[1] * w; return add(add(add(o, [x, 0, 0]), Y, y), Z, (.0045 * (Math.abs(i - 5) % 2 ? 1 : -1) + .012 * (1 - Math.abs(u))) * U - .10 * L * t * t + h); };
    sheet(m, (t, v, h) => at(t, (v * 2 - 1) * wide * Math.min(1, .35 + 1.4 * t) * Math.sqrt(Math.max(.0004, 1 - clamp((t - .80) / .20) ** 2)), h - .004 * U * Math.abs(v * 2 - 1)), 14, 7, .0012 * U, (t, v, r, j) => mul(mix(main, dark, clamp((t - .70) / .14) * .9), j === 3 ? .62 : .86 + .14 * Math.sin((t * 40 + Math.abs(j - 3) * 2.2)))); }
  return m.done('fan', tip?.i ?? F.pelvis.i, .15, true);
}
const TAU2 = Math.PI * 2;
function crest(body, F, W) {
  if (W.shape === 'tufts') return tufts(body, F, W);
  const U = body.unit, h = F.B.head, m = new Mesh(); if (!h) return null; const k = clamp(W.scale || 1, .4, 2.5) * U / .75, s0 = body.sockets?.horn || add(h.head, [0, .06 * U, 0]), s = [0, s0[1], s0[2]], D = unit(sub(h.tail, h.head));
  for (let i = 0; i < 11; i++) { const a = (i / 10 * 2 - 1) * .62, up = unit([Math.sin(a) * .55, Math.cos(a), 0]), d = unit(add(up, D, -.35 - .25 * Math.abs(a) + .5 * ((i % 3) - 1) * .16)), L = (.098 - .018 * Math.abs(a)) * k; m.sweep([0, .3, .6, .74, .84, .93, 1].map(t => add(add(s, d, L * t - .012 * k), D, -.012 * k * t * t)), t => { const r = (t < .7 ? .0016 : .0016 + .0085 * Math.sin(clamp((t - .7) / .3) * Math.PI) ** .7) * k; return [r, r * .5]; }, t => t < .7 ? mul(W.main, .5) : W.main, { sides: 7, up: [1, 0, 0] }); }
  return m.done('crest', h.i, .4);
}

// The two ears of a horned owl are no ears: a tuft of long feathers stands over each eye, leaning out.
function tufts(body, F, W) {
  const e = body.eyes?.find(q => q.at[0] > 0), h = F.B.head, m = new Mesh(); if (!e || !h) return null; const k = clamp(W.scale || 1, .4, 2.5) * body.unit, dark = mul(W.main, .32);
  for (let i = 0; i < 7; i++) { const u = i / 6, o = surface(body, [e.at[0] * (.82 + .55 * u), e.at[1] + e.r, e.at[2] - e.r * (.9 + .7 * u)], [0, 1, 0], .02 * k), d = unit([.16 + .34 * u, 1, -.10 - .16 * (i % 2)]), L = (.105 + .085 * Math.sin(Math.PI * (.25 + .5 * u))) * k; m.sweep([-.12, .2, .5, .8, 1].map(t => add(add(o, d, L * t), [.4, 0, -.5], .16 * L * t * t)), t => { const r = .017 * k * Math.sin(Math.PI * clamp(.14 + .80 * t)) ** .7; return [r, r * .35]; }, (t, w) => mix(dark, W.main, .55 * (.5 + .5 * Math.cos(w * 6.283))), { sides: 7, up: [0, 0, 1] }); }
  return m.mirror().done('crest', h.i, .15);
}

// --- a light inside -----------------------------------------------------------------------------------------------------
// A drop that glows, hanging on a thread from the inside of the body.
function lamp(body, F, W) {
  const U = body.unit, m = new Mesh(), k = clamp(W.scale || 1, .4, 2) * U, rise = sub(F.chest.head, F.pelvis.head), up = rise[1] > Math.abs(rise[2]), top = up ? F.chest.head : mix(F.chest.head, F.pelvis.head, .3), o = add(top, [0, 1, 0], .10 * U), L = .27 * k, line = [0, .3, .5, .56, .62, .70, .78, .86, .93, .98, 1].map(t => add(o, [0, -1, 0], L * t)), g = table([[0, .012], [.50, .010], [.62, .062], [.80, .098], [.93, .066], [1, .004]]);
  m.sweep(line, t => { const r = g(t)[0] * k; return [r, r]; }, () => W.main, { sides: 16, up: [1, 0, 0] }); return { ...m.done('lamp', F.chest.i, 0), mat: KIND.energy };
}

// --- sting ---------------------------------------------------------------------------------------------------------
// Five growing segments and a bulb with a hollow barb, arched over the back like a real metasoma.
function sting(body, F, W) {
  const U = body.unit, k = (W.scale || 1) * U * 1.35, root = F.B.tail1?.head || surface(body, F.pelvis.head, [0, .5, -.866], .03 * U), o = add(root, [0, -.01 * U, .03 * U]), m = new Mesh(), put = p => add(o, p, k), tip = W.tip || mul(W.main, .3), wide = [.046, .044, .041, .038, .035]; let at = [0, 0, 0], a = -.55;
  const walk = (n, L, bend) => { const pts = []; for (let j = 0; j <= n; j++) { pts.push(put(at)); const q = a + bend * j / n + .9; if (j < n) at = add(at, [0, Math.sin(q) * L / n, -Math.cos(q) * L / n]); } a += bend; return pts; }, paint = (t, w) => mul(mix(W.main, tip, .25 * t), (.62 + .38 * Math.sin(Math.PI * clamp(.08 + t * .9))) * (.85 + .15 * Math.cos(w * 12.57)));
  [.10, .12, .13, .15, .19].forEach((L, n) => m.sweep(walk(8, L, .52), t => { const v = wide[n] * k * (.66 + .42 * Math.sin(Math.PI * (.10 + .80 * t)) ** .7) * (t < .06 ? .8 : t > .95 ? .86 : 1); return [v * .92, v]; }, paint, { sides: 14, up: [1, 0, 0], relief: (_, q) => 1 + .07 * Math.abs(Math.cos(q * 2)) ** 10 }));
  m.sweep(walk(10, .126, .63), t => { const v = Math.sin(Math.PI * (.12 + .80 * t)) ** .8 * k; return [.041 * v, .039 * v]; }, paint, { sides: 14, up: [1, 0, 0] }); m.sweep(walk(10, .125, 1.5), t => { const v = (.0145 * Math.max(0, 1 - t) ** .8 + .0006) * k; return [v, v]; }, t => mix(mul(W.main, .8), tip, smooth(.2, .8, t)), { sides: 8, up: [1, 0, 0] });
  return m.done('tail', F.pelvis.i, .7);
}

// How far each corner of the skin has to stay clear of what grows on it, 0 to 1: under and beside whatever is worn, and in the middle of a face.
// near: how far away the closest thing worn is. Moss, flowers and crystals leave that ground open (bake.js), fur lies short there.
function open(body, ph, things) {
  const U = body.unit, P = body.pos, n = body.count, R = .075 * U, held = new Set((ph?.worn || []).filter(w => w.at === 'hand' || w.at === 'back').map(w => w.shape)), cells = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, near = new Float32Array(n).fill(R), clear = new Float32Array(n), face = new Float32Array(n);
  // Cells half as wide as the reach, the nearest looked into first: once something is as close as a cell is far, no cell after it can be closer.
  const C = R / 2, around = []; for (let a = -2; a < 3; a++) for (let b = -2; b < 3; b++) for (let c = -2; c < 3; c++) around.push([a, b, c, C * C * ([a, b, c].reduce((s, v) => s + Math.max(0, Math.abs(v) - 1) ** 2, 0))]); around.sort((p, q) => p[3] - q[3] || Math.hypot(p[0], p[1], p[2]) - Math.hypot(q[0], q[1], q[2]));
  for (const e of things) { if ([...held].some(s => e.name.startsWith(`worn_${s}`))) continue; for (let i = 0; i < e.pos.length; i += 3) { const k = key(Math.floor(e.pos[i] / C), Math.floor(e.pos[i + 1] / C), Math.floor(e.pos[i + 2] / C)); (cells.get(k) || cells.set(k, []).get(k)).push(e.pos[i], e.pos[i + 1], e.pos[i + 2]); } }
  if (cells.size) for (let i = 0; i < n; i++) { const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], x = Math.floor(px / C), y = Math.floor(py / C), z = Math.floor(pz / C); let q = R * R; for (const [a, b, c, least] of around) { if (least >= q) break; const l = cells.get(key(x + a, y + b, z + c)); if (l) for (let j = 0; j < l.length; j += 3) q = Math.min(q, (l[j] - px) ** 2 + (l[j + 1] - py) ** 2 + (l[j + 2] - pz) ** 2); } near[i] = Math.sqrt(q); clear[i] = 1 - smooth(.035 * U, R, near[i]); }
  if (body.under) for (let i = 0; i < n; i++) if (body.under[i] > .004) clear[i] = 1;
  // The face: what lies before a line through the back of the eyes, from the brow to the chin.
  const head = body.bones.findIndex(b => b.name === 'head'), eyes = (body.eyes || []).filter(e => e.bone === head); if (head >= 0 && eyes.length) {
    const c = [0, 1, 2].map(k => eyes.reduce((s, e) => s + e.at[k], 0) / eyes.length), wide = Math.max(...eyes.map(e => Math.abs(e.at[0] - c[0]) + e.r), .03 * U);
    for (let i = 0; i < n; i++) { let w = 0; for (let k = 0; k < 4; k++) if (body.joints[i * 4 + k] === head) w += body.weights[i * 4 + k]; if (w < .5) continue; face[i] = smooth(-.55 * wide, -.05 * wide, P[i * 3 + 2] - c[2]) * (1 - smooth(.55 * wide, 1.1 * wide, P[i * 3 + 1] - c[1])); }
  }
  return { clear, face, near, worn: cells.size > 0 };
}

// Whiskers: stiff tapering hairs in three rows on the upper lip, and a few over each eye. Rooted in the skin itself, so they follow any head.
// With several heads each has its own, on both sides of its own nose; a single head is drawn on one side and mirrored.
function whiskers(body, W, tubes = 5, name = 'head', X = null) {
  const hi = body.bones.findIndex(b => b.name === name), mine = i => { let w = 0; for (let k = 0; k < 4; k++) if (body.joints[i * 4 + k] === hi) w += body.weights[i * 4 + k]; return w > .4; }, R = body.regions, { pos: P, normal: N, unit: U } = body; if (hi < 0 || !R) return null; const h = body.bones[hi], f = unit(sub(h.tail, h.head)), up = Math.abs(f[1]) > .98 ? [0, 0, -Math.sign(f[1])] : unit(add([0, 1, 0], f, -f[1])), at = (i, A = P) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], pick = (r, much) => { const L = []; for (let i = 0; i < P.length / 3; i++) if (R[i * 24 + r] > much && (X ? mine(i) && dot(sub(at(i), h.head), X) > .004 * U && dot(at(i, N), X) > .25 : P[i * 3] > .004 * U && N[i * 3] > .25) && Math.abs(body.claw[i]) < .1) L.push([i, dot(sub(at(i), h.head), f), dot(sub(at(i), h.head), up)]); return L; };
  const span = (L, k) => { const v = L.map(q => q[k]).sort((a, b) => a - b); return t => v[Math.floor(t * (v.length - 1))]; }, m = new Mesh(), lip = pick(6, .5), brow = pick(8, .45); if (lip.length < 12) return null;
  const wide = lip.reduce((w, q) => Math.max(w, X ? dot(sub(at(q[0]), h.head), X) : P[q[0] * 3]), 0), long = 3.3 * wide * Math.min(1.5, Math.max(.6, W.length || 1)), fz = span(lip, 1), fy = span(lip, 2), hair = (L, z, y, dir, l, thick) => { let best = Infinity, r = L[0][0]; for (const q of L) { const d = Math.hypot(q[1] - z, q[2] - y); if (d < best) { best = d; r = q[0]; } } const o = at(r), n = [N[r * 3], N[r * 3 + 1], N[r * 3 + 2]], d = unit(add(dir, n, .35)), side = add(o, n, -.004 * U), pts = Array.from({ length: tubes }, (_, k) => { const t = k / (tubes - 1); return add(add(add(side, d, l * t), up, -.16 * l * t * t), f, -.14 * l * t * t); }); m.sweep(pts, t => { const q = thick * U * (1 - .82 * t); return [q, q]; }, t => mul(W.main, 1 - .25 * (1 - t)), { sides: 4 }); };
  for (let row = 0; row < 3; row++) for (let c = 0; c < 4; c++) { const j = Math.sin(row * 12.9 + c * 78.2) * .5; hair(lip, fz(.72 - .20 * c + .05 * j), fy(.62 - .22 * row + .06 * j), unit((X || [1, 0, 0]).map((x, k) => x + f[k] * (.34 - .34 * c + .1 * j) + up[k] * (.34 - .26 * row + .12 * j))), long * (.62 + .13 * c + .10 * j), .0011); }
  if (brow.length > 4) { const bz = span(brow, 1), by = span(brow, 2); for (let c = 0; c < 2; c++) hair(brow, bz(.5), by(.3 + .3 * c), unit((X || [1, 0, 0]).map((x, k) => x * (.55 + .25 * c) + f[k] * .35 + up[k] * (.95 - .2 * c))), long * (.40 - .08 * c), .0008); }
  return (X ? m : m.mirror()).done('whiskers', hi, .35);
}
// The colours of a part as its animal wears them, or shades of the one colour it was painted in later.
const dyed = W => W.colors && W.main.every((v, i) => Math.abs(v - W.colors[0][i]) < 1e-4) ? W : { ...W, colors: [1, .82, .6, .38].map(k => mul(W.main, k)), skin: W.main };
export function extras(body, ph) {
  const P = ph?.parts || {}, F = frame(body), out = []; if (P.whiskers) { const heads = body.bones.filter(b => /^head\d?$/.test(b.name)); for (const b of heads) for (const side of heads.length > 1 ? [1, -1] : [0]) { const f = sub(b.tail, b.head), l = Math.hypot(f[0], f[2]) || 1, w = whiskers(body, P.whiskers, 5, b.name, side ? [f[2] / l * side, 0, -f[0] / l * side] : null); if (w) out.push(w); } } if (P.wings) out.push(P.wings.shape === 'resting' && (P.wings.pairs ?? 1) === 1 ? folded(body, F, dyed(P.wings), () => new Mesh()) : wings(body, F, P.wings, ph.plan)); if (P.horns) out.push(horns(body, F, P.horns)); if (P.tail?.kind === 'scorpion') out.push(sting(body, F, P.tail));
  if (P.feelers) out.push(feelers(body, F, P.feelers)); if (P.gills) out.push(gills(body, F, P.gills)); if (P.lamp) out.push(lamp(body, F, P.lamp)); if (P.tail?.kind === 'eyes') out.push(fan(body, F, P.tail)); if (P.tail?.kind === 'feathers') out.push(plume(body, F, P.tail)); if (P.tail?.kind === 'plumes') out.push(plumes(body, F, dyed(P.tail), () => new Mesh())); if (P.crest) out.push(crest(body, F, P.crest)); const dress = garments(body, ph || {}, () => new Mesh()); out.push(...dress.list); body.under = dress.under;          // where cloth lies, no hair grows under it
  if (ph?.hair || ph?.beard) out.push(...tresses(body, ph, out.filter(Boolean), () => new Mesh()));
  if (ph?.worn?.some(w => w.id === 'judge_wig')) for (let i = out.length - 1; i >= 0; i--) if (out[i]?.name === 'hair') out.splice(i, 1);          // a wig is all the hair that shows
  if (ph?.look || ph?.mouth) out.push(...look(body, ph, () => new Mesh()));
  if (ph?.worn?.length) out.push(...wearables(body, ph.worn, out, () => new Mesh(), !!ph.fine));        // hats, glasses and things held: over everything else, so that they go outside it
  body.bare = open(body, ph, out.filter(e => e?.own && /^(worn|clothes)_/.test(e.name)));
  return out.filter(Boolean);
}
