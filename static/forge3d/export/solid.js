// One printable solid from a pile of overlapping surfaces: measure distances on a fine grid, flood from outside to learn what is
// inside, thicken what is too thin, then draw a single closed surface around it. Millimetres, Z up. Runs in a worker or in Node.
import { strand } from './curve.js';

// surfaces: [{ pos, tri, sheet }] in body units; sheet means a surface with no thickness of its own.
export function solid({ surfaces, locks = [], longest = 160, voxel = .4, wall = 1.2, most = 30e6, grounded = true }, say = () => {}) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const s of surfaces) for (let i = 0; i < s.pos.length; i++) { const k = i % 3; if (s.pos[i] < lo[k]) lo[k] = s.pos[i]; if (s.pos[i] > hi[k]) hi[k] = s.pos[i]; }
  const mm = longest / Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), pad = 2.4, hair = locks.length ? tufts(locks, mm) : null; if (hair) for (let i = 0; i < hair.pos.length; i++) { const k = i % 3, v = hair.pos[i] / mm; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; } let n; for (;; voxel *= 1.06) { n = [0, 1, 2].map(k => Math.ceil(((hi[k] - lo[k]) * mm + pad * 2) / voxel) + 1); if (n[0] * n[1] * n[2] <= most) break; }
  const G = { h: voxel, nx: n[0], ny: n[1], nz: n[2], o: lo.map(v => v * mm - pad), band: voxel * 2.2 }, size = n[0] * n[1] * n[2]; G.D = new Float32Array(size).fill(G.band); G.S = new Int8Array(size);
  const scaled = a => { const b = new Float32Array(a.length); for (let i = 0; i < a.length; i++) b[i] = a[i] * mm; return b; }, whole = [], sheets = []; for (const s of surfaces) (s.sheet ? sheets : whole).push({ pos: scaled(s.pos), tri: s.tri });
  if (hair) whole.push(hair); say('Measuring the solid'); for (const m of whole) splat(G, m);
  flood(G, voxel * 1.3, votes(G, whole)); say('Thickening thin places'); const T = new Float32Array(size).fill(G.band); for (const m of whole) thicken(G, T, m, wall); for (const m of sheets) spread(G, T, m, () => wall / 2);
  // Join everything, then level the soles so the figure stands.
  const F = G.D; for (let i = 0; i < size; i++) { const d = G.S[i] > 0 ? F[i] : -F[i]; F[i] = Math.min(d, T[i]); } const linked = join(F, G, wall); polish(F, T, G);
  let base = Infinity; for (let y = 0; y < G.ny && base === Infinity; y++) for (let z = 0; z < G.nz && base === Infinity; z++) for (let x = 0; x < G.nx; x++) if (F[x + G.nx * (y + G.ny * z)] < 0) { base = y; break; }
  const floor = G.o[1] + base * voxel + (grounded ? .9 : 0); let contact = 0; if (grounded) for (let y = 0; y < G.ny; y++) { const g = floor - (G.o[1] + y * voxel); if (g < -G.band) break; for (let z = 0; z < G.nz; z++) for (let x = 0; x < G.nx; x++) { const i = x + G.nx * (y + G.ny * z); if (g <= 0 && g > -voxel && F[i] < 0) contact += voxel * voxel; if (g > F[i]) F[i] = g; } }
  // Nothing may touch the edge of the grid, or the skin would be cut open there.
  for (let z = 0, i = 0; z < G.nz; z++) for (let y = 0; y < G.ny; y++) for (let x = 0; x < G.nx; x++, i++) if (!x || !y || !z || x === G.nx - 1 || y === G.ny - 1 || z === G.nz - 1) F[i] = Math.max(F[i], voxel * .3);
  say('Drawing one closed skin'); const mesh = march(F, G), kept = shells(mesh); const p = kept.pos; let y0 = Infinity; for (let i = 1; i < p.length; i += 3) y0 = Math.min(y0, p[i]);
  for (let i = 0; i < p.length; i += 3) { const y = p[i + 1]; p[i + 1] = -p[i + 2]; p[i + 2] = y - y0; } return { ...kept, mm, low: y0 / mm, voxel, contact, linked, grid: n };
}

