// Gives a mesh texture coordinates: cuts it into nearly flat charts and packs them into one square.
// Pure arrays in and out, so it runs in a worker and in Node tests.
const COS = .52, FLAT = .15;                         // a chart may bend this far; a triangle may lean this far

export function unwrap({ pos, tri, weight = null, size = 2048, cell = 4 }) {
  const T = tri.length / 3, fn = new Float32Array(T * 3), area = new Float32Array(T); let longest = 0;
  for (let t = 0; t < T; t++) {
    const [a, b, c] = [tri[t * 3] * 3, tri[t * 3 + 1] * 3, tri[t * 3 + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z); area[t] = l / 2; if (l > 1e-14) fn.set([x / l, y / l, z / l], t * 3); if (area[t] > area[longest]) longest = t;
  }
  const near = neighbours(tri), soft = smoothed(fn, area, near), chart = new Int32Array(T).fill(-1), charts = [];
  let left = Uint32Array.from({ length: T }, (_, i) => i).sort((a, b) => area[b] - area[a]);
  // Grow charts, then peel off triangles that would lie on top of others in the flat, and grow those again.
  for (let round = 0; round < 8 && left.length; round++) {
    const guide = round < 3 ? soft : fn, next = [];
    for (const seed of left) { if (chart[seed] >= 0) continue; const id = charts.length, faces = grow(seed, id, chart, near, guide, area, round < 6 ? COS : .8); charts.push({ faces }); }
    if (round < 3) absorb(charts, chart, near, guide, area);
    for (const c of charts) { if (!c.faces.length || c.done) continue; flatten(c, pos, tri, fn, area, weight); const out = peel(c, tri, size); for (const f of out) { chart[f] = -1; next.push(f); } if (out.length) flatten(c, pos, tri, fn, area, weight); c.done = true; }
    left = next.sort((a, b) => area[b] - area[a]);
  }
  for (const f of left) { const c = { faces: [f] }; chart[f] = charts.length; charts.push(c); flatten(c, pos, tri, fn, area, weight); }
  const live = charts.filter(c => c.faces.length && c.uv), { scale, fill } = pack(live, tri, size, cell);
  // Vertices on a cut appear once per chart.
  let n = 0; for (const c of live) n += c.verts.length; const uv = new Float32Array(n * 2), source = new Uint32Array(n), index = new Uint32Array(T * 3); let v = 0, k = 0;
  for (const c of live) { const map = new Map(); c.verts.forEach((s, i) => { map.set(s, v); source[v] = s; const [x, y] = c.place(c.uv[i * 2], c.uv[i * 2 + 1]); uv[v * 2] = x / size; uv[v * 2 + 1] = y / size; v++; }); for (const f of c.faces) for (let j = 0; j < 3; j++) index[k++] = map.get(tri[f * 3 + j]); }
  return { uv, source, index: index.subarray(0, k), charts: live.length, fill, texel: 1 / scale };
}

function neighbours(tri) {
  const T = tri.length / 3, near = new Int32Array(T * 3).fill(-1), open = new Map();
  for (let t = 0; t < T; t++) for (let j = 0; j < 3; j++) { const a = tri[t * 3 + j], b = tri[t * 3 + (j + 1) % 3], key = a < b ? a * 4294967 + b : b * 4294967 + a, o = open.get(key); if (o === undefined) open.set(key, t * 3 + j); else if (o >= 0) { near[t * 3 + j] = (o / 3) | 0; near[o] = t; open.set(key, -1); } }
  return near;
}
function smoothed(fn, area, near) {
  let a = fn.slice(); for (let k = 0; k < 6; k++) { const b = new Float32Array(a.length); for (let t = 0; t < area.length; t++) { let x = a[t * 3] * area[t], y = a[t * 3 + 1] * area[t], z = a[t * 3 + 2] * area[t]; for (let j = 0; j < 3; j++) { const q = near[t * 3 + j]; if (q < 0) continue; x += a[q * 3] * area[q]; y += a[q * 3 + 1] * area[q]; z += a[q * 3 + 2] * area[q]; } const l = Math.hypot(x, y, z) || 1; b[t * 3] = x / l; b[t * 3 + 1] = y / l; b[t * 3 + 2] = z / l; } a = b; } return a;
}
class Heap {
  constructor() { this.k = []; this.v = []; }
  push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() { const K = this.k, V = this.v, top = V[0], k = K.pop(), v = V.pop(), n = K.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return top; }
  get size() { return this.k.length; }
}
function grow(seed, id, chart, near, fn, area, cos) {
  const N = [fn[seed * 3], fn[seed * 3 + 1], fn[seed * 3 + 2]], sum = N.map(v => v * area[seed]), faces = [seed], heap = new Heap(); chart[seed] = id; let n = [...N];
  const look = t => { for (let j = 0; j < 3; j++) { const q = near[t * 3 + j]; if (q >= 0 && chart[q] < 0) { const d = fn[q * 3] * n[0] + fn[q * 3 + 1] * n[1] + fn[q * 3 + 2] * n[2]; if (d > cos) heap.push(1 - d + faces.length * 2e-6, q); } } }; look(seed);
  while (heap.size) { const t = heap.pop(); if (chart[t] >= 0 || fn[t * 3] * n[0] + fn[t * 3 + 1] * n[1] + fn[t * 3 + 2] * n[2] < cos) continue; chart[t] = id; faces.push(t); for (let k = 0; k < 3; k++) sum[k] += fn[t * 3 + k] * area[t]; const l = Math.hypot(...sum) || 1; n = sum.map(v => v / l); look(t); } return faces;
}
// Crumbs join the neighbour they share most edges with, when they still face roughly the same way.
function absorb(charts, chart, near, fn, area) {
  const mean = charts.map(c => { const s = [0, 0, 0]; for (const f of c.faces) for (let k = 0; k < 3; k++) s[k] += fn[f * 3 + k] * area[f]; const l = Math.hypot(...s) || 1; return s.map(v => v / l); });
  for (const [i, c] of [...charts.entries()].sort((a, b) => a[1].faces.length - b[1].faces.length)) { if (c.done || !c.faces.length || c.faces.length > 60) continue; const edge = new Map(); for (const f of c.faces) for (let j = 0; j < 3; j++) { const q = near[f * 3 + j]; if (q >= 0 && chart[q] >= 0 && chart[q] !== i && !charts[chart[q]].done) edge.set(chart[q], (edge.get(chart[q]) || 0) + 1); }
    let best = -1, e = 0; for (const [q, w] of edge) if (w > e && mean[q][0] * mean[i][0] + mean[q][1] * mean[i][1] + mean[q][2] * mean[i][2] > .45 && c.faces.every(f => fn[f * 3] * mean[q][0] + fn[f * 3 + 1] * mean[q][1] + fn[f * 3 + 2] * mean[q][2] > .25)) { best = q; e = w; } if (best < 0) continue; for (const f of c.faces) { chart[f] = best; charts[best].faces.push(f); } c.faces = []; }
}
function flatten(c, pos, tri, fn, area, weight) {
  const s = [0, 0, 0]; let A = 0, W = 0; for (const f of c.faces) { for (let k = 0; k < 3; k++) s[k] += fn[f * 3 + k] * area[f]; A += area[f]; if (weight) W += area[f] * (weight[tri[f * 3]] + weight[tri[f * 3 + 1]] + weight[tri[f * 3 + 2]]) / 3; } const l = Math.hypot(...s), n = l > 1e-12 ? s.map(v => v / l) : [0, 0, 1];
  const a = Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let X = [a[1] * n[2] - a[2] * n[1], a[2] * n[0] - a[0] * n[2], a[0] * n[1] - a[1] * n[0]]; const m = Math.hypot(...X); X = X.map(v => v / m); const Y = [n[1] * X[2] - n[2] * X[1], n[2] * X[0] - n[0] * X[2], n[0] * X[1] - n[1] * X[0]];
  const seen = new Set(); for (const f of c.faces) for (let j = 0; j < 3; j++) seen.add(tri[f * 3 + j]); c.verts = [...seen]; const raw = new Float32Array(c.verts.length * 2); c.verts.forEach((v, i) => { const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; raw[i * 2] = x * X[0] + y * X[1] + z * X[2]; raw[i * 2 + 1] = x * Y[0] + y * Y[1] + z * Y[2]; });
  // Turn the chart so its box is as small as possible; undo the shrinking that looking at it slightly side-on causes.
  let best = [Infinity]; for (let k = 0; k < 24; k++) { const q = k / 24 * Math.PI / 2, C = Math.cos(q), S = Math.sin(q); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < raw.length; i += 2) { const x = raw[i] * C - raw[i + 1] * S, y = raw[i] * S + raw[i + 1] * C; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } const b = (x1 - x0) * (y1 - y0); if (b < best[0]) best = [b, C, S, x0, y0, x1 - x0, y1 - y0]; }
  let flat = 0; for (const f of c.faces) flat += area[f] * Math.max(FLAT, fn[f * 3] * n[0] + fn[f * 3 + 1] * n[1] + fn[f * 3 + 2] * n[2]); const k = Math.min(1.5, Math.sqrt(A / Math.max(flat, 1e-12))) * (weight && A > 0 ? W / A : 1), [, C, S, x0, y0, w, h] = best;
  c.uv = new Float32Array(raw.length); for (let i = 0; i < raw.length; i += 2) { c.uv[i] = (raw[i] * C - raw[i + 1] * S - x0) * k; c.uv[i + 1] = (raw[i] * S + raw[i + 1] * C - y0) * k; } c.w = w * k; c.h = h * k; c.flat = flat * k * k; c.local = new Map(c.verts.map((v, i) => [v, i])); c.normal = n; c.fn = fn;
}
// Triangles that fold back, or land on ground another triangle already covers, must move to a chart of their own.
function peel(c, tri, size) {
  if (c.faces.length < 2) return []; const k = Math.min(1.2 * size, 900) / Math.max(c.w, c.h, 1e-9), side = Math.sqrt(c.faces.length) * 5, s = Math.min(k, side * 1.0 / Math.sqrt(Math.max(c.w * c.h, 1e-12))), W = Math.ceil(c.w * s) + 2, H = Math.ceil(c.h * s) + 2, owner = new Int32Array(W * H).fill(-1), out = [], keep = [];
  for (const f of c.faces) {
    const v = [0, 1, 2].map(j => tri[f * 3 + j]), p = v.map(q => { const i = c.local.get(q); return [c.uv[i * 2] * s + .5, c.uv[i * 2 + 1] * s + .5]; }), d = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]);
    if (d <= 0 || c.fn[f * 3] * c.normal[0] + c.fn[f * 3 + 1] * c.normal[1] + c.fn[f * 3 + 2] * c.normal[2] < FLAT) { if (c.fn[f * 3] || c.fn[f * 3 + 1] || c.fn[f * 3 + 2]) { out.push(f); continue; } keep.push(f); continue; }
    const mine = []; let clash = false; each(p, W, H, (i, inside) => { if (!inside) return; const o = owner[i]; if (o < 0) mine.push(i); else if (!v.some(q => tri[o * 3] === q || tri[o * 3 + 1] === q || tri[o * 3 + 2] === q)) clash = true; }); if (clash) { out.push(f); continue; } for (const i of mine) owner[i] = f; keep.push(f);
  }
  if (!keep.length) { keep.push(out.pop()); } c.faces = keep; return out;
}
// Pixel centres well inside a triangle.
function each(p, W, H, visit) {
  const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0]))), y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { let least = 9; for (let k = 0; k < 3; k++) { const a = p[k], b = p[(k + 1) % 3], ex = b[0] - a[0], ey = b[1] - a[1], e = (ex * (y + .5 - a[1]) - ey * (x + .5 - a[0])) / (Math.hypot(ex, ey) || 1); if (e < least) least = e; } visit(y * W + x, least > .12); }
}

