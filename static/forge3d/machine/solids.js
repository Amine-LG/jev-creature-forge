// Hard things: shells, rings, balls, rods and plates with rounded edges. Every piece is made once from a few numbers, hangs on one bone and never bends.
// Edges sharper than a crease stay sharp; what is round is smooth. Plain arithmetic, so the same numbers always give the same corners.
export const TAU = Math.PI * 2;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// A line of points [a, b, radius?] with its corners rounded off.
export function rounded(points, fine = 1) {
  const out = [], n = points.length; points.forEach((p, i) => {
    const r = p[2] || 0; if (!r || !i || i === n - 1) { out.push([p[0], p[1]]); return; }
    const a = points[i - 1], b = points[i + 1], u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), c = clamp((u[0] * v[0] + u[1] * v[1]) / (lu * lv || 1), -.9999, .9999), half = Math.acos(c) / 2, cut = Math.min(r / Math.tan(half), lu * .49, lv * .49), R = cut * Math.tan(half); if (cut < 1e-6 || half > 1.55) { out.push([p[0], p[1]]); return; }
    const A = [p[0] + u[0] / lu * cut, p[1] + u[1] / lu * cut], B = [p[0] + v[0] / lv * cut, p[1] + v[1] / lv * cut], m = [u[0] / lu + v[0] / lv, u[1] / lu + v[1] / lv], lm = Math.hypot(...m) || 1, d = R / Math.sin(half), C = [p[0] + m[0] / lm * d, p[1] + m[1] / lm * d], a0 = Math.atan2(A[1] - C[1], A[0] - C[0]); let turn = Math.atan2(B[1] - C[1], B[0] - C[0]) - a0; while (turn > Math.PI) turn -= TAU; while (turn < -Math.PI) turn += TAU;
    const steps = Math.max(2, Math.round(Math.abs(turn) / .30 * (.5 + fine))); for (let k = 0; k <= steps; k++) { const q = a0 + turn * k / steps; out.push([C[0] + Math.cos(q) * R, C[1] + Math.sin(q) * R]); }
  }); return out;
}
// A closed outline: a circle that may be squarer above and below. top, low: half heights; n, m: how square.
export const arch = ({ wide, top, low = top, n = 2, m = n }) => t => { const a = t * TAU, c = Math.cos(a), s = Math.sin(a), e = s > 0 ? n : m; return [Math.sign(c) * wide * Math.abs(c) ** (2 / e), Math.sign(s) * (s > 0 ? top : low) * Math.abs(s) ** (2 / e)]; };
export const circle = r => t => [Math.cos(t * TAU) * r, Math.sin(t * TAU) * r];

