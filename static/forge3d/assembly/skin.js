// One continuous skin from many parts. Each part becomes a distance field; fields melt together only around their sockets;
// the surface is extracted once per zone (fine for heads and feet) and then laid back onto the sculpted detail it came from.
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const C = new Float64Array(8);                       // closest point result: x y z, u v w, squared distance
function closest(P, a, b, c, px, py, pz) {
  const ax = P[a], ay = P[a + 1], az = P[a + 2], abx = P[b] - ax, aby = P[b + 1] - ay, abz = P[b + 2] - az, acx = P[c] - ax, acy = P[c + 1] - ay, acz = P[c + 2] - az, apx = px - ax, apy = py - ay, apz = pz - az; let u, v, w;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) { u = 1; v = w = 0; } else {
    const bpx = px - P[b], bpy = py - P[b + 1], bpz = pz - P[b + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { v = 1; u = w = 0; } else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3 || 1e-30); u = 1 - v; w = 0; } else {
        const cpx = px - P[c], cpy = py - P[c + 1], cpz = pz - P[c + 2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { w = 1; u = v = 0; } else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { w = d2 / (d2 - d6 || 1e-30); u = 1 - w; v = 0; } else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / ((d4 - d3) + (d5 - d6) || 1e-30); v = 1 - w; u = 0; } else { const k = 1 / (va + vb + vc || 1e-30); v = vb * k; w = vc * k; u = 1 - v - w; }
          }
        }
      }
    }
  }
  const x = ax + abx * v + acx * w, y = ay + aby * v + acy * w, z = az + abz * v + acz * w; C[0] = x; C[1] = y; C[2] = z; C[3] = u; C[4] = v; C[5] = w; return C[6] = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2;
}

