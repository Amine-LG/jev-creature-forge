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

class Mesh {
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
function wings(body, F, W, plan) {
  const U = body.unit, m = new Mesh(), pairs = clamp(W.pairs || 1, 1, 3), up = F.upright > .5, broad = W.kind === 'insect' && W.shape === 'broad', need = up ? 0 : .8 * bodyLength(F) / (REACH[W.kind] || .6), k0 = clamp(W.scale || 1, .35, 2.2) * Math.max(U * .74 * (broad ? 1.1 : 1), need), H0 = plan?.heads?.[0], ears = H0 && H0.ears !== 0 && (H0.part === 'head_elephant' || H0.ears?.kind === 'elephant'), behind = ears && !up ? .42 * Math.hypot(...sub(F.chest.head, F.pelvis.head)) : 0, from = up ? unit([.62, .06, -.78]) : F.back;      // a four-legged back is open above; an upright one at the side of the shoulder blade
  for (let n = 0; n < pairs; n++) { const k = k0 * (1 - .20 * n), at = add([up ? .012 * U : Math.max(F.scapula[0] * .72, .028 * U), F.scapula[1], F.scapula[2]], F.spine, (-.02 - .15 * n) * U - behind), o = add(surface(body, at, from, .022 * U), from, -.080 * Math.min(k, .74 * U)), W0 = wingSpace(F, k, n, up ? 0 : 1), stub = Math.min(1, .5 * U / k), put = (s, c, h) => W0(o, s < 0 ? s * stub : s, c, h);      // the root stays inside the shoulder, however large the wing
    if (broad) broadWing(m, put, W); else if (W.kind === 'insect') insectWing(m, put, W); else if (W.kind === 'bat') batWing(m, put, W); else featherWing(m, put, W, 11 + n * 7, pairs > 1); }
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
  cow: { d: [.95, .20, .08], axis: [-.35, .1, .9], turn: 1.25, len: .42, r: [.034, .031], rings: [7, .03], power: .8 },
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
// A rhinoceros carries its horns on the nose: a great one bent back over a smaller one, both on the middle line.
function noseHorns(body, F, H) {
  const U = body.unit, h = F.B.head, m = new Mesh(), paint = hornPaint(H), L = h ? Math.hypot(...sub(h.tail, h.head)) : .2 * U, k = (H.scale || 1) * L / .24; if (!h) return null; const D = unit([0, h.tail[1] - h.head[1], h.tail[2] - h.head[2]]), N = [0, D[2], -D[1]];
  for (const [t, size] of [[.90, 1], [.60, .52]]) { const p = mix(h.head, h.tail, t), o = add(surface(body, [0, p[1], p[2]], N, .012 * U), N, -.012 * k), put = q => add(add(o, N, q[1] * k * size), D, q[2] * k * size); m.sweep([[0, -.02, 0], [0, .03, .010], [0, .09, .022], [0, .15, .024], [0, .21, .014], [0, .26, -.008], [0, .295, -.030]].map(put), q => { const r = (.050 * (1 - q) ** .85 + .0012) * (1 + .22 * Math.exp(-q * 14)) * k * size; return [r * .86, r]; }, (q, w) => paint(q, w), { sides: 14, relief: (q, w) => 1 + .05 * Math.sin(w * 9 + q * 5) * (1 - q) }); }
  return m.done('horns', h.i, H.gloss ?? .25);
}
function horns(body, F, H) {
  if (H.kind === 'rhino') { const m = noseHorns(body, F, H); if (m) return m; }
  // Horns are drawn for the skull of a goat or a deer; a smaller skull, such as a person's, carries smaller ones.
  const U = body.unit, h = F.B.head, k = (H.scale || 1) * U / 1.6 * Math.min(1, (body.sockets?.skull || U) / (.072 * U)) ** .8, m = new Mesh(); let s = body.sockets?.horn, skull = 0; if (!s) { s = h ? add(mix(h.head, h.tail, .35), [.03 * U, 0, 0]) : [.03 * U, body.height, 0]; skull = 1; }
  const one = H.count === 1; if (one) { s = [0, s[1], s[2]]; if (H.kind === 'curved') H = { ...H, kind: 'single' }; }          // a single horn stands in the middle of the forehead
  const at = surface(body, s, unit(one ? [0, 1, .2] : [.25, 1, 0]), .012 * U), o = add(skull || Math.hypot(...sub(at, s)) < .06 * U ? at : s, [0, -.010 * U, 0]), put = p => add(o, one ? [p[0] * .15, p[1], p[2]] : p, k);
  if (H.kind === 'antlers') antler(m, H, put, k); else if (H.kind === 'crown') for (const [x, z, l] of [[0, 0, 1], [.03, -.05, .9], [.045, -.11, .75], [.05, -.17, .6]]) m.sweep([-.25, 0, .25, .5, .75, 1].map(t => put([x + .03 * t, .16 * l * t, z - .07 * t * t * l])), t => [(.017 * (1 - t) + .001) * k, (.017 * (1 - t) + .001) * k], hornPaint(H), { sides: 8 }); else horn(m, H.kind, H, put, k);
  return (one ? m : m.mirror()).done('horns', h?.i ?? 0, H.gloss ?? .3);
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

export function extras(body, ph) {
  const P = ph?.parts || {}, F = frame(body), out = []; if (P.wings) out.push(wings(body, F, P.wings, ph.plan)); if (P.horns) out.push(horns(body, F, P.horns)); if (P.tail?.kind === 'scorpion') out.push(sting(body, F, P.tail));
  return out;
}
