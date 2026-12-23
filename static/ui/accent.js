// The room takes the creature's colour. From the colours that were really painted on it, one hue is chosen, and every
// surface and every text colour of the page is worked out from that hue. Text is then moved until it can be read.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), toLinear = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
export const toScreen = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055;
export function oklch([r, g, b]) {
  [r, g, b] = [r, g, b].map(toLinear); const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s; return [L, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
}
function mixed(L, C, h) { const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; }
// The nearest colour a screen can show: the same light and hue, as vivid as possible.
export function screen(L, C, h) { let c = C, q = mixed(L, c, h); while (c > .001 && q.some(v => v < -.0005 || v > 1.0005)) { c *= .94; q = mixed(L, c, h); } return q.map(v => toScreen(clamp(v, 0, 1))); }
export const hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
const light = c => { const [r, g, b] = c.map(toLinear); return .2126 * r + .7152 * g + .0722 * b; };
export const contrast = (a, b) => { const x = light(a), y = light(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

// What the creature is painted with: a few thousand corners of its skin and of everything that grows on it.
export function painted(model, most = 2400) {
  const out = [], map = model?.map, skin = model?.skin; if (model?.ph?.color) return [String(model.ph.color).match(/[\da-f]{2}/gi).map(v => parseInt(v, 16) / 255)];
  if (map?.color && skin?.uv) { const n = skin.uv.length / 2, step = Math.max(1, Math.floor(n / most)); for (let i = 0; i < n; i += step) { const x = clamp(Math.floor(skin.uv[i * 2] * map.size), 0, map.size - 1), y = clamp(Math.floor(skin.uv[i * 2 + 1] * map.size), 0, map.size - 1), o = (y * map.size + x) * 4; out.push([map.color[o] / 255, map.color[o + 1] / 255, map.color[o + 2] / 255]); } }
  for (const e of model?.extras || []) { const c = e.color; if (!c?.length || !c.subarray) continue; const n = c.length / 3, step = Math.max(1, Math.floor(n / (most / 2))); for (let i = 0; i < n; i += step) out.push([0, 1, 2].map(k => toScreen(clamp(c[i * 3 + k], 0, 1)))); } return out;
}
// A grey creature lends the room the colour of its eyes, and if those are dark too, the colour of the place it lives in.
const PLACE = { swamp: [128, .07], desert: [72, .09], forest: [142, .07], snow: [238, .06], water: [225, .09], cave: [292, .05], ruins: [62, .05], volcano: [40, .09], studio: [250, .04] };
// One hue for the whole creature: the one that most of its colour agrees on.
export function character(colours, { eye, habitat } = {}) {
  const all = colours.map(oklch), bins = new Float64Array(36); let L = 0; for (const [l, c, h] of all) { L += l; bins[Math.floor(h / 10) % 36] += c * c * Math.min(1, l / .2); } L = all.length ? L / all.length : .5;
  let best = 0, top = -1; for (let i = 0; i < 36; i++) { const v = bins[(i + 35) % 36] * .6 + bins[i] + bins[(i + 1) % 36] * .6; if (v > top) { top = v; best = i; } }
  let x = 0, y = 0, w = 0; const near = []; for (const [l, c, h] of all) { const d = Math.abs((h - best * 10 - 5 + 540) % 360 - 180); if (d > 26 || c < .004 || l < .06) continue; x += Math.cos(h * Math.PI / 180) * c; y += Math.sin(h * Math.PI / 180) * c; w += c; near.push(c); }
  near.sort((a, b) => b - a); const strong = near[Math.floor(near.length * .25)] || 0, chroma = strong * clamp(near.length / (all.length || 1) * 3, .3, 1), hue = w ? (Math.atan2(y, x) * 180 / Math.PI + 360) % 360 : 0; if (chroma >= .045) return { hue, chroma, light: L, from: 'coat' };
  const e = eye && oklch(eye.map(v => toScreen(clamp(v, 0, 1)))); if (e && e[1] > .07 && e[0] > .3) return { hue: e[2], chroma: .075, light: L, from: 'eyes' }; const p = PLACE[habitat] || PLACE.studio; return { hue: p[0], chroma: p[1], light: L, from: 'place' };
}
// Moves a colour lighter or darker until text and surface are far enough apart.
function readable(L, C, h, on, least, dir) { let c = screen(L, C, h); for (let i = 0; i < 90 && contrast(c, on) < least; i++) { L = clamp(L + dir * .01, 0, 1); c = screen(L, C, h); } return c; }

// Where between two lightnesses this hue is most vivid: yellow shines when light, red when it is deeper.
function vivid(C, h, from, to) { let best = from, top = -1; for (let L = from; L <= to + .001; L += .02) { const c = oklch(screen(L, C, h))[1]; if (c > top + .004) { top = c; best = L; } } return best; }

export function theme({ hue: h, chroma, light: l }) {
  const k = clamp(chroma / .1, .4, 1), pale = l > .66, bright = vivid(.19 * k, h, .7, .88);                                            // a pale creature stands before a deeper light, or it would vanish in it
  const text = screen(.985, .02 * k, h), paper = screen(.978, .022 * k, h), wall = readable(.42, .085 * k, h, text, 7, -1), ink = readable(.2, .035 * k, h, paper, 12, -1);
  return { wall, halo: l > .5 ? screen(.17, .04 * k, h) : screen(.84, .13 * k, h),      // without a background this alone is behind the creature
    shade: screen(.3, .062 * k, h), deep: screen(.2, .042 * k, h), pool: readable(pale ? .5 : .62, .12 * k, h, text, 4.6, -1),
    high: screen(pale ? .5 : bright - .06, (pale ? .11 : .18) * k, h), middle: screen(pale ? .6 : bright + (.94 - bright) * .45, (pale ? .105 : .14) * k, h), low: screen(pale ? .74 : .955, (pale ? .08 : .055) * k, h),
    text, soft: readable(.88, .06 * k, h, wall, 5.5, 1), paper, sunk: screen(.925, .035 * k, h), ink, quiet: readable(.44, .045 * k, h, screen(.925, .035 * k, h), 5.2, -1),
    spark: readable(bright, .19 * k, h, ink, 6.5, 1), rule: screen(.8, .05 * k, h) };
}
export const css = t => Object.fromEntries(Object.entries(t).map(([k, v]) => ['--' + k, hex(v)]));
// A creature of fire or lightning is mostly dark: its light gives the room its colour, not its crust.
export const roomOf = (model, ph) => theme(model?.glow ? { ...character([model.glow.map(v => toScreen(clamp(v, 0, 1)))]), light: .35 } : character(painted(model), { eye: ph?.eye?.made || ph?.eye?.iris, habitat: ph?.habitat }));