// Signed distance to one part on the lattice, exact inside `reach`, clamped beyond it.
function field(m, h, reach, box) {
  const P = m.pos, N = m.normal, I = m.tri, lo = [0, 0, 0], hi = [0, 0, 0]; for (let k = 0; k < 3; k++) { lo[k] = Math.max(box.lo[k], Math.floor((m.lo[k] - reach) / h)); hi[k] = Math.min(box.hi[k], Math.ceil((m.hi[k] + reach) / h)); if (hi[k] <= lo[k]) return null; }
  const nx = hi[0] - lo[0] + 1, ny = hi[1] - lo[1] + 1, nz = hi[2] - lo[2] + 1, size = nx * ny * nz, D = new Float32Array(size).fill(1e9), T = new Int32Array(size).fill(-1); let front = [];
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, r = []; let out = false; for (let k = 0; k < 3; k++) { const mn = Math.min(P[a + k], P[b + k], P[c + k]), mx = Math.max(P[a + k], P[b + k], P[c + k]); r[k] = Math.max(lo[k], Math.floor(mn / h)); r[k + 3] = Math.min(hi[k], Math.ceil(mx / h)); if (r[k] > r[k + 3]) out = true; } if (out) continue;
    for (let z = r[2]; z <= r[5]; z++) for (let y = r[1]; y <= r[4]; y++) for (let x = r[0]; x <= r[3]; x++) { const q = (x - lo[0]) + nx * ((y - lo[1]) + ny * (z - lo[2])), d = closest(P, a, b, c, x * h, y * h, z * h); if (d < D[q]) { if (T[q] < 0) front.push(q); D[q] = d; T[q] = t; } }
  }
  if (!front.length) return null; const R2 = reach * reach, step = [1, -1, nx, -nx, nx * ny, -nx * ny];
  while (front.length) {
    const next = []; for (const q of front) { const t = T[q], a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, x = q % nx, y = Math.floor(q / nx) % ny, z = Math.floor(q / (nx * ny));
      for (let s = 0; s < 6; s++) { if (s === 0 && x === nx - 1 || s === 1 && !x || s === 2 && y === ny - 1 || s === 3 && !y || s === 4 && z === nz - 1 || s === 5 && !z) continue; const n = q + step[s]; if (T[n] === t) continue; const gain = Math.sqrt(D[q]) - h; if (gain > 0 && D[n] <= gain * gain) continue; const X = x + (s === 0) - (s === 1), Y = y + (s === 2) - (s === 3), Z = z + (s === 4) - (s === 5), d = closest(P, a, b, c, (X + lo[0]) * h, (Y + lo[1]) * h, (Z + lo[2]) * h); if (d < D[n] * .9999 && d < R2) { D[n] = d; T[n] = t; next.push(n); } } }
    front = next;
  }
  // Side: cells touching the skin ask its normal; every other connected region of space votes as one.
  const wall = h * .9, mark = new Int8Array(size); for (let z = 0, q = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, q++) {
    const t = T[q]; if (t < 0) { D[q] = reach; continue; } const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, px = (x + lo[0]) * h, py = (y + lo[1]) * h, pz = (z + lo[2]) * h, d = Math.sqrt(closest(P, a, b, c, px, py, pz)), u = C[3], v = C[4], w = C[5], s = (px - C[0]) * (N[a] * u + N[b] * v + N[c] * w) + (py - C[1]) * (N[a + 1] * u + N[b + 1] * v + N[c + 1] * w) + (pz - C[2]) * (N[a + 2] * u + N[b + 2] * v + N[c + 2] * w); mark[q] = d < wall ? 2 : 0; D[q] = (s < 0 ? -1 : 1) * Math.min(d, reach); }
  const stack = new Int32Array(size); for (let q0 = 0; q0 < size; q0++) { if (mark[q0]) continue; let n = 1, i = 0, vote = 0; stack[0] = q0; mark[q0] = 1; while (i < n) { const q = stack[i++], x = q % nx, y = Math.floor(q / nx) % ny, z = Math.floor(q / (nx * ny)); if (T[q] >= 0) vote += D[q] < 0 ? -1 : 1; if (x < nx - 1 && !mark[q + 1]) { mark[q + 1] = 1; stack[n++] = q + 1; } if (x && !mark[q - 1]) { mark[q - 1] = 1; stack[n++] = q - 1; } if (y < ny - 1 && !mark[q + nx]) { mark[q + nx] = 1; stack[n++] = q + nx; } if (y && !mark[q - nx]) { mark[q - nx] = 1; stack[n++] = q - nx; } if (z < nz - 1 && !mark[q + nx * ny]) { mark[q + nx * ny] = 1; stack[n++] = q + nx * ny; } if (z && !mark[q - nx * ny]) { mark[q - nx * ny] = 1; stack[n++] = q - nx * ny; } } const sg = vote < 0 ? -1 : 1; for (let k = 0; k < n; k++) D[stack[k]] = sg * Math.abs(D[stack[k]]); }
  return { m, D, T, lo, hi, nx, ny, nz };
}
const value = (f, x, y, z, reach) => x < f.lo[0] || y < f.lo[1] || z < f.lo[2] || x > f.hi[0] || y > f.hi[1] || z > f.hi[2] ? reach : f.D[(x - f.lo[0]) + f.nx * ((y - f.lo[1]) + f.ny * (z - f.lo[2]))];
function sample(f, X, Y, Z, h, reach) { X /= h; Y /= h; Z /= h; const x = Math.floor(X), y = Math.floor(Y), z = Math.floor(Z), a = X - x, b = Y - y, c = Z - z; let s = 0; for (let k = 0; k < 8; k++) s += value(f, x + (k & 1), y + (k >> 1 & 1), z + (k >> 2), reach) * (k & 1 ? a : 1 - a) * (k & 2 ? b : 1 - b) * (k & 4 ? c : 1 - c); return s; }
const melt = (b, x, y, z) => b ? b.k * (1 - smooth(b.r, b.r * 2, Math.hypot(x - b.at[0], y - b.at[1], z - b.at[2]))) : 0;
const smin = (a, b, k) => { if (k < 1e-5) return Math.min(a, b); const t = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - t * t * k * .25; };

