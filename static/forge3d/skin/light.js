// Light worked out once, ahead of time: a warm key light from the front, cool sky, light thrown back by the ground,
// the creature's own shadow and the shelter of its folds. The page only multiplies.
import { clamp } from './noise.js';
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l); };
export const SUN = unit([.62, .80, .66]);
const RIM = unit([-.70, .35, -.75]);

// What the light sees first, on a small grid.
export class Shade {
  constructor(meshes, box, size = 256) {
    const c = [0, 1, 2].map(k => (box.min[k] + box.max[k]) / 2), X = unit([SUN[2], 0, -SUN[0]]), Y = [SUN[1] * X[2] - SUN[2] * X[1], SUN[2] * X[0] - SUN[0] * X[2], SUN[0] * X[1] - SUN[1] * X[0]], reach = Math.hypot(...[0, 1, 2].map(k => box.max[k] - box.min[k])) / 2 * 1.03, s = size / 2 / reach, D = this.d = new Float32Array(size * size).fill(-1e9); Object.assign(this, { c, X, Y, s, size, cell: 1 / s });
    for (const { pos, tri } of meshes) { const n = pos.length / 3, q = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = pos[i * 3] - c[0], y = pos[i * 3 + 1] - c[1], z = pos[i * 3 + 2] - c[2]; q[i * 3] = (x * X[0] + z * X[2]) * s + size / 2; q[i * 3 + 1] = (x * Y[0] + y * Y[1] + z * Y[2]) * s + size / 2; q[i * 3 + 2] = x * SUN[0] + y * SUN[1] + z * SUN[2]; }
      for (let t = 0; t < tri.length; t += 3) { const a = tri[t] * 3, b = tri[t + 1] * 3, e = tri[t + 2] * 3, ax = q[a], ay = q[a + 1], bx = q[b], by = q[b + 1], ex = q[e], ey = q[e + 1], det = (bx - ax) * (ey - ay) - (by - ay) * (ex - ax); if (Math.abs(det) < 1e-9) continue; const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, ex) - .5)), x1 = Math.min(size - 1, Math.floor(Math.max(ax, bx, ex) - .5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, ey) - .5)), y1 = Math.min(size - 1, Math.floor(Math.max(ay, by, ey) - .5)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const u = ((x + .5 - ax) * (ey - ay) - (y + .5 - ay) * (ex - ax)) / det, v = ((bx - ax) * (y + .5 - ay) - (by - ay) * (x + .5 - ax)) / det; if (u < 0 || v < 0 || u + v > 1) continue; const w = q[a + 2] + (q[b + 2] - q[a + 2]) * u + (q[e + 2] - q[a + 2]) * v, i = y * size + x; if (w > D[i]) D[i] = w; } } }
  }
  // 1 in full sun, 0 in shadow, soft at the edge.
  at(x, y, z, nx, ny, nz) { const { c, X, Y, s, size, d, cell } = this, o = cell * 1.8; x += nx * o - c[0]; y += ny * o - c[1]; z += nz * o - c[2]; const u = (x * X[0] + z * X[2]) * s + size / 2 - .5, v = (x * Y[0] + y * Y[1] + z * Y[2]) * s + size / 2 - .5, w = x * SUN[0] + y * SUN[1] + z * SUN[2] + cell * 2.2, U = Math.round(u), V = Math.round(v); let lit = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = U + i, b = V + j; if (a < 0 || b < 0 || a >= size || b >= size || d[b * size + a] < w) lit++; } return lit / 25; }
}
export function mood(scene = {}, habitat = null) {
  if (habitat) scene = {};                 // the place colours the finished picture instead (soft.js), so it can change without new light
  // Water, fog and night tint the air; the creature itself always stays easy to see.
  const t = scene.tint ? scene.tint.map(v => v / (.3 * scene.tint[0] + .5 * scene.tint[1] + .2 * scene.tint[2])) : [1, 1, 1], k = scene.tint ? .42 : 0, m = t.map(v => 1 + (clamp(v, .5, 1.7) - 1) * k); return { sun: [1.95 * m[0], 1.80 * m[1], 1.56 * m[2]], sky: [.60 * m[0], .70 * m[1], .82 * m[2]], ground: [.30 * m[0], .27 * m[1], .23 * m[2]], rim: [.42 * m[0], .50 * m[1], .62 * m[2]] };
}
// Light arriving at one point, into out[o..o+2].
export function lit(out, o, M, shade, x, y, z, nx, ny, nz, ao) {
  const d = nx * SUN[0] + ny * SUN[1] + nz * SUN[2], k = clamp((d + .22) / 1.22), sun = k <= 0 ? 0 : k * (d > -.1 ? shade.at(x, y, z, nx, ny, nz) : 0) * (.55 + .45 * ao), r = clamp(nx * RIM[0] + ny * RIM[1] + nz * RIM[2]), rim = r * (.4 + .6 * ao), s = (.5 + .5 * ny) * ao, g = (.5 - .5 * ny) * (.35 + .65 * ao);
  for (let j = 0; j < 3; j++) out[o + j] = M.sun[j] * sun + M.sky[j] * s + M.ground[j] * g + M.rim[j] * rim + .10 * ao;
}
