// From one creature to the next without hiding it. Both are drawn, each in its own paint, and share one moving surface:
// every corner of the new one starts at its nearest point on the old one, and every corner of the old one ends at its
// nearest point on the new one. So a new tail grows out of the body, an old wing shrinks back into it, and colours fade.
const CELLS = 60;

// A quick index of a surface: for any place in space, a corner of the surface close to it.
export class Surface {
  // group: which limb every corner belongs to (0 = trunk), so a leg is only ever matched with the same leg.
  constructor(pos, tri, group = null) {
    this.pos = pos; this.tri = tri; this.group = group; const n = pos.length / 3, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < pos.length; i++) { const k = i % 3, v = pos[i]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
    const h = this.h = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / CELLS || 1; this.lo = lo.map(v => v - h); const S = this.S = hi.map((v, k) => Math.ceil((v - this.lo[k]) / h) + 2), size = S[0] * S[1] * S[2], cell = new Int32Array(n), start = this.start = new Int32Array(size + 1), list = this.list = new Int32Array(n);
    for (let i = 0; i < n; i++) { const c = cell[i] = this.cell(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); start[c + 1]++; } for (let c = 0; c < size; c++) start[c + 1] += start[c]; const at = start.slice(0, size); for (let i = 0; i < n; i++) list[at[cell[i]]++] = i;
    // Every empty cell learns its nearest full one, spreading outwards in two sweeps.
    const near = this.near = new Int32Array(size).fill(-1), X = S[0], Y = S[1], Z = S[2], far = new Float32Array(size).fill(9e9), from = new Int16Array(size * 3); for (let z = 0, c = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, c++) if (start[c + 1] > start[c]) { near[c] = c; far[c] = 0; from[c * 3] = x; from[c * 3 + 1] = y; from[c * 3 + 2] = z; }
    const look = (c, x, y, z, d) => { if (near[d] < 0) return; const a = x - from[d * 3], b = y - from[d * 3 + 1], e = z - from[d * 3 + 2], q = a * a + b * b + e * e; if (q < far[c]) { far[c] = q; near[c] = near[d]; from[c * 3] = from[d * 3]; from[c * 3 + 1] = from[d * 3 + 1]; from[c * 3 + 2] = from[d * 3 + 2]; } };
    for (let go = 0; go < 2; go++) {
      for (let z = 0, c = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, c++) { if (!far[c]) continue; if (x) look(c, x, y, z, c - 1); if (y) look(c, x, y, z, c - X); if (z) look(c, x, y, z, c - X * Y); }
      for (let z = Z - 1, c = size - 1; z >= 0; z--) for (let y = Y - 1; y >= 0; y--) for (let x = X - 1; x >= 0; x--, c--) { if (!far[c]) continue; if (x < X - 1) look(c, x, y, z, c + 1); if (y < Y - 1) look(c, x, y, z, c + X); if (z < Z - 1) look(c, x, y, z, c + X * Y); }
    }
    // For the exact place: the triangles round every corner.
    const m = this.first = new Int32Array(n + 1); for (let t = 0; t < tri.length; t++) m[tri[t] + 1]++; for (let i = 0; i < n; i++) m[i + 1] += m[i]; const put = m.slice(0, n), around = this.around = new Int32Array(tri.length); for (let t = 0; t < tri.length; t++) around[put[tri[t]]++] = (t / 3) | 0;
  }
  cell(x, y, z) { const { lo, h, S } = this, c = (v, k) => { const q = ((v - lo[k]) / h) | 0; return q < 0 ? 0 : q >= S[k] ? S[k] - 1 : q; }; return (c(z, 2) * S[1] + c(y, 1)) * S[0] + c(x, 0); }
  corner(x, y, z, hint = -1, mine = -1) {
    const { pos: P, start, list, S } = this, G = mine < 0 ? null : this.group, c0 = this.near[this.cell(x, y, z)]; let best = -1, d = 9e9; if (hint >= 0) for (let i = hint; i < hint + 2 && i * 3 < P.length; i++) if (!G || G[i] === mine) { const o = i * 3, q = (P[o] - x) ** 2 + (P[o + 1] - y) ** 2 + (P[o + 2] - z) ** 2; if (q < 1e-12) return i; if (q < d) { d = q; best = i; } }
    const X = S[0], XY = X * S[1], last = start.length - 1; for (let dz = -XY; dz <= XY; dz += XY) for (let dy = -X; dy <= X; dy += X) { const c = c0 + dz + dy; if (c < 1 || c + 2 > last) continue; for (let k = start[c - 1], e = start[c + 2]; k < e; k++) { const i = list[k]; if (G && G[i] !== mine) continue; const o = i * 3, a = P[o] - x, b = P[o + 1] - y, f = P[o + 2] - z, q = a * a + b * b + f * f; if (q < d) { d = q; best = i; } } }
    if (best < 0 && G) for (let i = 0; i < G.length; i++) if (G[i] === mine) { const o = i * 3, q = (P[o] - x) ** 2 + (P[o + 1] - y) ** 2 + (P[o + 2] - z) ** 2; if (q < d) { d = q; best = i; } }
    return best >= 0 ? best : mine < 0 ? 0 : this.corner(x, y, z);
  }
  // For each given corner: the triangle of this surface it sits on and where in it. -> { tri, u, v }
  // lock: that many corners in a row (a lock of hair) go to one place together. Pauses now and then, for whoever is waiting.
  *match(points, group = null, lock = 1) {
    const n = points.length / 3, P = this.pos, T = this.tri, r = { tri: new Int32Array(n * 3), u: new Float32Array(n), v: new Float32Array(n)}; let hint = -1;
    for (let i = 0; i < n; i++) {
      if (i % (3000 * lock) === 2999) yield; const o = i * 3; if (i % lock) { r.tri.copyWithin(o, o - 3, o); r.u[i] = r.u[i - 1]; r.v[i] = r.v[i - 1]; continue; } const x = points[o], y = points[o + 1], z = points[o + 2], k = hint = this.corner(x, y, z, hint, group && this.group ? group[i] : -1); let best = 9e9, A = k, B = k, C = k, U = 0, V = 0;
      for (let q = this.first[k]; q < this.first[k + 1]; q++) {
        const t = this.around[q] * 3, a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, e0 = P[b] - P[a], e1 = P[b + 1] - P[a + 1], e2 = P[b + 2] - P[a + 2], f0 = P[c] - P[a], f1 = P[c + 1] - P[a + 1], f2 = P[c + 2] - P[a + 2], g0 = x - P[a], g1 = y - P[a + 1], g2 = z - P[a + 2];
        const ee = e0 * e0 + e1 * e1 + e2 * e2, ef = e0 * f0 + e1 * f1 + e2 * f2, ff = f0 * f0 + f1 * f1 + f2 * f2, eg = e0 * g0 + e1 * g1 + e2 * g2, fg = f0 * g0 + f1 * g1 + f2 * g2, D = ee * ff - ef * ef; let u = D > 1e-18 ? (ff * eg - ef * fg) / D : 0, v = D > 1e-18 ? (ee * fg - ef * eg) / D : 0;
        if (u < 0) u = 0; if (v < 0) v = 0; const s = u + v; if (s > 1) { u /= s; v /= s; } const d0 = g0 - e0 * u - f0 * v, d1 = g1 - e1 * u - f1 * v, d2 = g2 - e2 * u - f2 * v, d = d0 * d0 + d1 * d1 + d2 * d2; if (d < best) { best = d; A = T[t]; B = T[t + 1]; C = T[t + 2]; U = u; V = v; }
      }
      r.tri[o] = A; r.tri[o + 1] = B; r.tri[o + 2] = C; r.u[i] = U; r.v[i] = V;
    }
    return r;
  }
}

