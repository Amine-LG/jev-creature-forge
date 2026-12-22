// How a hair lies. Pure numbers, shared by the drawn coat and the printed one.
export const smooth = (t, a, b) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
// The same curve the live strands follow (HAIR in glsl.js), without wind.
export function strand(n, d, len, t, rnd, raise = .10) {
  const lift = Math.min(.95, (.22 + .28 * smooth(len, .006, .055) + raise) * (.8 + .4 * rnd[0])), flat = Math.sqrt(1 - lift * lift), side = [n[1] * d[2] - n[2] * d[1], n[2] * d[0] - n[0] * d[2], n[0] * d[1] - n[1] * d[0]], a = (rnd[1] - .5) * (.26 + 2.4 * smooth(len, .02, .09) * .22), b = (rnd[2] - .5) * .7 * t * smooth(len, .012, .05);
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }; let e = norm([0, 1, 2].map(k => d[k] + side[k] * a)); e = norm([0, 1, 2].map(k => e[k] + side[k] * b)); const sag = smooth(len, .03, .10) * .34 * t * t, u = lift * t - .42 * lift * t * t, v = flat * t + .30 * lift * t * t;
  return [0, 1, 2].map(k => len * (n[k] * u + e[k] * v) - (k === 1 ? sag * len : 0));
}
