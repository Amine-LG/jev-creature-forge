// Fast texture layout. The skin is cut by the way it faces (six directions), each piece is pressed flat along that
// direction, and the pieces are fitted into one square. Pure arrays: runs in a worker and in Node.
export const FLAT = [[2, 1, 0], [0, 2, 1], [0, 1, 2]];      // for each axis: which coordinate becomes u, v and depth
const CELL = 4;

export function unwrap(pos, normal, tri, size) {
  const T = tri.length / 3, n = pos.length / 3, face = new Uint8Array(T), fn = new Float32Array(T * 3);
  for (let t = 0; t < T; t++) {
    const a = tri[t * 3] * 3, b = tri[t * 3 + 1] * 3, c = tri[t * 3 + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; fn[t * 3] = x; fn[t * 3 + 1] = y; fn[t * 3 + 2] = z;
    // The smooth normal decides, so the cuts run in calm lines; the flat one has a veto.
    const X = normal[a] + normal[b] + normal[c], Y = (normal[a + 1] + normal[b + 1] + normal[c + 1]) * .92, Z = normal[a + 2] + normal[b + 2] + normal[c + 2]; let d = pick(X, Y, Z); if (along(fn, t, d) < .22) d = pick(x, y, z); face[t] = d;
  }
  const chart = new Int32Array(T); let count = join(tri, n, face, chart);
  // Crumbs move to a neighbouring piece that faces roughly the same way.
  for (let round = 0; round < 6; round++) {
    const many = new Int32Array(count); for (let t = 0; t < T; t++) many[chart[t]]++; const big = new Int32Array(n * 6).fill(-1);
    for (let t = 0; t < T; t++) if (many[chart[t]] >= 40) for (let j = 0; j < 3; j++) big[tri[t * 3 + j] * 6 + face[t]] = 1; let moved = 0;
    for (let t = 0; t < T; t++) { if (many[chart[t]] >= 40) continue; let best = [.3, .3, .12, .12, .03, .03][round], to = -1; for (let j = 0; j < 3; j++) { const v = tri[t * 3 + j] * 6; for (let d = 0; d < 6; d++) if (d !== face[t] && big[v + d] > 0) { const w = along(fn, t, d); if (w > best) { best = w; to = d; } } } if (to >= 0) { face[t] = to; moved++; } }
    if (!moved && round > 3) break; count = join(tri, n, face, chart);
  }
  // Parts of one piece that would land on top of each other become pieces of their own.
  let extent = 0; for (let i = 0; i < pos.length; i++) { const v = Math.abs(pos[i]); if (v > extent) extent = v; } const grid = extent / 160, thick = grid * 3.2;
  for (let round = 0; round < 4; round++) {
    const box = boxes(pos, tri, face, chart, count), at = new Int32Array(count + 1); for (let c = 0; c < count; c++) at[c + 1] = at[c] + (Math.ceil((box[c * 4 + 2] - box[c * 4]) / grid) + 2) * (Math.ceil((box[c * 4 + 3] - box[c * 4 + 1]) / grid) + 2);
    const top = new Float32Array(at[count]).fill(-1e9), place = new Int32Array(T), depth = new Float32Array(T); for (let t = 0; t < T; t++) { const d = face[t], F = FLAT[d >> 1], c = chart[t], s = d & 1 ? -1 : 1, W = Math.ceil((box[c * 4 + 2] - box[c * 4]) / grid) + 2; let u = 0, v = 0, w = 0; for (let j = 0; j < 3; j++) { const p = tri[t * 3 + j] * 3; u += pos[p + F[0]]; v += pos[p + F[1]]; w += pos[p + F[2]]; } u /= 3; v /= 3; w = w / 3 * s; const i = place[t] = at[c] + (((v - box[c * 4 + 1]) / grid) | 0) * W + (((u - box[c * 4]) / grid) | 0); depth[t] = w; if (w > top[i]) top[i] = w; }
    const under = new Uint8Array(T); let hidden = 0; for (let t = 0; t < T; t++) if (depth[t] < top[place[t]] - thick) { under[t] = 1; hidden++; } if (!hidden) break;
    // Hidden triangles are joined among themselves; the rest stays.
    const before = count, key = new Uint8Array(T); for (let t = 0; t < T; t++) key[t] = face[t]; const next = new Int32Array(T), keys = 12; for (let t = 0; t < T; t++) key[t] = face[t] + under[t] * 6; count = join(tri, n, key, next, keys, chart);
    // A hidden sliver is not worth a cut.
    const many = new Int32Array(count); for (let t = 0; t < T; t++) many[next[t]]++; let kept = 0; for (let t = 0; t < T; t++) if (under[t]) { if (many[next[t]] < 12) key[t] = face[t]; else kept++; } if (!kept) { count = before; break; } count = join(tri, n, key, next, keys, chart); chart.set(next);
  }
  for (let round = 0; round < 3; round++) {
    const under = laps(pos, tri, face, chart, count, extent / 420); if (!under) break;
    const key = new Uint8Array(T), next = new Int32Array(T); for (let t = 0; t < T; t++) key[t] = face[t] + under[t] * 6; count = join(tri, n, key, next, 12, chart); chart.set(next);
  }
  return pack(pos, tri, face, chart, count, size, extent);
}
// The look above goes by the middle of each triangle, and large ones slip through. This one fills them in: which triangles still lie under
// another of the same piece that is not their neighbour? Two folds of skin on one spot of the picture would paint over each other.
function laps(pos, tri, face, chart, count, grid) {
  const T = face.length, box = boxes(pos, tri, face, chart, count), at = new Int32Array(count + 1), wide = c => Math.ceil((box[c * 4 + 2] - box[c * 4]) / grid) + 2; for (let c = 0; c < count; c++) at[c + 1] = at[c] + wide(c) * (Math.ceil((box[c * 4 + 3] - box[c * 4 + 1]) / grid) + 2);
  const top = new Int32Array(at[count]).fill(-1), high = new Float32Array(at[count]), under = new Uint8Array(T); let found = 0;
  const near = (s, t) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (tri[s * 3 + i] === tri[t * 3 + j]) return true; return false; };
  for (let t = 0; t < T; t++) {
    const d = face[t], F = FLAT[d >> 1], sign = d & 1 ? -1 : 1, c = chart[t], W = wide(c), q = [0, 1, 2].map(j => { const p = tri[t * 3 + j] * 3; return [(pos[p + F[0]] - box[c * 4]) / grid, (pos[p + F[1]] - box[c * 4 + 1]) / grid, pos[p + F[2]] * sign]; }), [a, b, e] = q, area = (b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0]); if (Math.abs(area) < 1e-6) continue;
    const x1 = Math.ceil(Math.max(a[0], b[0], e[0])), y1 = Math.ceil(Math.max(a[1], b[1], e[1]));
    for (let y = Math.floor(Math.min(a[1], b[1], e[1])); y <= y1; y++) for (let x = Math.floor(Math.min(a[0], b[0], e[0])); x <= x1; x++) {
      const u = ((x - a[0]) * (e[1] - a[1]) - (y - a[1]) * (e[0] - a[0])) / area, v = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area; if (u < 0 || v < 0 || u + v > 1) continue;
      const i = at[c] + y * W + x, h = a[2] + (b[2] - a[2]) * u + (e[2] - a[2]) * v, s = top[i]; if (s < 0) { top[i] = t; high[i] = h; continue; } if (near(s, t)) { if (h > high[i]) { top[i] = t; high[i] = h; } continue; }
      if (h > high[i]) { under[s] = 1; top[i] = t; high[i] = h; } else under[t] = 1; found++;
    }
  }
  return found ? under : null;
}
const pick = (x, y, z) => { const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z); return a >= b && a >= c ? (x < 0 ? 1 : 0) : b >= c ? (y < 0 ? 3 : 2) : (z < 0 ? 5 : 4); };
const along = (fn, t, d) => fn[t * 3 + (d >> 1)] * (d & 1 ? -1 : 1);