function box(G, p, a, b, c, r) { const q = []; for (let k = 0; k < 3; k++) { const n = [G.nx, G.ny, G.nz][k]; q.push(Math.max(0, Math.ceil((Math.min(p[a + k], p[b + k], p[c + k]) - r - G.o[k]) / G.h)), Math.min(n - 1, Math.floor((Math.max(p[a + k], p[b + k], p[c + k]) + r - G.o[k]) / G.h))); } return q; }
// Squared distance from a point to a triangle (Ericson). Leaves the nearest point in NEAR.
const NEAR = new Float64Array(3);
function away(p, a, b, c, x, y, z) {
  const ax = p[a], ay = p[a + 1], az = p[a + 2], ux = p[b] - ax, uy = p[b + 1] - ay, uz = p[b + 2] - az, vx = p[c] - ax, vy = p[c + 1] - ay, vz = p[c + 2] - az, wx = x - ax, wy = y - ay, wz = z - az, d1 = ux * wx + uy * wy + uz * wz, d2 = vx * wx + vy * wy + vz * wz; let s = 0, t = 0;
  if (!(d1 <= 0 && d2 <= 0)) { const bx = wx - ux, by = wy - uy, bz = wz - uz, d3 = ux * bx + uy * by + uz * bz, d4 = vx * bx + vy * by + vz * bz; if (d3 >= 0 && d4 <= d3) s = 1; else { const C = d1 * d4 - d3 * d2; if (C <= 0 && d1 >= 0 && d3 <= 0) s = d1 / (d1 - d3 || 1); else { const cx = wx - vx, cy = wy - vy, cz = wz - vz, d5 = ux * cx + uy * cy + uz * cz, d6 = vx * cx + vy * cy + vz * cz; if (d6 >= 0 && d5 <= d6) t = 1; else { const B = d5 * d2 - d1 * d6; if (B <= 0 && d2 >= 0 && d6 <= 0) t = d2 / (d2 - d6 || 1); else { const A = d3 * d6 - d5 * d4; if (A <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { t = (d4 - d3) / (d4 - d3 + d5 - d6 || 1); s = 1 - t; } else { const q = 1 / (A + B + C || 1); s = B * q; t = C * q; } } } } } }
  NEAR[0] = ax + ux * s + vx * t; NEAR[1] = ay + uy * s + vy * t; NEAR[2] = az + uz * s + vz * t; return (x - NEAR[0]) ** 2 + (y - NEAR[1]) ** 2 + (z - NEAR[2]) ** 2;
}
function normal(p, a, b, c) { const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z); return l < 1e-12 ? null : [x / l, y / l, z / l]; }
function splat(G, { pos: p, tri }) {
  const { D, S, h, nx, ny, o } = G, R = G.band;
  for (let t = 0; t < tri.length; t += 3) { const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3, N = normal(p, a, b, c); if (!N) continue; const [x0, x1, y0, y1, z0, z1] = box(G, p, a, b, c, R);
    for (let z = z0; z <= z1; z++) { const Z = o[2] + z * h; for (let y = y0; y <= y1; y++) { const Y = o[1] + y * h; let i = x0 + nx * (y + ny * z); for (let x = x0; x <= x1; x++, i++) { const X = o[0] + x * h, f = (X - p[a]) * N[0] + (Y - p[a + 1]) * N[1] + (Z - p[a + 2]) * N[2]; if (Math.abs(f) > D[i] + 1e-4) continue; const d = Math.sqrt(away(p, a, b, c, X, Y, Z)); if (d >= R) continue;
      // Where two triangles are equally near, the one seen more squarely decides which side this is.
      if (d < D[i] - 1e-4) { D[i] = d; S[i] = f >= 0 ? 1 : -1; } else if (d < D[i] + 1e-4 && (f >= 0 ? 1 : -1) !== S[i] && Math.abs(f) > d * .72) S[i] = f >= 0 ? 1 : -1; } } } }
}
function spread(G, T, { pos: p, tri }, radius) {
  const { h, nx, ny, o } = G; for (let t = 0; t < tri.length; t += 3) { const r = radius(t); if (r <= 0) continue; const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3, [x0, x1, y0, y1, z0, z1] = box(G, p, a, b, c, r + G.band); for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) { let i = x0 + nx * (y + ny * z); for (let x = x0; x <= x1; x++, i++) { const d = Math.sqrt(away(p, a, b, c, o[0] + x * h, o[1] + y * h, o[2] + z * h)) - r; if (d < T[i]) T[i] = d; } } }
}
// Counts, along each of the three axes, how many surfaces have been entered and not left. Two axes out of three settle it, so a hole
// in a surface cannot hollow out the body.
function votes(G, list) {
  const { h, o } = G, n = [G.nx, G.ny, G.nz], step = [1, G.nx, G.nx * G.ny], out = new Uint8Array(G.D.length);
  for (let A = 0; A < 3; A++) { const B = (A + 1) % 3, C = (A + 2) % 3, head = new Int32Array(n[B] * n[C]).fill(-1), next = [], deep = [], way = [];
    for (const { pos: p, tri } of list) for (let t = 0; t < tri.length; t += 3) { const q = [0, 1, 2].map(k => { const v = tri[t + k] * 3; return [(p[v + B] - o[B]) / h - 1.13e-4, (p[v + C] - o[C]) / h - 2.71e-4, (p[v + A] - o[A]) / h]; }), [a, b, c] = q, w = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(w) < 1e-12) continue;
      const u0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))), u1 = Math.min(n[B] - 1, Math.floor(Math.max(a[0], b[0], c[0]))), v0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))), v1 = Math.min(n[C] - 1, Math.floor(Math.max(a[1], b[1], c[1])));
      for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { const x = ((b[0] - u) * (c[1] - v) - (b[1] - v) * (c[0] - u)) / w, y = ((c[0] - u) * (a[1] - v) - (c[1] - v) * (a[0] - u)) / w, z = 1 - x - y; if (x < 0 || y < 0 || z < 0) continue; const k = u + n[B] * v; next.push(head[k]); head[k] = next.length - 1; deep.push(x * a[2] + y * b[2] + z * c[2]); way.push(w > 0 ? -1 : 1); } }
    for (let v = 0; v < n[C]; v++) for (let u = 0; u < n[B]; u++) { const hits = []; for (let e = head[u + n[B] * v]; e >= 0; e = next[e]) hits.push(e); if (!hits.length) continue; hits.sort((x, y) => deep[x] - deep[y]); let k = 0, w = 0; for (let a = 0; a < n[A]; a++) { while (k < hits.length && deep[hits[k]] <= a) w += way[hits[k++]]; if (w > 0) out[a * step[A] + u * step[B] + v * step[C]]++; } }
  } return out;
}
// A piece that floats free (a wing drawn just off the back, a gap between two tail rings) would print as a loose part. Each one gets a
// short rod to its nearest neighbour, until everything is one piece. Crumbs are left alone and dropped later.
function join(F, { nx, ny, nz, h }, wall) {
  const n = F.length, step = [1, -1, nx, -nx, nx * ny, -nx * ny], xyz = i => [i % nx, Math.floor(i / nx) % ny, Math.floor(i / (nx * ny))], free = (i, k) => { const x = i % nx, y = Math.floor(i / nx) % ny; return k === 0 ? x < nx - 1 : k === 1 ? x > 0 : k === 2 ? y < ny - 1 : k === 3 ? y > 0 : k === 4 ? i < n - nx * ny : i >= nx * ny; };
  let rods = 0; for (let round = 0; round < 24; round++) {
    const name = new Int32Array(n), list = [null]; for (let i = 0; i < n; i++) { if (F[i] >= 0 || name[i]) continue; const id = list.length, cells = [i]; name[i] = id; for (let c = 0; c < cells.length; c++) for (let k = 0; k < 6; k++) { const j = cells[c] + step[k]; if (free(cells[c], k) && F[j] < 0 && !name[j]) { name[j] = id; cells.push(j); } } list.push(cells); }
    const big = list.slice(1).sort((a, b) => b.length - a.length), loose = big.slice(1).filter(c => c.length > big[0].length * .001).pop(); if (!loose) return rods;
    const enough = big[0].length * .001, own = name[loose[0]], from = new Int32Array(n).fill(-1), queue = Int32Array.from({ length: n }, () => 0); let head = 0, tail = 0, hit = -1; for (const i of loose) { from[i] = i; queue[tail++] = i; }
    while (head < tail && hit < 0) { const i = queue[head++]; for (let k = 0; k < 6; k++) { const j = i + step[k]; if (!free(i, k) || from[j] >= 0) continue; from[j] = from[i]; if (name[j] && name[j] !== own && list[name[j]].length > enough) { hit = j; break; } queue[tail++] = j; } } if (hit < 0) return rods;
    // The rod reaches a little into both sides so that it holds.
    let a = xyz(from[hit]), b = xyz(hit); const l = Math.hypot(...a.map((v, k) => b[k] - v)) || 1, u = a.map((v, k) => (b[k] - v) / l), deep = wall / h; a = a.map((v, k) => v - u[k] * deep); b = b.map((v, k) => v + u[k] * deep); const L = l + 2 * deep, r = wall * 1.1 / h, pad = r + 3, N = [nx, ny, nz], lo = a.map((v, k) => Math.max(0, Math.floor(Math.min(v, b[k]) - pad))), hi = a.map((v, k) => Math.min(N[k] - 1, Math.ceil(Math.max(v, b[k]) + pad)));
    for (let z = lo[2]; z <= hi[2]; z++) for (let y = lo[1]; y <= hi[1]; y++) for (let x = lo[0]; x <= hi[0]; x++) { const w = [x - a[0], y - a[1], z - a[2]], t = Math.min(L, Math.max(0, w[0] * u[0] + w[1] * u[1] + w[2] * u[2])), d = (Math.hypot(w[0] - u[0] * t, w[1] - u[1] * t, w[2] - u[2] * t) - r) * h, i = x + nx * (y + ny * z); if (d < F[i]) F[i] = d; } rods++;
  } return rods;
}
// One gentle blur near the surface takes out the steps of the grid.
function polish(F, T, { nx, ny, nz, band }) { const s = [1, nx, nx * ny]; for (const d of s) { T.set(F); for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) { let i = 1 + nx * (y + ny * z); for (let x = 1; x < nx - 1; x++, i++) if (T[i] < band && T[i] > -band) F[i] = .25 * T[i - d] + .5 * T[i] + .25 * T[i + d]; } } }
// S becomes 1 outside and -1 inside. Small gaps between pieces do not let the outside in.
function flood(G, seal, vote) {
  const { D, S, nx, ny, nz } = G, n = D.length, out = new Uint8Array(n), step = [1, -1, nx, -nx, nx * ny, -nx * ny]; let q = new Int32Array(1 << 20), head = 0, tail = 0, held = 0; const push = i => { if (held === q.length) { const b = new Int32Array(q.length * 2); for (let k = 0; k < held; k++) b[k] = q[(head + k) % q.length]; q = b; head = 0; tail = held; } q[tail] = i; tail = (tail + 1) % q.length; held++; }, pop = () => { const i = q[head]; head = (head + 1) % q.length; held--; return i; };
  const inside = (i, k) => { const x = i % nx, y = Math.floor(i / nx) % ny, z = Math.floor(i / (nx * ny)); return k === 0 ? x < nx - 1 : k === 1 ? x > 0 : k === 2 ? y < ny - 1 : k === 3 ? y > 0 : k === 4 ? z < nz - 1 : z > 0; };
  out[0] = 1; push(0); while (held) { const i = pop(); for (let k = 0; k < 6; k++) { const j = i + step[k]; if (inside(i, k) && !out[j] && D[j] > seal && vote[j] < 2) { out[j] = 1; push(j); } } }
  let edge = []; for (let i = 0; i < n; i++) if (out[i] && D[i] <= seal + G.h * 1.01) edge.push(i); for (let r = 0; r < Math.ceil(seal / G.h) + 1; r++) { const next = []; for (const i of edge) for (let k = 0; k < 6; k++) { const j = i + step[k]; if (inside(i, k) && !out[j] && S[j] > 0) { out[j] = 1; next.push(j); } } edge = next; }
  for (let i = 0; i < n; i++) S[i] = out[i] ? 1 : -1;
}
// Walks inwards from every triangle; where it comes out again too soon, that place needs more material.
function thicken(G, T, m, wall) { const { pos: p, tri } = m, { S, h, nx, ny, nz, o } = G, at = (x, y, z) => { x = Math.round((x - o[0]) / h); y = Math.round((y - o[1]) / h); z = Math.round((z - o[2]) / h); return x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? 1 : S[x + nx * (y + ny * z)]; };
  spread(G, T, m, t => { const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3, N = normal(p, a, b, c); if (!N) return 0; const q = [0, 1, 2].map(k => (p[a + k] + p[b + k] + p[c + k]) / 3); if (at(q[0] + N[0] * h * 1.5, q[1] + N[1] * h * 1.5, q[2] + N[2] * h * 1.5) < 0) return 0; for (let s = h * .75; s < wall; s += h * .5) if (at(q[0] - N[0] * s, q[1] - N[1] * s, q[2] - N[2] * s) > 0) return (wall - Math.max(0, s - h * .5)) / 2; return 0; }); }