// Fits real chart outlines together, not their boxes. Tries a tight scale first and loosens it until everything fits.
function pack(charts, tri, size, cell) {
  const G = size / cell, words = G >> 5; charts.sort((a, b) => b.w * b.h - a.w * a.h);
  // The first guess fills three quarters of the square, counting each chart's one-cell border.
  const need = s => charts.reduce((n, c) => n + c.flat * s * s + 1.2 * cell * (c.w + c.h) * s, 0); let scale = size / Math.sqrt(charts.reduce((n, c) => n + c.flat, 0)); while (need(scale) > .76 * size * size) scale *= .98;
  for (let go = 0; go < 60; go++, scale *= .97) { const occ = new Uint32Array(G * words); let used = 0, ok = true, low = 0; const hint = new Map();
    for (const c of charts) { const masks = [outline(c, tri, scale, cell, 0), outline(c, tri, scale, cell, 1)]; let spot = null; if (masks.every(m => m.W > G || m.H > G)) { ok = false; break; }
      const bin = `${Math.ceil(masks[0].W / 3)}x${Math.ceil(masks[0].H / 3)}`; for (const m of masks) { const s = fit(occ, m, G, words, hint.get(bin) || 0, spot?.y ?? G); if (s && (!spot || s.y < spot.y)) spot = { ...s, m }; } if (!spot) { ok = false; break; } hint.set(bin, Math.max(0, spot.y - 6));
      const { m, x, y } = spot, sh = x & 31, w0 = x >> 5; for (let r = 0; r < m.H; r++) for (let w = 0; w < m.words; w++) { const b = m.solid[r * m.words + w]; if (!b) continue; const o = (y + r) * words + w0 + w; occ[o] |= b << sh; if (sh && b >>> (32 - sh)) occ[o + 1] |= b >>> (32 - sh); } used += m.count; low = Math.max(low, y + m.H);
      const ox = (x + 1) * cell, oy = (y + 1) * cell, h = c.h * scale; c.place = m.turned ? (u, v) => [ox + h - v * scale, oy + u * scale] : (u, v) => [ox + u * scale, oy + v * scale]; }
    if (ok) return { scale, fill: used / (G * G) };
  } throw new Error('The texture atlas could not be packed');
}
function outline(c, tri, scale, cell, turned) {
  const k = scale / cell, cw = c.w * k, ch = c.h * k, W = Math.ceil(turned ? ch : cw) + 3, H = Math.ceil(turned ? cw : ch) + 3, words = (W + 31) >> 5, solid = new Uint32Array(H * words), wide = new Uint32Array(H * words); let count = 0;
  const xy = new Float32Array(c.verts.length * 2); for (let i = 0; i < c.verts.length; i++) { const u = c.uv[i * 2] * k, v = c.uv[i * 2 + 1] * k; xy[i * 2] = (turned ? ch - v : u) + 1; xy[i * 2 + 1] = (turned ? u : v) + 1; }
  for (const f of c.faces) { const p = [0, 1, 2].map(j => { const i = c.local.get(tri[f * 3 + j]); return [xy[i * 2], xy[i * 2 + 1]]; }), x0 = Math.floor(Math.min(p[0][0], p[1][0], p[2][0])), x1 = Math.floor(Math.max(p[0][0], p[1][0], p[2][0])), y0 = Math.floor(Math.min(p[0][1], p[1][1], p[2][1])), y1 = Math.floor(Math.max(p[0][1], p[1][1], p[2][1])), big = (x1 - x0) * (y1 - y0) > 4;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { if (big) { let away = false; const w = Math.sign((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0])) || 1; for (let j = 0; j < 3 && !away; j++) { const a = p[j], b = p[(j + 1) % 3], ex = b[0] - a[0], ey = b[1] - a[1], e = w * (ex * (y + .5 - a[1]) - ey * (x + .5 - a[0])); away = e < -(Math.abs(ex) + Math.abs(ey)) * .5; } if (away) continue; } solid[y * words + (x >> 5)] |= 1 << (x & 31); } }
  const get = (x, y) => x >= 0 && y >= 0 && x < W && y < H && solid[y * words + (x >> 5)] >>> (x & 31) & 1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (get(x, y)) count++; if (get(x, y) || get(x - 1, y) || get(x + 1, y) || get(x, y - 1) || get(x, y + 1)) wide[y * words + (x >> 5)] |= 1 << (x & 31); }
  return { W, H, words, solid, wide, count, turned };
}
function fit(occ, m, G, words, from, best) {
  for (let y = from; y <= G - m.H && y < best; y++) next: for (let x = 0; x <= G - m.W; x++) { const sh = x & 31, w0 = x >> 5; for (let r = 0; r < m.H; r++) { const row = (y + r) * words + w0; for (let w = 0; w < m.words; w++) { const b = m.wide[r * m.words + w]; if (!b) continue; if (occ[row + w] & (b << sh) || sh && w0 + w + 1 < words && occ[row + w + 1] & (b >>> (32 - sh))) continue next; } } return { x, y }; } return null;
}