// Rows of points sewn into one skin. close: each row runs round. first, last: the open ends are filled with a flat lid.
function sewn(rows, { close = true, first = false, last = false } = {}) {
  const P = [], I = [], w = rows[0].length, m = close ? w : w - 1; for (const r of rows) for (const p of r) P.push(p);
  for (let j = 1; j < rows.length; j++) for (let i = 0; i < m; i++) { const a = (j - 1) * w + i, b = (j - 1) * w + (i + 1) % w, c = j * w + i, d = j * w + (i + 1) % w; I.push(a, b, c, b, d, c); }
  const lid = (o, back) => { const c = [0, 0, 0]; for (let i = 0; i < w; i++) for (let k = 0; k < 3; k++) c[k] += P[o + i][k] / w; const m = P.push(c) - 1; for (let i = 0; i < w; i++) { const a = o + i, b = o + (i + 1) % w; back ? I.push(a, m, b) : I.push(a, b, m); } };
  if (first) lid(0, true); if (last) lid((rows.length - 1) * w, false); return { P, I };
}
// An outline moved along z. profile: [z, how far it is drawn in]. A little is drawn in straight from the edge, so a frame is equally wide all round; more than that shrinks
// towards the middle, so the outline never crosses itself. calm: a squarish outline goes over into a rounder one on its way to the middle, so its corners do not run together there.
export function swept(outline, profile, { sides = 64, first = true, last = true, warp = null, calm = null } = {}) {
  const o = Array.from({ length: sides }, (_, i) => outline(i / sides)), N = o.map((_, i) => { const a = o[(i + sides - 1) % sides], b = o[(i + 1) % sides], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; }), far = o.map(([x, y]) => Math.hypot(x, y)), near = Math.min(...far) * .30, most = Math.max(...far) - near,
    rows = profile.map(([z, inset]) => o.map(([x, y], i) => { const q = Math.min(inset, near), u = x - N[i][0] * q, v = y - N[i][1] * q, k = Math.max(0, 1 - Math.max(0, inset - near) / most), c = calm ? calm.by * smooth(0, .75, 1 - k) : 0, e = c ? calm.to(i / sides) : null, p = c ? [(u * (1 - c) + e[0] * c) * k, (v * (1 - c) + e[1] * c) * k, z] : [u * k, v * k, z]; return warp ? warp(p) : p; })); return sewn(rows, { first, last });
}
// Turned on a lathe round z. profile: [radius, z].
export const turned = (profile, { sides = 40, first = true, last = true } = {}) => sewn(profile.map(([r, z]) => Array.from({ length: sides }, (_, i) => [Math.cos(i / sides * TAU) * Math.max(0, r), Math.sin(i / sides * TAU) * Math.max(0, r), z])), { first, last });
export const ball = (r, sides = 32, k = [1, 1, 1]) => { const n = Math.max(8, sides >> 1); return sewn(Array.from({ length: n + 1 }, (_, j) => { const a = Math.PI * j / n, z = -Math.cos(a) * r, q = Math.sin(a) * r; return Array.from({ length: sides }, (_, i) => [Math.cos(i / sides * TAU) * q * k[0], Math.sin(i / sides * TAU) * q * k[1], z * k[2]]); })); };
// A wire or a hose along points, with a radius for each place on it.
export function hose(points, radius, { sides = 12, lids = true } = {}) {
  let X = Math.abs(unit(sub(points[1], points[0]))[0]) > .8 ? [0, 0, 1] : [1, 0, 0]; const rows = points.map((p, i) => { const d = unit(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)])); X = unit(add(X, d, -dot(X, d))); const Y = cross(d, X), r = typeof radius === 'function' ? radius(i / (points.length - 1)) : radius; return Array.from({ length: sides }, (_, k) => add(add(p, X, Math.cos(k / sides * TAU) * r), Y, Math.sin(k / sides * TAU) * r)); }); return sewn(rows, { first: lids, last: lids });
}

