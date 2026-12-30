// Puts a part where the plan wants it: every bone gets a new place, length and girth, and the skin follows its bones.
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const pitch = (v, a) => [v[0], v[1] * Math.cos(a) + v[2] * Math.sin(a), v[2] * Math.cos(a) - v[1] * Math.sin(a)];       // positive lifts the front
export const apply = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[9], m[3] * p[0] + m[4] * p[1] + m[5] * p[2] + m[10], m[6] * p[0] + m[7] * p[1] + m[8] * p[2] + m[11]];

// Matrix taking a resting bone to its new place. girth = [sideways, front-to-back]; the bone's own length sets the stretch.
export function boneMatrix(h0, t0, h1, t1, girth, stretch = null) {
  const a0 = sub(t0, h0), a1 = sub(t1, h1), l0 = len(a0) || 1, k = stretch ?? len(a1) / l0, d0 = unit(a0), d1 = unit(a1), side = v => unit(sub([1, 0, 0], mul(v, v[0])));
  const x0 = side(d0), x1 = side(d1), y0 = cross(d0, x0), y1 = cross(d1, x1), m = new Float64Array(12); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) m[r * 3 + c] = x1[r] * girth[0] * x0[c] + y1[r] * girth[1] * y0[c] + d1[r] * k * d0[c]; for (let r = 0; r < 3; r++) m[9 + r] = h1[r] - (m[r * 3] * h0[0] + m[r * 3 + 1] * h0[1] + m[r * 3 + 2] * h0[2]); return m;
}
// How far the skin of each bone lies from its line, as sculpted.
export function thickness(part, first = 0) { const out = part.bones.slice(first).map(() => 0); for (let i = 0; i < part.count; i++) { const b = part.joints[i * 4] - first; if (b < 0 || part.weights[i * 4] < .6) continue; const o = part.bones[b + first], d = unit(sub(o.tail, o.head)), q = sub([part.pos[i * 3], part.pos[i * 3 + 1], part.pos[i * 3 + 2]], o.head); out[b] = Math.max(out[b], len(sub(q, mul(d, dot(q, d))))); } return out; }
// A tail or a trunk that would go through the ground lies down on it instead, towards `way`, as long as it was. low: the least height of each joint.
export function lying(J, low, way) {
  const K = [J[0]]; for (let n = 1; n < J.length; n++) { const v = sub(J[n], J[n - 1]), L = len(v), a = K[n - 1], q = add(a, v); if (q[1] >= low[n]) { K.push(q); continue; } const dy = Math.min(L, Math.max(-L, low[n] - a[1])), f = [v[0], 0, v[2]], on = len(f) > .2 * L && dot(f, way) > 0 ? unit(f) : way; K.push(add(add(a, on, Math.sqrt(Math.max(0, L * L - dy * dy))), [0, dy, 0])); } return K;
}
// Skin folded under the jaw missed the shape targets when they were sculpted: it follows the moving skin around it.
// A head whose jaw opens was sculpted whole: there the upper lip would follow the jaw down like a bill.
function lining(part, E) {
  const P = part.pos, F = [], h = part.height, reach = (.05 * h) ** 2, size = i => Math.hypot(E[i * 3], E[i * 3 + 1], E[i * 3 + 2]), old = E.slice(); for (let i = 0; i < part.count; i++) { let w = 0; for (const r of [2, 4, 5, 6, 7]) w += part.regions[i * 24 + r]; if (w > .3) F.push([i, size(i)]); }
  const most = Math.max(...F.map(f => f[1]));
  for (const [i, m] of F) { const near = []; for (const [j, q] of F) { const d = (P[i * 3] - P[j * 3]) ** 2 + (P[i * 3 + 1] - P[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - P[j * 3 + 2]) ** 2; if (d < reach) near.push([j, q, d]); } if (near.length < 8) continue; const top = near.map(n => n[1]).sort((a, b) => a - b)[Math.floor(near.length * .75)]; if (top < .004 * h || top < .35 * most || m > .5 * top) continue; let s = 0, x = 0, y = 0, z = 0; for (const [j, q, d] of near) if (q > .7 * top) { const w = 1 / (d + 1e-5); s += w; x += w * old[j * 3]; y += w * old[j * 3 + 1]; z += w * old[j * 3 + 2]; } if (s) { E[i * 3] = x / s; E[i * 3 + 1] = y / s; E[i * 3 + 2] = z / s; } }
}
// Skin a part with one matrix per bone. `ids` maps the part's bones to the body's bones; mirror builds the other side.
export function posed(part, matrices, ids, { mirror = false, axes = {} } = {}) {
  const n = part.count, P = new Float32Array(n * 3), D = new Float32Array(n * 3), J = new Float32Array(n * 4), base = Float32Array.from(part.pos), E = new Float32Array(n * 3); let morphed = false; for (const [k, w] of Object.entries(axes)) { const d = part.deltas[k]; if (d && w) { morphed = true; for (let i = 0; i < E.length; i++) E[i] += d[i] * w; } }
  if (morphed) { if ((axes.muzzle_length || axes.muzzle_width) && !part.deltas.jaw) lining(part, E); for (let i = 0; i < E.length; i++) base[i] += E[i]; }
  const m = new Float64Array(12), sx = mirror ? -1 : 1; for (let i = 0; i < n; i++) { m.fill(0); let s = 0; for (let j = 0; j < 4; j++) { const w = part.weights[i * 4 + j]; if (!w) continue; const b = part.joints[i * 4 + j], q = matrices[b]; s += w; for (let c = 0; c < 12; c++) m[c] += q[c] * w; } if (s) for (let c = 0; c < 12; c++) m[c] /= s; const p = apply(m, [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]]), d = [part.dir[i * 3], part.dir[i * 3 + 1], part.dir[i * 3 + 2]]; P[i * 3] = p[0] * sx; P[i * 3 + 1] = p[1]; P[i * 3 + 2] = p[2]; for (let r = 0; r < 3; r++) D[i * 3 + r] = (m[r * 3] * d[0] + m[r * 3 + 1] * d[1] + m[r * 3 + 2] * d[2]) * (r ? 1 : sx); for (let j = 0; j < 4; j++) J[i * 4 + j] = ids[part.joints[i * 4 + j]]; }
  const tri = Uint32Array.from(part.tri); if (mirror) for (let t = 0; t < tri.length; t += 3) { const q = tri[t]; tri[t] = tri[t + 1]; tri[t + 1] = q; }
  return { pos: P, dir: D, tri, joints: J, weights: part.weights, claw: part.claw, ao: part.ao, regions: part.regions, ...(part.duv ? { duv: part.duv } : {}), normal: normals(P, tri) };
}
export function normals(P, I) { const N = new Float32Array(P.length); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; }
// Mean radius of a posed or resting part around a line, near a point on it.
export function radius(pos, at, dir, slab) { dir = unit(dir); let s = 0, n = 0; for (let i = 0; i < pos.length; i += 3) { const d = [pos[i] - at[0], pos[i + 1] - at[1], pos[i + 2] - at[2]], a = dot(d, dir); if (Math.abs(a) > slab) continue; s += len(add(d, dir, -a)); n++; } return n ? s / n : 0; }