// meshes: posed parts { pos, normal, tri, dir, claw, ao, regions, joints, weights, blend: {k, r, at, w} }; the first is the trunk.
// Only the skin around joints is rebuilt. Further than `cut` from every other part, a part keeps its own sculpted surface.
// spots: small fine zones [{ at, r, h }] where the surface is carved (new eyes). details: finished pieces rooted in the skin.
export function fuse(meshes, h, { reach, cut, spots = [], carve = [], details = [] }) {
  for (const m of meshes) { m.lo = [1e9, 1e9, 1e9]; m.hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.pos.length; i++) { m.lo[i % 3] = Math.min(m.lo[i % 3], m.pos[i]); m.hi[i % 3] = Math.max(m.hi[i % 3], m.pos[i]); } }
  const inSpot = (x, y, z, pad) => spots.some(q => Math.hypot(x - q.at[0], y - q.at[1], z - q.at[2]) < q.r - pad), whole = extract(meshes, { h }, { reach, cut, carve, inSpot }), L = whole.lattice, pieces = [whole];
  for (const m of meshes) { const others = L.F.filter(f => f.m !== m), n = m.pos.length / 3, own = new Uint8Array(n); for (let i = 0; i < n; i++) { const x = m.pos[i * 3], y = m.pos[i * 3 + 1], z = m.pos[i * 3 + 2]; let d = reach; for (const f of others) d = Math.min(d, sample(f, x, y, z, h, reach)); own[i] = d > cut && !inSpot(x, y, z, 0) ? 1 : 0; } pieces.push(keep(m, own, L)); }
  spots.forEach((q, k) => { const lo = q.at.map(v => v - q.r - q.h * 4), hi = q.at.map(v => v + q.r + q.h * 4); pieces.push(extract(meshes, { h: q.h, lo, hi, inside: (x, y, z) => q.r - Math.hypot(x - q.at[0], y - q.at[1], z - q.at[2]) }, { reach: Math.min(reach, q.r * 1.2), carve, wide: L, rivals: spots.slice(0, k) })); });
  for (const d of details) { occlude(d, L); pieces.push(d); }
  const n = pieces.reduce((s, c) => s + c.count, 0), out = { count: n, tri: new Uint32Array(pieces.reduce((s, c) => s + c.tri.length, 0)) }; for (const [k, w] of Object.entries({ pos: 3, normal: 3, dir: 3, claw: 1, ao: 1, regions: 24, joints: 4, weights: 4 })) out[k] = new Float32Array(n * w); let v = 0, i = 0;
  for (const c of pieces) { for (const k of Object.keys(out)) if (out[k] instanceof Float32Array) out[k].set(c[k], v * (out[k].length / n)); for (let q = 0; q < c.tri.length; q++) out.tri[i + q] = c.tri[q] + v; v += c.count; i += c.tri.length; } return out;
}
function keep(m, own, L) {                           // the untouched part of a sculpted piece
  const n = own.length, map = new Int32Array(n).fill(-1), tri = []; let c = 0; for (let t = 0; t < m.tri.length; t += 3) if (own[m.tri[t]] || own[m.tri[t + 1]] || own[m.tri[t + 2]]) for (let k = 0; k < 3; k++) { const v = m.tri[t + k]; if (map[v] < 0) map[v] = c++; tri.push(map[v]); }
  const o = { count: c, tri: Uint32Array.from(tri) }; for (const [k, w] of Object.entries({ pos: 3, normal: 3, dir: 3, claw: 1, ao: 1, regions: 24, joints: 4, weights: 4 })) { const a = o[k] = new Float32Array(c * w); for (let i = 0; i < n; i++) if (map[i] >= 0) for (let j = 0; j < w; j++) a[map[i] * w + j] = m[k][i * w + j]; } occlude(o, L); return o;
}
function openness(L, P, N, q) { const at = (x, y, z) => { x = Math.round(x / L.h) - L.box.lo[0]; y = Math.round(y / L.h) - L.box.lo[1]; z = Math.round(z / L.h) - L.box.lo[2]; return x < 0 || y < 0 || z < 0 || x >= L.nx || y >= L.ny || z >= L.nz ? L.reach : L.S[x + L.nx * (y + L.ny * z)]; }; let a = 0, w = 0; for (const [r, m] of [[.18, 1], [.42, .8], [.95, .6]]) { const e = r * L.reach; a += m * Math.min(1, Math.max(0, at(P[q] + N[q] * e, P[q + 1] + N[q + 1] * e, P[q + 2] + N[q + 2] * e) / e)); w += m; } return Math.min(1, .12 + .95 * a / w); }
function occlude(o, L) { for (let i = 0; i < o.count; i++) o.ao[i] = Math.min(o.ao[i], openness(L, o.pos, o.normal, i * 3)); }