// Hair as a sculptor would cut it: thick pointed locks lying over each other, rooted in the body.
function tufts(locks, mm) {
  const R = 6, S = 4, per = R * S + 2, pos = new Float32Array(locks.length * per * 3), tri = new Uint32Array(locks.length * (R * 2 * S) * 3); let v = 0, t = 0;
  for (const r of locks) { const base = v, half = r.width * mm, thick = Math.max(.45, half * .42), long = r.len * (.95 + .35 * r.rnd[0]), at = f => { const q = strand(r.n, r.d, long, Math.max(0, f), r.rnd), up = .62 * (q[0] * r.n[0] + q[1] * r.n[1] + q[2] * r.n[2]); return [0, 1, 2].map(k => (r.p[k] + q[k] - r.n[k] * up) * mm - (f <= 0 ? r.n[k] * .9 : -r.n[k] * .15)); };
    const put = q => { pos.set(q, v * 3); return v++; }; put(at(-1)); for (let s = 0; s < S; s++) { const f = [0, .3, .62, .86][s], c = at(f), a = at(f + .08), T = a.map((x, k) => x - at(f - .08 < 0 ? 0 : f - .08)[k]), l = Math.hypot(...T) || 1, d = T.map(x => x / l); let e = [d[1] * r.n[2] - d[2] * r.n[1], d[2] * r.n[0] - d[0] * r.n[2], d[0] * r.n[1] - d[1] * r.n[0]]; const m = Math.hypot(...e) || 1; e = e.map(x => x / m); const u = [e[1] * d[2] - e[2] * d[1], e[2] * d[0] - e[0] * d[2], e[0] * d[1] - e[1] * d[0]], w = [.75, 1, .78, .42][s]; for (let j = 0; j < R; j++) { const q = j / R * Math.PI * 2, x = Math.cos(q) * half * w, y = Math.sin(q) * thick * Math.max(.6, w); put(c.map((o, k) => o + e[k] * x + u[k] * y)); } } put(at(1));
    const ring = (s, j) => base + 1 + s * R + j % R; for (let j = 0; j < R; j++) { tri.set([base, ring(0, j + 1), ring(0, j)], t); t += 3; for (let s = 1; s < S; s++) { tri.set([ring(s - 1, j), ring(s - 1, j + 1), ring(s, j), ring(s - 1, j + 1), ring(s, j + 1), ring(s, j)], t); t += 6; } tri.set([ring(S - 1, j), ring(S - 1, j + 1), v - 1], t); t += 3; } }
  return { pos, tri: tri.subarray(0, t) };
}

