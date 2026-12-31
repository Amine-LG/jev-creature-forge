// The face of a machine for the pictures that are drawn without a graphics card, and for the download: the same two lights as on the small canvas
// (face.js), as two patches of points just before the glass. They are moved every frame, so it blinks, looks about and changes its expression there too.
import { faceOf, mood, toneOf } from './face.js';
const COLS = 12, ROWS = 4, BROW = 4, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), G = 1 / 2.2, ONE = (COLS + 1) * (ROWS + 1) + (BROW + 1) * 2, count = ONE * 2;

export function lights(window_, k, bone, form = {}) {
  const tri = [], grid = (from, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = from + y * (w + 1) + x, b = a + 1, c = a + w + 1, d = c + 1; tri.push(a, c, b, b, c, d); } }; for (const s of [0, 1]) { grid(s * ONE, COLS, ROWS); grid(s * ONE + (COLS + 1) * (ROWS + 1), BROW, 1); }
  const joints = new Uint16Array(count * 4), weights = new Float32Array(count * 4), normal = new Float32Array(count * 3); for (let i = 0; i < count; i++) { joints[i * 4] = bone; weights[i * 4] = 1; normal[i * 3 + 2] = 1; }
  const e = { name: 'lights', part: 'eyes', own: true, pos: new Float32Array(count * 3), normal, tri: Uint32Array.from(tri), joints, weights, color: new Float32Array(count * 3).fill(1), light: new Float32Array(count * 3).fill(1), gloss: 0, mat: 0, twoSided: true, live: { ...window_, k, form } }; return e;
}

// Writes the face into e.pos and e.color. at: where to write the places, when they are not e.pos.
export function paint(e, face, { look = null, lids = 0, time = 0, colour = null, at = e.pos, lit = null } = {}) {
  const { W, T, L, n, m, size, k, form, at: C } = e.live, F = faceOf(face?.from !== undefined || face?.draw ? 'neutral' : face || 'neutral'), one = form.n === 1, tone = toneOf(F, colour, look), high = (T + L), h = 1, w = W * 2 / high, U = Math.min(h, w * .95), eyes = one ? [0, null] : [-1, 1], q = clamp(lids) * (1 - F.sleep * .3), { lx, ly } = tone, shake = F.shake * .006 * Math.sin(time * 61) * w, cx = w / 2 + lx * .13 * U + shake, cy = h * (.50 + F.y) - ly * .16 * U;
  let i = 0; const put = (x, y) => { const X = (x / w * 2 - 1) * W, Y = (1 - y) * high - L, u = Math.abs(X) / W, v = Math.abs(Y) / (Y > 0 ? T : L), p = Y > 0 ? n : m, r = Math.min(1, (u ** p + v ** p) ** (1 / p)), z = .1055 + .0135 * (1 - r * r * .9 - .1 * r ** 8) + .0016; at[i++] = (C[0] + X * size) * k; at[i++] = (C[1] + Y * size) * k; at[i++] = (C[2] + z * size) * k; };
  for (const s of eyes) {
    if (s === null || F.dim < .02) { for (let j = 0; j < ONE; j++) put(w / 2, cy); continue; }
    const small = s > 0 ? 1 - F.odd * .42 : 1 + F.odd * .10, a = F.wide * U * small * (form.wide ?? 1) * (1 - .10 * Math.abs(lx) * (Math.sign(lx) === s ? 0 : 1)), b = Math.max(.012 * U, F.high * U * small * (form.high ?? 1)), x0 = cx + s * F.x * U * (1 - .05 * Math.abs(lx)), y0 = cy + (s > 0 ? F.odd * .05 * U : 0), r = Math.min(a, b) * (.35 + .65 * F.round * (form.round ?? 1)), sx = 1 + .10 * q, sy = Math.max(.06, 1 - .94 * q);
    const edge = x => { const d = Math.max(0, Math.abs(x) - (a - r)); return b - r + Math.sqrt(Math.max(0, r * r - d * d)); };
    const span = x => {
      if (F.heart > .5) { const u = Math.min(1, Math.abs(x) / a); return [-b * (.42 + .56 * Math.sin(Math.PI * Math.min(1, u * 1.02) ** .72) - .10 * u), Math.max(-b * .32, b * (.98 - 1.30 * u ** 1.25))]; }
      let top = -edge(x), low = edge(x); if (F.top > .01 || Math.abs(F.tilt) > .01) top = Math.max(top, -b + F.top * 2 * b + x / (1.5 * a) * s * F.tilt * b * .85 * .9); if (F.curve > .01) { const rx = a * 1.45, ry = b * 1.30 * F.curve + b * .02; low = Math.min(low, b * (1.02 + .55 * (1 - F.curve)) - ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2))); } if (F.low > .01) low = Math.min(low, b - F.low * 2 * b); return top < low ? [top, low] : [(top + low) / 2, (top + low) / 2];
    };
    for (let y = 0; y <= ROWS; y++) for (let c = 0; c <= COLS; c++) { const x = -a * Math.cos(c / COLS * Math.PI), [t, l] = span(x); put(x0 + x * sx, y0 + (t + (l - t) * y / ROWS) * sy); }
    const thick = F.brow > .5 && q < .5 && s ? .013 * U : 0; for (const d of [-1, 1]) for (let c = 0; c <= BROW; c++) { const u = c / BROW * 2 - 1; thick ? put(x0 + u * a * .9, y0 - b * (1.31 - s * u * .11) + d * thick) : put(x0, y0); }
  }
  const v = tone.rgb.map(c => c * (.35 + .65 * F.dim)); for (let j = 0; j < count; j++) for (let c = 0; c < 3; c++) { e.color[j * 3 + c] = v[c]; if (lit) lit[j * 3 + c] = Math.min(4, (v[c] * 1.9) ** G); } return e;
}

// Which face it makes now: the one it was asked for, the one it was born with, or what its temper and its movement say.
export const faceNow = (model, mo) => mo.face ?? model.machine?.face ?? mood(mo.manner || model.manner, { walk: mo.w?.walk, dance: mo.w?.dance, run: mo.running });