function extract(meshes, zone, { reach, cut = 0, carve = [], inSpot, wide = null, rivals = [] }) {
  const zi = wide ? 1 : 0;
  const h = zone.h, box = { lo: [], hi: [] }; for (let k = 0; k < 3; k++) { box.lo[k] = Math.floor(Math.max(zone.lo?.[k] ?? -1e9, Math.min(...meshes.map(m => m.lo[k])) - h * 3) / h); box.hi[k] = Math.ceil(Math.min(zone.hi?.[k] ?? 1e9, Math.max(...meshes.map(m => m.hi[k])) + h * 3) / h); }
  const F = meshes.map(m => field(m, h, reach, box)).filter(Boolean), nx = box.hi[0] - box.lo[0] + 1, ny = box.hi[1] - box.lo[1] + 1, nz = box.hi[2] - box.lo[2] + 1, S = new Float32Array(nx * ny * nz).fill(reach);
  for (const f of F) { const b = f.m.blend; for (let z = f.lo[2]; z <= f.hi[2]; z++) for (let y = f.lo[1]; y <= f.hi[1]; y++) { let q = (f.lo[0] - box.lo[0]) + nx * ((y - box.lo[1]) + ny * (z - box.lo[2])), p = f.nx * ((y - f.lo[1]) + f.ny * (z - f.lo[2])); for (let x = f.lo[0]; x <= f.hi[0]; x++, q++, p++) { const d = f.D[p]; if (d >= reach && S[q] >= reach) continue; const near = b && Math.abs(d - S[q]) < b.k; S[q] = near ? smin(S[q], d, melt(b, x * h, y * h, z * h)) : Math.min(S[q], d); } } }
  for (const c of carve) for (let z = Math.max(box.lo[2], Math.floor((c.at[2] - c.r - reach) / h)); z <= Math.min(box.hi[2], (c.at[2] + c.r + reach) / h); z++) for (let y = Math.max(box.lo[1], Math.floor((c.at[1] - c.r - reach) / h)); y <= Math.min(box.hi[1], (c.at[1] + c.r + reach) / h); y++) for (let x = Math.max(box.lo[0], Math.floor((c.at[0] - c.r - reach) / h)); x <= Math.min(box.hi[0], (c.at[0] + c.r + reach) / h); x++) { const q = (x - box.lo[0]) + nx * ((y - box.lo[1]) + ny * (z - box.lo[2])); S[q] = c.apply(S[q], x * h, y * h, z * h); }
  // Surface nets.
  const id = new Int32Array(nx * ny * nz).fill(-1), V = [], cell = [], sx = 1, sy = nx, sz = nx * ny, E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], o = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const q = x + sy * y + sz * z; let mask = 0; for (let k = 0; k < 8; k++) if (S[q + o[k]] < 0) mask |= 1 << k; if (!mask || mask === 255) continue; let n = 0, X = 0, Y = 0, Z = 0; for (const [a, b] of E) { if ((mask >> a & 1) === (mask >> b & 1)) continue; const va = S[q + o[a]], vb = S[q + o[b]], t = va / (va - vb); X += (a & 1) + t * ((b & 1) - (a & 1)); Y += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); Z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++; }
    id[q] = V.length / 3; V.push((x + box.lo[0] + X / n) * h, (y + box.lo[1] + Y / n) * h, (z + box.lo[2] + Z / n) * h); cell.push(q); }
  const rest = (x, y, z) => { let a = reach, b = reach, m = null; for (const f of F) { const d = sample(f, x, y, z, h, reach); if (d < a) { b = a; a = d; m = f.m; } else if (d < b) b = d; } return b; };
  const want = i => { const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2]; if (zi) return zone.inside(x, y, z) > 0 && !rivals.some(q => Math.hypot(x - q.at[0], y - q.at[1], z - q.at[2]) < q.r - 1.5 * h); return !inSpot(x, y, z, 1.6 * h) && rest(x, y, z) < cut + 1.7 * h; }, ok = new Uint8Array(V.length / 3).map((_, i) => want(i)), tri = [], quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0 || !(ok[a] || ok[b] || ok[c] || ok[d])) return; if (flip) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const q = x + sy * y + sz * z, a = S[q] < 0; if (a !== S[q + sx] < 0) quad(id[q - sy - sz], id[q - sz], id[q], id[q - sy], !a); if (a !== S[q + sy] < 0) quad(id[q - sx - sz], id[q - sx], id[q], id[q - sz], !a); if (a !== S[q + sz] < 0) quad(id[q - sx - sy], id[q - sy], id[q], id[q - sx], !a); }
  const used = new Int32Array(ok.length).fill(-1); let count = 0; for (let i = 0; i < tri.length; i++) { if (used[tri[i]] < 0) used[tri[i]] = count++; tri[i] = used[tri[i]]; }
  const O = { count, tri: Uint32Array.from(tri), pos: new Float32Array(count * 3), normal: new Float32Array(count * 3), dir: new Float32Array(count * 3), claw: new Float32Array(count), ao: new Float32Array(count), regions: new Float32Array(count * 24), joints: new Float32Array(count * 4), weights: new Float32Array(count * 4) }, hold = new Float32Array(count); for (let i = 0; i < used.length; i++) if (used[i] >= 0) O.pos.set([V[i * 3], V[i * 3 + 1], V[i * 3 + 2]], used[i] * 3);
  // Carry sculpted detail, groom, coat regions and bone weights over from the parts.
  const gn = new Float32Array(count * 3), bones = new Map();
  for (let i = 0; i < count; i++) {
    const x = O.pos[i * 3], y = O.pos[i * 3 + 1], z = O.pos[i * 3 + 2], X = Math.floor(x / h), Y = Math.floor(y / h), Z = Math.floor(z / h), near = []; let best = 1e9;
    for (const f of F) { let dm = 1e9, hit = null; const seen = []; for (let k = 0; k < 8; k++) { const cx = X + (k & 1), cy = Y + (k >> 1 & 1), cz = Z + (k >> 2); if (cx < f.lo[0] || cy < f.lo[1] || cz < f.lo[2] || cx > f.hi[0] || cy > f.hi[1] || cz > f.hi[2]) continue; const t = f.T[(cx - f.lo[0]) + f.nx * ((cy - f.lo[1]) + f.ny * (cz - f.lo[2]))]; if (t < 0 || seen.includes(t)) continue; seen.push(t); const I = f.m.tri, d = closest(f.m.pos, I[t] * 3, I[t + 1] * 3, I[t + 2] * 3, x, y, z); if (d < dm) { dm = d; hit = [t, C[3], C[4], C[5], C[0], C[1], C[2]]; } } if (!hit) continue; const s = sample(f, x, y, z, h, reach), d = Math.sign(s) * Math.sqrt(dm); near.push({ f, d, hit }); best = Math.min(best, d); }
    const carved = carve.some(c => Math.hypot(x - c.at[0], y - c.at[1], z - c.at[2]) < c.r * 1.25); bones.clear(); let sum = 0, px = 0, py = 0, pz = 0, top = null;
    for (const q of near) {
      const { f, d, hit } = q, m = f.m, k = melt(m.blend, x, y, z), tau = Math.max(.16 * k, .30 * h), w = Math.exp(-(d - best) / tau), a = m.tri[hit[0]], b = m.tri[hit[0] + 1], c = m.tri[hit[0] + 2], u = hit[1], v = hit[2], e = hit[3];
      if (w > 1e-3) { sum += w; if (!top || w > top.w) top = { w, m }; px += w * hit[4]; py += w * hit[5]; pz += w * hit[6]; for (let j = 0; j < 3; j++) { gn[i * 3 + j] += w * (m.normal[a * 3 + j] * u + m.normal[b * 3 + j] * v + m.normal[c * 3 + j] * e); O.dir[i * 3 + j] += w * (m.dir[a * 3 + j] * u + m.dir[b * 3 + j] * v + m.dir[c * 3 + j] * e); } for (let j = 0; j < 24; j++) O.regions[i * 24 + j] += w * (m.regions[a * 24 + j] * u + m.regions[b * 24 + j] * v + m.regions[c * 24 + j] * e); O.claw[i] += w * (m.claw[a] * u + m.claw[b] * v + m.claw[c] * e); }
      // Bones hand over across a wider band than the skin, so the joint bends instead of creasing.
      const others = near.filter(n => n !== q).reduce((s, n) => Math.min(s, n.f.m.blend && m.blend ? 1e9 : n.d), 1e9), share = !m.blend ? 1 : others > 1e8 ? 1 : smooth(-1, 1, (others - d) / m.blend.w); if (share > .002) { if (m.blend) for (const [n, v0] of bones) bones.set(n, v0 * (1 - share)); for (const [vi, bw] of [[a, u], [b, v], [c, e]]) for (let j = 0; j < 4; j++) { const ww = m.weights[vi * 4 + j] * bw * share; if (ww > .002) { const n = m.joints[vi * 4 + j]; bones.set(n, (bones.get(n) || 0) + ww); } } }
    }
    if (!sum) { O.weights[i * 4] = 1; continue; } O.claw[i] = O.claw[i] / sum > .5 ? 1 : 0; for (let j = 0; j < 24; j++) O.regions[i * 24 + j] /= sum; for (const c of carve) c.paint?.(x, y, z, O.regions, i * 24);
    let join = 0; for (const q of near) { const k = melt(q.f.m.blend, x, y, z); if (k > 1e-4) for (const r of near) if (r !== q) join = Math.max(join, (1 - smooth(.25 * k, 1.0 * k, Math.abs(q.d - r.d))) * smooth(0, .4, k / q.f.m.blend.k)); } const gap = Math.hypot(px / sum - x, py / sum - y, pz / sum - z), stay = carved ? 0 : (1 - smooth(.55 * h, 1.4 * h, gap)) * (1 - join); hold[i] = stay; O.pos[i * 3] += (px / sum - x) * stay; O.pos[i * 3 + 1] += (py / sum - y) * stay; O.pos[i * 3 + 2] += (pz / sum - z) * stay;
    const list = [...bones].sort((a, b) => b[1] - a[1]).slice(0, 4), tw = list.reduce((s, b) => s + b[1], 0) || 1; list.forEach(([n, w], j) => { O.joints[i * 4 + j] = n; O.weights[i * 4 + j] = w / tw; }); if (!list.length) O.weights[i * 4] = 1;
  }
  settle(O, hold); O.lattice = { S, box, nx, ny, nz, h, reach, F }; shade(O, gn, hold, wide || O.lattice); return O;
}