// Marching cubes with a table worked out here instead of copied. On every shared face both neighbours pair the crossings the same
// way, and no inner edge ever lies in a face, so the result is always closed and never touches itself along an edge.
const EDGES = [], AT = {}; for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) { AT[`${a},${a | bit}`] = AT[`${a | bit},${a}`] = EDGES.length; EDGES.push([a, a | bit]); }
const FACES = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]], ON = EDGES.map(([a, b]) => FACES.reduce((s, f, i) => s | (f.includes(a) && f.includes(b) ? 1 << i : 0), 0));
const TABLE = Array.from({ length: 256 }, (_, mask) => {
  const next = {}; for (const f of FACES) for (let k = 0; k < 4; k++) { const a = f[k], b = f[(k + 1) % 4]; if (mask >> a & 1 || !(mask >> b & 1)) continue; let j = k + 1; while (mask >> f[(j + 1) % 4] & 1) j++; next[AT[`${f[j % 4]},${f[(j + 1) % 4]}`]] = AT[`${a},${b}`]; }
  const loops = []; while (Object.keys(next).length) { const first = +Object.keys(next)[0], loop = []; let e = first; do { loop.push(e); const n = next[e]; delete next[e]; e = n; } while (e !== first); loops.push(loop.reverse()); }
  return loops.map(loop => { const n = loop.length; if (n === 3) return { tri: loop }; for (let r = 0; r < n; r++) { let ok = true; for (let k = 2; k < n - 1; k++) if (ON[loop[r]] & ON[loop[(r + k) % n]]) ok = false; if (ok) { const tri = []; for (let k = 1; k < n - 1; k++) tri.push(loop[r], loop[(r + k) % n], loop[(r + k + 1) % n]); return { tri }; } } return { ring: loop }; });
});
export function march(F, { nx, ny, nz, h, o }) {
  const pos = [], tri = [], layer = () => [new Int32Array(nx * ny).fill(-1), new Int32Array(nx * ny).fill(-1), new Int32Array(nx * ny).fill(-1)]; let low = layer(), high = layer(); const sz = nx * ny, id = new Int32Array(12), V = new Float32Array(8);
  for (let z = 0; z < nz - 1; z++) { for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const c = x + nx * (y + ny * z); let mask = 0; for (let k = 0; k < 8; k++) { V[k] = F[c + (k & 1) + (k >> 1 & 1) * nx + (k >> 2) * sz]; if (V[k] < 0) mask |= 1 << k; } if (!mask || mask === 255) continue;
    for (let e = 0; e < 12; e++) { const [a, b] = EDGES[e]; if ((mask >> a & 1) === (mask >> b & 1)) continue; const axis = b - a === 1 ? 0 : b - a === 2 ? 1 : 2, L = a >> 2 ? high : low, at = x + (a & 1) + nx * (y + (a >> 1 & 1)); if (L[axis][at] < 0) { const t = Math.min(.95, Math.max(.05, V[a] / (V[a] - V[b]))), q = [x + (a & 1), y + (a >> 1 & 1), z + (a >> 2)]; q[axis] += t; L[axis][at] = pos.length / 3; pos.push(o[0] + q[0] * h, o[1] + q[1] * h, o[2] + q[2] * h); } id[e] = L[axis][at]; }
    for (const l of TABLE[mask]) { if (l.tri) for (const e of l.tri) tri.push(id[e]); else { const m = pos.length / 3, s = [0, 0, 0]; for (const e of l.ring) for (let k = 0; k < 3; k++) s[k] += pos[id[e] * 3 + k] / l.ring.length; pos.push(...s); l.ring.forEach((e, k) => tri.push(m, id[e], id[l.ring[(k + 1) % l.ring.length]])); } }
  } low = high; high = layer(); low[2].fill(-1); }
  return { pos: Float32Array.from(pos), tri: Uint32Array.from(tri) };
}
// Drops trapped bubbles and crumbs; keeps every piece worth printing.
function shells({ pos, tri }) {
  const up = new Int32Array(pos.length / 3).map((_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let t = 0; t < tri.length; t += 3) { const a = find(tri[t]); up[find(tri[t + 1])] = a; up[find(tri[t + 2])] = a; }
  const vol = new Map(); let total = 0; for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [tri[t] * 3, tri[t + 1] * 3, tri[t + 2] * 3], v = (pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c])) / 6, r = find(tri[t]); vol.set(r, (vol.get(r) || 0) + v); total += v; }
  const keep = new Set([...vol].filter(([, v]) => v > total * .002).map(([r]) => r)), T = [], map = new Int32Array(pos.length / 3).fill(-1), P = []; for (let t = 0; t < tri.length; t += 3) if (keep.has(find(tri[t]))) for (let k = 0; k < 3; k++) { const v = tri[t + k]; if (map[v] < 0) { map[v] = P.length / 3; P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } T.push(map[v]); }
  let volume = 0; for (const r of keep) volume += vol.get(r); return { pos: Float32Array.from(P), tri: Uint32Array.from(T), shells: keep.size, dropped: vol.size - keep.size, volume, volumes: [...keep].map(r => vol.get(r)).sort((a, b) => b - a) };
}