// Writes the corners `pos`, moved towards their matched places on `other` (both as posed now). k = 0: untouched, 1: there.
// own: how much of a corner belongs to a limb that grows by itself and is left alone here.
export function towards(out, pos, m, other, full, own = null) {
  const { tri: T, u: U, v: V } = m; let k = full, j = 1 - k; for (let i = 0, o = 0; o < pos.length; i++, o += 3) { if (own) { k = full * (1 - own[i]); j = 1 - k; } const a = T[o] * 3, b = T[o + 1] * 3, c = T[o + 2] * 3, u = U[i] * k, v = V[i] * k, w = k - u - v; out[o] = pos[o] * j + other[a] * w + other[b] * u + other[c] * v; out[o + 1] = pos[o + 1] * j + other[a + 1] * w + other[b + 1] * u + other[c + 1] * v; out[o + 2] = pos[o + 2] * j + other[a + 2] * w + other[b + 2] * u + other[c + 2] * v; }
}
// Triangles that would be torn wide open on the way, because their corners go to different places: hidden for as long as they are.
// lists: the triangle lists a mesh is drawn from. -> per list, five numbers for each such triangle: place, corners, widest allowed
function torn(pos, lists, m, other, big) {
  const q = new Float32Array(pos.length); towards(q, pos, m, other, 1); return lists.map(tri => { const out = []; for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], c = tri[t + 2], l = wide(q, a, b, c); if (l < big * big) continue; const most = Math.max(big * big, 6 * wide(pos, a, b, c)); if (l > most) out.push(t, a, b, c, most); } return Float64Array.from(out); });
}
const wide = (P, a, b, c) => { a *= 3; b *= 3; c *= 3; const x = (i, j) => (P[i] - P[j]) ** 2 + (P[i + 1] - P[j + 1]) ** 2 + (P[i + 2] - P[j + 2]) ** 2; return Math.max(x(a, b), x(b, c), x(c, a)); };
// P: the corners as they are now, or nothing to show every triangle again.
export function hide(lists, found, P) { found.forEach((f, k) => { const tri = lists[k]; for (let i = 0; i < f.length; i += 5) { const t = f[i], a = f[i + 1], b = f[i + 2], c = f[i + 3], on = !P || wide(P, a, b, c) <= f[i + 4]; tri[t + 1] = on ? b : a; tri[t + 2] = on ? c : a; } }); }