// Numbers the connected groups of triangles with the same key (and, if given, the same old group).
function join(tri, n, key, out, keys = 6, old = null) {
  const T = key.length, up = new Int32Array(T), last = new Int32Array(n * keys).fill(-1); for (let t = 0; t < T; t++) up[t] = t; const root = t => { while (up[t] !== t) t = up[t] = up[up[t]]; return t; };
  for (let t = 0; t < T; t++) for (let j = 0; j < 3; j++) { const k = tri[t * 3 + j] * keys + key[t], q = last[k]; if (q < 0) last[k] = t; else if (!old || old[q] === old[t]) { const a = root(q), b = root(t); if (a !== b) up[a < b ? b : a] = a < b ? a : b; } }
  let c = 0; for (let t = 0; t < T; t++) { const r = root(t); out[t] = r === t ? c++ : out[r]; } return c;
}
function boxes(pos, tri, face, chart, count) {
  const b = new Float32Array(count * 4); for (let c = 0; c < count; c++) { b[c * 4] = b[c * 4 + 1] = 1e9; b[c * 4 + 2] = b[c * 4 + 3] = -1e9; }
  for (let t = 0; t < face.length; t++) { const F = FLAT[face[t] >> 1], c = chart[t] * 4; for (let j = 0; j < 3; j++) { const p = tri[t * 3 + j] * 3, u = pos[p + F[0]], v = pos[p + F[1]]; if (u < b[c]) b[c] = u; if (v < b[c + 1]) b[c + 1] = v; if (u > b[c + 2]) b[c + 2] = u; if (v > b[c + 3]) b[c + 3] = v; } } return b;
}
function pack(pos, tri, face, chart, count, size, extent) {
  const T = face.length, G = size / CELL, box = boxes(pos, tri, face, chart, count), start = new Int32Array(count + 1), list = new Int32Array(T), order = Array.from({ length: count }, (_, i) => i); for (let t = 0; t < T; t++) start[chart[t] + 1]++; for (let c = 0; c < count; c++) start[c + 1] += start[c]; { const at = start.slice(); for (let t = 0; t < T; t++) list[at[chart[t]]++] = t; }
  const h = c => Math.max(box[c * 4 + 2] - box[c * 4], box[c * 4 + 3] - box[c * 4 + 1]); order.sort((a, b) => h(b) - h(a));
  const outline = (c, s) => {
    const k = s / CELL, x0 = box[c * 4], y0 = box[c * 4 + 1], W = Math.floor((box[c * 4 + 2] - x0) * k) + 3, H = Math.floor((box[c * 4 + 3] - y0) * k) + 3, words = (W + 31) >> 5, solid = new Uint32Array(H * words), wide = new Uint32Array(H * words); let bits = 0;
    for (let i = start[c]; i < start[c + 1]; i++) { const t = list[i], F = FLAT[face[t] >> 1], a = tri[t * 3] * 3, b = tri[t * 3 + 1] * 3, d = tri[t * 3 + 2] * 3, ax = (pos[a + F[0]] - x0) * k + 1, ay = (pos[a + F[1]] - y0) * k + 1, bx = (pos[b + F[0]] - x0) * k + 1, by = (pos[b + F[1]] - y0) * k + 1, cx = (pos[d + F[0]] - x0) * k + 1, cy = (pos[d + F[1]] - y0) * k + 1, X0 = Math.min(ax, bx, cx) | 0, X1 = Math.max(ax, bx, cx) | 0, Y0 = Math.min(ay, by, cy) | 0, Y1 = Math.max(ay, by, cy) | 0; for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) solid[y * words + (x >> 5)] |= 1 << (x & 31); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const g = (X, Y) => X >= 0 && Y >= 0 && X < W && Y < H && solid[Y * words + (X >> 5)] >>> (X & 31) & 1; if (g(x, y) || g(x - 1, y) || g(x + 1, y) || g(x, y - 1) || g(x, y + 1)) { wide[y * words + (x >> 5)] |= 1 << (x & 31); bits += g(x, y) ? 1 : .5; } }
    return { W, H, words, solid, wide, bits };
  };
  // Size the pieces from the room they really take, then loosen until all fit.
  let s = size / extent * .5; for (let k = 0; k < 3; k++) { let bits = 0; for (let c = 0; c < count; c++) bits += outline(c, s).bits; s *= Math.sqrt(.92 * G * G / bits); }
  const words = (G + 31) >> 5, X = new Float32Array(count), Y = new Float32Array(count);
  for (let go = 0; go < 40; go++, s *= .965) {
    const occ = new Uint32Array(G * words); let ok = true; const hint = new Map();
    for (const c of order) { const m = outline(c, s); if (m.W > G || m.H > G) { ok = false; break; } const bin = (m.W >> 2) + '/' + (m.H >> 2), spot = fit(occ, m, G, words, hint.get(bin) || 0); if (!spot) { ok = false; break; } const [x, y] = spot; hint.set(bin, y); const sh = x & 31, w0 = x >> 5; for (let r = 0; r < m.H; r++) for (let w = 0; w < m.words; w++) { const b = m.solid[r * m.words + w]; if (!b) continue; const o = (y + r) * words + w0 + w; occ[o] |= b << sh; if (sh && b >>> (32 - sh)) occ[o + 1] |= b >>> (32 - sh); } X[c] = (x + 1) * CELL - box[c * 4] * s; Y[c] = (y + 1) * CELL - box[c * 4 + 1] * s; }
    if (ok) break; if (go === 39) throw new Error('The skin could not be laid out');
  }
  // Corners on a cut appear once per piece.
  const n = pos.length / 3, last = new Int32Array(n).fill(-1), lastChart = new Int32Array(n).fill(-1), source = [], uv = [], index = new Uint32Array(T * 3), out = new Uint8Array(T);
  let k = 0; for (const c of order) for (let i = start[c]; i < start[c + 1]; i++) { const t = list[i], F = FLAT[face[t] >> 1]; out[k / 3] = face[t]; for (let j = 0; j < 3; j++) { const v = tri[t * 3 + j]; if (lastChart[v] !== c) { lastChart[v] = c; last[v] = source.length; source.push(v); uv.push((pos[v * 3 + F[0]] * s + X[c]) / size, (pos[v * 3 + F[1]] * s + Y[c]) / size); } index[k++] = last[v]; } }
  return { uv: new Float32Array(uv), source: Uint32Array.from(source), tri: index, face: out, charts: count, scale: s };
}
function fit(occ, m, G, words, from) {
  for (let y = from; y <= G - m.H; y++) for (let x = 0; x <= G - m.W; x++) { const sh = x & 31, w0 = x >> 5; let hit = false; for (let r = 0; r < m.H && !hit; r++) { const row = (y + r) * words + w0; for (let w = 0; w < m.words; w++) { const b = m.wide[r * m.words + w]; if (b && (occ[row + w] & (b << sh) || sh && w0 + w + 1 < words && occ[row + w + 1] & (b >>> (32 - sh)))) { hit = true; break; } } } if (!hit) return [x, y]; }
  return null;
}
