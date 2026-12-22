// Muscle, tendon and fat laid over the skeleton. Every bundle is fixed on both sides of a joint, so no part simply ends.
import { add, cross, dot, len, mix, mul, sub, unit } from './pose.js';

// Where a ray from inside the body leaves it. Returns the distance to the outermost skin, or 0.
export function outward(meshes, o, d, most = 9) {
  let far = 0; for (const m of meshes) { const P = m.pos, I = m.tri; for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], fx = P[c] - P[a], fy = P[c + 1] - P[a + 1], fz = P[c + 2] - P[a + 2], px = d[1] * fz - d[2] * fy, py = d[2] * fx - d[0] * fz, pz = d[0] * fy - d[1] * fx, D = ex * px + ey * py + ez * pz; if (Math.abs(D) < 1e-14) continue; const k = 1 / D, tx = o[0] - P[a], ty = o[1] - P[a + 1], tz = o[2] - P[a + 2], u = (tx * px + ty * py + tz * pz) * k; if (u < 0 || u > 1) continue; const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (d[0] * qx + d[1] * qy + d[2] * qz) * k; if (v < 0 || u + v > 1) continue; const h = (fx * qx + fy * qy + fz * qz) * k; if (h > far && h < most) far = h; } } return far;
}
// A muscle from A to B, felt as a swelling of the skin above it: it follows the body's own surface, rises from nothing at one tendon and
// sinks to nothing at the other, so it never shows an end. core(t) is the point inside the body it wraps around.
export function strap(meshes, { from, to, core, r, high = .30, ends = .45, belly = .45, n = 9 }) {
  const path = []; for (let i = 0; i < n; i++) { const t = i / (n - 1), p = mix(from, to, t), c = core(t), d = unit(sub(p, c)), line = len(sub(p, c)); path.push(add(c, d, Math.max(line, outward(meshes, c, d, line * 1.35)))); }
  let N = [0, 0, 0]; path.forEach((p, i) => { N = add(N, unit(sub(p, core(i / (n - 1))))); }); const along = unit(sub(to, from)), out = unit(sub(N, mul(along, dot(N, along)))), full = t => { const a = t < belly ? t / belly : (1 - t) / (1 - belly); return Math.sin(Math.PI / 2 * Math.min(1, Math.max(0, a))); };
  return { swell: t => r * high * full(t) ** 1.2, most: r * high, path, radius: t => r * (ends + (1 - ends) * full(t)), flat: [out, 1.8] };
}
export const mirrored = v => ({ ...v, path: v.path.map(([x, y, z]) => [-x, y, z]), flat: v.flat && [[-v.flat[0][0], v.flat[0][1], v.flat[0][2]], v.flat[1]] });
export const between = (a, b, from = .15, to = .85) => t => { const s = Math.min(1, Math.max(0, (t - from) / (to - from))), e = s * s * (3 - 2 * s); return [[a, 1 - e], [b, e]].filter(q => q[1] > 0); };
// A crease pressed into the skin along a line.
export const crease = (path, width, depth, k) => ({ dent: true, path, radius: t => width * Math.sin(Math.PI * Math.min(1, Math.max(0, .06 + t * .88))), k: k ?? width * 1.6, bones: () => [], sinks: depth });
export { cross };
