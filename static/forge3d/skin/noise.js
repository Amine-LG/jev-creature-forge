// One small tiling block of random numbers, shared by every pattern. Plain arrays: runs in a worker and in Node.
const N = 32, M = N - 1; export const BLOCK = new Float32Array(N * N * N);
{ let s = 12345; for (let i = 0; i < BLOCK.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; BLOCK[i] = (s >>> 24) / 255; } }
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
export const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hash = (x, y, z) => BLOCK[((z & M) << 10) | ((y & M) << 5) | (x & M)];
// Smooth value noise, 0 to 1.
export function pn(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let a = x - X, b = y - Y, c = z - Z; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c);
  const x0 = X & M, x1 = (X + 1) & M, y0 = (Y & M) << 5, y1 = ((Y + 1) & M) << 5, z0 = (Z & M) << 10, z1 = ((Z + 1) & M) << 10, B = BLOCK;
  const p = B[z0 | y0 | x0], q = B[z0 | y1 | x0], r = B[z1 | y0 | x0], s = B[z1 | y1 | x0], e = p + (B[z0 | y0 | x1] - p) * a, f = q + (B[z0 | y1 | x1] - q) * a, g = r + (B[z1 | y0 | x1] - r) * a, h = s + (B[z1 | y1 | x1] - s) * a, i = e + (f - e) * b;
  return i + (g + (h - g) * b - i) * c;
}
export const fbm = (x, y, z) => pn(x, y, z) * .5 + pn(x * 2.03 + 7.1, y * 2.03 + 7.1, z * 2.03 + 7.1) * .29 + pn(x * 4.1 + 3.7, y * 4.1 + 3.7, z * 4.1 + 3.7) * .21;
// Nearest cell point: CELL[0] distance, [1] gap to the next cell, [2] a random number of this cell.
export const CELL = new Float64Array(3);
export function cells(x, y, z) {
  const bx = Math.floor(x - .5), by = Math.floor(y - .5), bz = Math.floor(z - .5); let best = 99, second = 99, id = 0;
  for (let k = 0; k < 8; k++) { const cx = bx + (k & 1), cy = by + (k >> 1 & 1), cz = bz + (k >> 2), dx = x - cx - .5 - (hash(cx, cy, cz) - .5) * .7, dy = y - cy - .5 - (hash(cx + 11, cy + 5, cz + 3) - .5) * .7, dz = z - cz - .5 - (hash(cx + 7, cy + 19, cz + 13) - .5) * .7, d = dx * dx + dy * dy + dz * dz; if (d < best) { second = best; best = d; id = hash(cx + 3, cy + 23, cz + 29); } else if (d < second) second = d; }
  CELL[0] = Math.sqrt(best); CELL[1] = Math.sqrt(second) - CELL[0]; CELL[2] = id;
}
export function random(seed) { let s = seed >>> 0; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