function settle(O, hold) {                           // relax the melted skin between parts without touching sculpted areas
  // Open edges of a zone stay put, or neighbouring zones would pull apart.
  const edges = new Map(); for (let t = 0; t < O.tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = O.tri[t + k], b = O.tri[t + (k + 1) % 3], e = a < b ? a * O.count + b : b * O.count + a; edges.set(e, (edges.get(e) || 0) + 1); }
  for (const [e, c] of edges) if (c === 1) { hold[Math.floor(e / O.count)] = 1; hold[e % O.count] = 1; }
  const n = O.count, sum = new Float32Array(n * 3), deg = new Float32Array(n); for (let it = 0; it < 26; it++) { sum.fill(0); deg.fill(0); for (let t = 0; t < O.tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = O.tri[t + k], b = O.tri[t + (k + 1) % 3]; for (let j = 0; j < 3; j++) { sum[a * 3 + j] += O.pos[b * 3 + j]; sum[b * 3 + j] += O.pos[a * 3 + j]; } deg[a]++; deg[b]++; } const s = it & 1 ? -.52 : .5; for (let i = 0; i < n; i++) if (deg[i] > 3) for (let j = 0; j < 3; j++) O.pos[i * 3 + j] += (sum[i * 3 + j] / deg[i] - O.pos[i * 3 + j]) * s * (1 - hold[i]); }
}
function shade(O, gn, hold, L) {
  const N = O.normal, P = O.pos, I = O.tri; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } }
  for (let i = 0; i < O.count; i++) {
    const q = i * 3; let l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1, g = Math.hypot(gn[q], gn[q + 1], gn[q + 2]) || 1; const k = hold[i] * .8; for (let j = 0; j < 3; j++) N[q + j] = N[q + j] / l * (1 - k) + gn[q + j] / g * k; l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1; for (let j = 0; j < 3; j++) N[q + j] /= l;
    let dn = 0; for (let j = 0; j < 3; j++) dn += O.dir[q + j] * N[q + j]; let dl = 0; for (let j = 0; j < 3; j++) { O.dir[q + j] -= dn * N[q + j]; dl += O.dir[q + j] ** 2; } dl = Math.sqrt(dl) || 1; for (let j = 0; j < 3; j++) O.dir[q + j] /= dl;
O.ao[i] = openness(L, P, N, q);
  }
}
