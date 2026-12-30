// Shoes and boots for the feet of a person. A shoe is not cut from the skin like cloth: toes would show through it. The foot is measured slice
// by slice from heel to toe, and round those slices stands one smooth shape with a flat sole, so it fits a baby and a giant alike.
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), shade = (c, k) => c.map(v => v * k);
// Which way a foot points and how large it is, slice by slice: [along, middle, half width, top], all in metres of the model.
export function last(P, mine, ankle, toe, H, slices = 13) {
  const d = [toe[0] - ankle[0], toe[2] - ankle[2]], l = Math.hypot(...d) || 1, f = [d[0] / l, d[1] / l], s = [f[1], -f[0]], q = [];
  for (const i of mine) { const x = P[i * 3] - ankle[0], z = P[i * 3 + 2] - ankle[2]; q.push([x * f[0] + z * f[1], x * s[0] + z * s[1], P[i * 3 + 1]]); }
  if (q.length < 30) return null; const a = Math.min(...q.map(p => p[0])), b = Math.max(...q.map(p => p[0])), rows = [];
  for (let k = 0; k <= slices; k++) { const at = a + (b - a) * k / slices, near = q.filter(p => Math.abs(p[0] - at) < (b - a) / slices); if (!near.length) { if (rows.length) rows.push([at, ...rows.at(-1).slice(1)]); continue; } const x0 = Math.min(...near.map(p => p[1])), x1 = Math.max(...near.map(p => p[1])); rows.push([at, (x0 + x1) / 2, (x1 - x0) / 2, Math.max(...near.map(p => p[2]))]); }
  return rows.length > 6 ? { f, s, rows, long: b - a, ankle } : null;
}
export function shoe(make, L, H, kind, colour) {
  const m = make(), { f, s, rows, long, ankle } = L, sides = 20, skin = .0045 * H, sole = .0075 * H, dark = shade(colour, .35), pale = kind === 'trainers' ? [.72, .72, .70] : dark;
  const top = rows.map(r => r[3]), rings = []; const put = (a, x, y) => [ankle[0] + f[0] * a + s[0] * x, y, ankle[2] + f[1] * a + s[1] * x];
  // Heel and toe are closed by two small rounded slices of their own.
  const all = [[rows[0][0] - .035 * long, rows[0][1], rows[0][2] * .62, top[0], .75], ...rows.map((r, k) => [r[0], r[1], Math.max(r[2], rows[Math.max(0, k - 1)][2] * .82), Math.max(r[3], .25 * r[2]), 1]), [rows.at(-1)[0] + .05 * long, rows.at(-1)[1], rows.at(-1)[2] * .60, rows.at(-1)[3] * .8, .7]];
  all.forEach(([a, x, w, h, near], k) => { const t = k / (all.length - 1), high = Math.max(sole * 1.6, (h + skin) * near), wide = w + skin * 1.6; rings.push(Array.from({ length: sides }, (_, j) => { const u = j / sides * TAU, c = Math.cos(u), n = Math.sin(u); return put(a, x + Math.sign(c) * Math.abs(c) ** .75 * wide * (n < 0 ? 1.04 : 1), n < 0 ? Math.max(0, sole * (1 + 1.6 * n)) + (t > .8 ? .010 * H * ease((t - .8) / .2) : 0) : sole + (high - sole) * n ** .8); })); });
  m.solid(rings, (v, w) => { const n = Math.sin(w * TAU); return n < .06 ? pale : n < .2 && kind !== 'trainers' ? shade(colour, .8) : colour; });
  if (kind !== 'boots') for (let k = 0; k < 4; k++) { const t = .50 + k * .055, i = clamp(Math.round(t * (rings.length - 1)), 1, rings.length - 2), pick = j => rings[i][j].map((v, c) => v + (c === 1 ? .002 * H : 0)), w = [3, 4, 5, 6, 7].map(pick); m.sweep(w, () => [.0022 * H, .0022 * H], () => pale, { sides: 5 }); }          // laces
  return m;
}