// All the slow work of one change, for plain data in and plain data out: in a worker on the page, in slices anywhere else.
// surfaces: [{ pos, tri, group }], items: [{ pos, laid, group, lock, on, lists, big }] -> [{ tri, u, v, torn }]
export function* matching({ surfaces, items }) {
  const made = [], out = []; for (const i of items) { const s = surfaces[i.on]; if (!made[i.on]) { made[i.on] = new Surface(s.pos, s.tri, s.group); yield; } const m = yield* made[i.on].match(i.laid, i.group, i.lock); m.torn = i.lists ? torn(i.pos, i.lists, m, s.pos, i.big) : []; out.push(m); yield; } return out;
}
// Same corners in the same places: only the paint differs, so nothing has to move.
export function sameShape(a, b) { if (!a || !b) return a === b; if (a.pos.length !== b.pos.length || a.tri.length !== b.tri.length) return false; for (let i = 0; i < a.pos.length; i += 3 * 17 + 1) if (Math.abs(a.pos[i] - b.pos[i]) > 1e-5) return false; return true; }

// One picture into the other. Where only one of them covers a point it stays solid, so nothing turns to mist on its way in or out.
export function mix(to, from, n, k) {
  const q = Math.round(256 * Math.min(1, Math.max(0, k))), p = 256 - q; for (let i = 0; i < n; i++) { const a = from[i], b = to[i]; if (a === b || !a) continue; if (!b) { to[i] = a; continue; } to[i] = ((((a & 0xff00ff) * p + (b & 0xff00ff) * q) >>> 8) & 0xff00ff) | ((((a >>> 8) & 0xff00ff) * p + ((b >>> 8) & 0xff00ff) * q) & 0xff00ff00); }
}
// A softer outline for a picture drawn without smoothing: points at the edge let a little of the background through.
export function feather(C, W, H) { for (let y = 1; y < H - 1; y++) for (let i = y * W + 1, e = i + W - 2; i < e; i++) { const c = C[i]; if (!c) continue; const n = (C[i - 1] === 0) + (C[i + 1] === 0) + (C[i - W] === 0) + (C[i + W] === 0); if (n) C[i] = (c & 0xffffff | ((c >>> 24) * [1, .72, .45, .28, .15][n]) << 24) >>> 0; } }