// --- flat things cut out of a plate: signs, letters, fins ----------------------------------------------------------------------
const close_ = p => p.length > 3 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 1e-6;
// A stroke of an even width along points [x, y], from z = low to z = high, its upper edges cut. within: no corner goes beyond these heights, so slanted strokes end level.
export function band(points, wide, { low = 0, high = .003, cut = .0008, within = null } = {}) {
  const ring = close_(points), p = ring ? points.slice(0, -1) : points, n = p.length, dir = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const rows = p.map((q, i) => {
    const a = ring || i ? dir(p[(i + n - 1) % n], q) : null, b = ring || i < n - 1 ? dir(q, p[(i + 1) % n]) : null, u = a || b, v = b || a, m = [-(u[1] + v[1]), u[0] + v[0]], l = Math.hypot(...m) || 1, k = 1 / Math.max(.45, (m[0] * -u[1] + m[1] * u[0]) / l), side = w => { const y = q[1] + m[1] / l * w * k; return [q[0] + m[0] / l * w * k, within ? clamp(y, ...within) : y]; }, w = wide / 2, e = w - Math.min(cut, w * .6);
    return [[...side(w), low], [...side(w), high - cut], [...side(e), high], [...side(-e), high], [...side(-w), high - cut], [...side(-w), low]];
  }); if (ring) rows.push(rows[0]); return sewn(rows, { close: false, first: !ring, last: !ring });
}
// A closed outline of points filled in, from z = low to z = high. both: its back is cut like its front, for what is seen from both sides.
export function cutout(points, { low = 0, high = .003, cut = .0008, both = false } = {}) {
  let p = close_(points) ? points.slice(0, -1) : points; const area = p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0); if (area < 0) p = [...p].reverse(); const n = p.length;
  const drawn = by => p.map((q, i) => { const a = p[(i + n - 1) % n], b = p[(i + 1) % n], la = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, lb = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1, u = [(q[1] - a[1]) / la + (b[1] - q[1]) / lb, -(q[0] - a[0]) / la - (b[0] - q[0]) / lb], l = Math.hypot(...u) || 1, k = Math.min(1.8, 2 / l); return [q[0] - u[0] / l * by * k, q[1] - u[1] / l * by * k]; }), inner = cut ? drawn(cut) : p, at = (o, z) => o.map(([x, y]) => [x, y, z]);
  const out = sewn([...(both ? [at(inner, low), at(p, low + cut)] : [at(p, low)]), at(p, high - cut), at(inner, high)]), lid = ears(inner), last = out.P.length - n; for (const [a, b, c] of lid) { out.I.push(last + a, last + b, last + c); if (both) out.I.push(a, c, b); } return out;
}
// Triangles of a flat outline that runs against the clock, ear by ear.
function ears(p) {
  const left = p.map((_, i) => i), out = [], side = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); for (let guard = p.length * p.length; left.length > 3 && guard > 0; guard--) {
    let cut = -1; for (let i = 0; i < left.length && cut < 0; i++) { const a = left[(i + left.length - 1) % left.length], b = left[i], c = left[(i + 1) % left.length]; if (side(p[a], p[b], p[c]) <= 1e-12) continue; if (left.some(q => q !== a && q !== b && q !== c && side(p[a], p[b], p[q]) >= 0 && side(p[b], p[c], p[q]) >= 0 && side(p[c], p[a], p[q]) >= 0)) continue; cut = i; }
    if (cut < 0) cut = 0; out.push([left[(cut + left.length - 1) % left.length], left[cut], left[(cut + 1) % left.length]]); left.splice(cut, 1); } out.push([left[0], left[1], left[2]]); return out;
}
// A soft line through a few points.
export function soft(points, steps = 5) { const ring = close_(points), p = ring ? points.slice(0, -1) : points, n = p.length, at = i => ring ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))], out = []; for (let i = 0; i < (ring ? n : n - 1); i++) for (let k = 0; k < steps; k++) { const t = k / steps, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push(b.map((v, j) => .5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t ** 3))); } out.push(ring ? out[0] : p[n - 1]); return out; }