// Per-vertex tangents in the glTF convention (green points up the picture), for the split vertices unwrap made.
export function tangents(pos, normal, uv, index) {
  const n = uv.length / 2, T = new Float32Array(n * 3), B = new Float32Array(n * 3), out = new Float32Array(n * 4);
  for (let i = 0; i < index.length; i += 3) { const a = index[i], b = index[i + 1], c = index[i + 2], u1 = uv[b * 2] - uv[a * 2], v1 = uv[a * 2 + 1] - uv[b * 2 + 1], u2 = uv[c * 2] - uv[a * 2], v2 = uv[a * 2 + 1] - uv[c * 2 + 1], d = u1 * v2 - u2 * v1; if (Math.abs(d) < 1e-14) continue; const s = Math.sign(d); const t = [0, 0, 0], q = [0, 0, 0]; for (let k = 0; k < 3; k++) { const e1 = pos[b * 3 + k] - pos[a * 3 + k], e2 = pos[c * 3 + k] - pos[a * 3 + k]; t[k] = s * (e1 * v2 - e2 * v1); q[k] = s * (e2 * u1 - e1 * u2); } const lt = Math.hypot(...t) || 1, lq = Math.hypot(...q) || 1;
    for (const [x, y, z] of [[a, b, c], [b, c, a], [c, a, b]]) { let dot = 0, l1 = 0, l2 = 0; for (let k = 0; k < 3; k++) { const e = pos[y * 3 + k] - pos[x * 3 + k], f = pos[z * 3 + k] - pos[x * 3 + k]; dot += e * f; l1 += e * e; l2 += f * f; } const w = Math.acos(Math.min(1, Math.max(-1, dot / (Math.sqrt(l1 * l2) || 1)))); for (let k = 0; k < 3; k++) { T[x * 3 + k] += t[k] / lt * w; B[x * 3 + k] += q[k] / lq * w; } } }
  for (let i = 0; i < n; i++) { const N = [normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]], t = [T[i * 3], T[i * 3 + 1], T[i * 3 + 2]], d = t[0] * N[0] + t[1] * N[1] + t[2] * N[2]; for (let k = 0; k < 3; k++) t[k] -= N[k] * d; let l = Math.hypot(...t); if (l < 1e-9) { const a = Math.abs(N[0]) < .9 ? [1, 0, 0] : [0, 1, 0], e = a[0] * N[0] + a[1] * N[1]; for (let k = 0; k < 3; k++) t[k] = a[k] - N[k] * e; l = Math.hypot(...t) || 1; } for (let k = 0; k < 3; k++) out[i * 4 + k] = t[k] / l; const c = [N[1] * t[2] - N[2] * t[1], N[2] * t[0] - N[0] * t[2], N[0] * t[1] - N[1] * t[0]]; out[i * 4 + 3] = c[0] * B[i * 3] + c[1] * B[i * 3 + 1] + c[2] * B[i * 3 + 2] < 0 ? -1 : 1; }
  return out;
}