// --- the bench: pieces are put in place, creased and collected -----------------------------------------------------------------
const CREASE = Math.cos(38 * Math.PI / 180);
// When one piece changes, keep the creases of the pieces that stayed exactly the same.
const saved = new Map();
let corners = 0;
function sameMesh(b, Q, I) {
  for (let i = 0; i < Q.length; i++) for (let j = 0; j < 3; j++) if (!Object.is(Q[i][j], b.Q[3 * i + j])) return false;
  for (let i = 0; i < I.length; i++) if (I[i] !== b.I[i]) return false;
  return true;
}
export class Bench {
  constructor() { this.pos = []; this.normal = []; this.tri = []; this.bone = []; this.mat = []; this.part = []; this.edge = []; this.uv = []; }
  get count() { return this.bone.length; }
  // at: where its middle is. axes: [X, Y, Z] of the piece in the world (Z alone is enough). size: one number or three. mirror: the same piece on the other side of the body.
  put({ P, I }, { at = [0, 0, 0], z = null, y = null, size = 1, bone, mat = 0, part = 5, mirror = false, uv = null, crease = CREASE, flip = false } = {}) {
    const Z = unit(z || [0, 0, 1]), up = y || (Math.abs(Z[1]) > .9 ? [0, 0, -Math.sign(Z[1])] : [0, 1, 0]), Y = unit(add(up, Z, -dot(up, Z))), X = cross(Y, Z), k = Array.isArray(size) ? size : [size, size, size], s = mirror ? -1 : 1;
    const Q = P.map(p => { const v = add(add(add(at, X, p[0] * k[0]), Y, p[1] * k[1]), Z, p[2] * k[2]); return [v[0] * s, v[1], v[2]]; }), turn = (k[0] * k[1] * k[2] < 0) !== mirror !== flip;
    if (uv || !Q.length || Q.length > 4096) return this.crease(Q, I, turn, crease, bone, mat, part, uv);
    const key = [Q.length, I.length, turn, crease, ...Q[0], ...Q[Q.length >> 1]].join();
    let b = saved.get(key);
    if (!b || !sameMesh(b, Q, I)) {
      const piece = new Bench().crease(Q, I, turn, crease, bone, mat, part, uv), points = new Float64Array(3 * Q.length);
      for (let i = 0; i < Q.length; i++) points.set(Q[i], 3 * i);
      b = { Q: points, I: Uint32Array.from(I), pos: Float64Array.from(piece.pos), normal: Float64Array.from(piece.normal), edge: Float64Array.from(piece.edge), tri: Uint32Array.from(piece.tri) };
      if (corners + Q.length > 96000) { saved.clear(); corners = 0; }
      saved.set(key, b); corners += Q.length;
    }
    const start = this.count;
    for (const t of b.tri) this.tri.push(t + start);
    for (const v of b.pos) this.pos.push(v);
    for (const v of b.normal) this.normal.push(v);
    for (const e of b.edge) { this.bone.push(bone); this.mat.push(mat); this.part.push(part); this.edge.push(e); }
    return this;
  }
  crease(Q, I, turn, crease, bone, mat, part, uv) {
    const ids = new Map(), same = Q.map(q => { const key = q.map(v => Math.round(v * 2e5)).join(); if (!ids.has(key)) ids.set(key, ids.size); return ids.get(key); }), T = [], F = [], at_ = Array.from({ length: ids.size }, () => []);
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[turn ? t + 2 : t + 1], c = I[turn ? t + 1 : t + 2]; if (same[a] === same[b] || same[b] === same[c] || same[a] === same[c]) continue; const n = cross(sub(Q[b], Q[a]), sub(Q[c], Q[a])), l = Math.hypot(...n); if (l < 1e-13) continue; const f = F.push({ n: n.map(v => v / l), w: l }) - 1; T.push([a, b, c]); for (const v of [a, b, c]) at_[same[v]].push([f, v === a ? angle(Q, a, b, c) : v === b ? angle(Q, b, c, a) : angle(Q, c, a, b)]); }
    // How far a corner stands out against its neighbours: where paint wears off first.
    const out = new Float64Array(ids.size), many = new Uint16Array(ids.size), whole = at_.map(l => unit(l.reduce((s, [f, w]) => add(s, F[f].n, w), [0, 0, 0]))); for (const [a, b, c] of T) for (const [u, v] of [[a, b], [b, c], [c, a], [b, a], [c, b], [a, c]]) { const d = sub(Q[u], Q[v]), l = Math.hypot(...d) || 1; out[same[u]] += dot(whole[same[u]], d) / (l * l); many[same[u]]++; }
    const made = new Map(); T.forEach((t, f) => { const o = t.map(v => { let n = [0, 0, 0]; for (const [g, w] of at_[same[v]]) if (dot(F[g].n, F[f].n) > crease) n = add(n, F[g].n, w); n = unit(n); const key = (uv ? v : same[v]) + ':' + n.map(q => Math.round(q * 400)).join(); let i = made.get(key); if (i === undefined) { i = this.bone.length; made.set(key, i); this.pos.push(...Q[v]); this.normal.push(...n); this.bone.push(bone); this.mat.push(mat); this.part.push(part); this.edge.push(clamp(out[same[v]] / (many[same[v]] || 1) * .010)); if (uv) this.uv.push(...uv[v]); } return i; }); this.tri.push(...o); }); return this;
  }
}
const angle = (Q, a, b, c) => Math.acos(clamp(dot(unit(sub(Q[b], Q[a])), unit(sub(Q[c], Q[a]))), -1, 1));
