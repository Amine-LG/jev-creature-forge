// The face of a machine: two lights behind a dark window. An expression is a handful of numbers, so any two can be blended and every eye can blink and look about.
// Drawn on a small canvas; the High picture lays it on the glass and lets it glow, the others paint it on.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
// wide, high: size of an eye. x, y: where. top, low: how far a lid comes in from above and below. tilt: lids slope (up: towards the middle, a worried look; down: a proud or angry one).
// curve: the lower lid is pushed up in a bow (a smile). odd: the other eye differs. round: corners. warm: its colour. dim: how bright. Extra signs: work, heart, wave, spark, sleep.
const BASE = { wide: .128, high: .215, x: .215, y: .02, top: 0, low: 0, tilt: 0, curve: 0, odd: 0, round: 1, dim: 1, shake: 0, work: 0, heart: 0, ask: 0, sleep: 0, cold: 0, alarm: 0, rose: 0, brow: 0 };
export const FACES = {
  neutral: {},
  calculating: { high: .085, wide: .128, y: .05, round: .55, work: 1, cold: 1 },
  confused: { high: .20, odd: .50, tilt: .22, y: .0, ask: 1 },
  proud: { high: .205, wide: .146, top: .46, tilt: -.10, y: .0, brow: .9 },
  happy: { high: .19, wide: .130, curve: .80, y: -.02 },
  panic: { wide: .138, high: .262, x: .222, shake: 1, alarm: 1, brow: 1 },
  love: { wide: .150, high: .215, heart: 1, rose: 1 },
  sad: { high: .185, tilt: .55, top: .26, y: .055, dim: .85 },
  sleepy: { high: .155, top: .66, y: .075, tilt: .10, dim: .45, sleep: 1 },
  surprised: { wide: .130, high: .250, round: 1 },
  angry: { high: .180, top: .34, tilt: -.85, y: .02, alarm: .6 },
  off: { high: .012, wide: .16, dim: 0, round: .2 },
};
FACES['low battery'] = FACES.battery = FACES.sleepy; FACES.worried = FACES.sad;
const WARM = [1, .56, .16], COLD = [.42, .95, .86], ALARM = [1, .34, .16], ROSE = [1, .32, .40];
export const faceOf = f => ({ ...BASE, ...(typeof f === 'string' ? FACES[f] : f) });
export const blend = (a, b, k) => { const A = faceOf(a), B = faceOf(b), o = {}; for (const q in BASE) o[q] = mix(A[q], B[q], k); return o; };
// What it shows when nobody says: from the temper it was given (phenotype.manner) and what it is doing.
export function mood(manner = {}, { dance = 0, run = 0 } = {}) { const m = { pride: .45, nerves: .25, menace: .25, play: .45, energy: .5, droop: 0, ...manner }; if (m.droop > .55) return 'sad'; if (dance > .5) return m.play + m.energy > .8 ? 'happy' : 'proud'; if (m.nerves > .62) return run > .5 ? 'panic' : 'sad'; if (m.menace > .62) return 'angry'; if (run > .5 || m.pride > .66) return 'proud'; if (m.play > .66) return 'happy'; if (m.energy < .08) return 'sleepy'; return 'neutral'; }

// Its light in this expression, and which way it looks.
export function toneOf(F, colour, look) { const L = look || {}; return { rgb: [0, 1, 2].map(k => { let v = (colour || WARM)[k]; v = mix(v, COLD[k], F.cold); v = mix(v, ALARM[k], F.alarm); return mix(v, ROSE[k], F.rose); }), lx: clamp((L.tx ?? L.x ?? 0) * .55 + (L.x ?? 0) * .25, -.8, .8), ly: clamp((L.ty ?? L.y ?? 0) * .6 + (L.y ?? 0) * .3, -.5, .5) }; }

// form: how its lights are made, whatever it feels: { n: 1 or 2, wide, high, round }.
export function drawFace(g, w, h, face, { look = null, lids = 0, time = 0, colour = null, form = {} } = {}) {
  const F = !face ? faceOf('neutral') : typeof face === 'string' ? faceOf(face) : face.from !== undefined || face.to !== undefined ? blend(face.from || 'neutral', face.to || 'neutral', clamp(face.k ?? 1)) : face.draw ? faceOf('off') : faceOf(face); g.save(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  if (face?.draw) { face.draw(g, w, h); g.restore(); return; }
  const { rgb: tone, lx, ly } = toneOf(F, colour, look), rgb = (k, a = 1) => `rgba(${tone.map(v => Math.round(255 * clamp(v * k) ** (1 / 2.2))).join()},${a})`;
  const shake = F.shake * .006 * Math.sin(time * 61) * w, shut = clamp(lids) * (1 - F.sleep * .3), U = Math.min(h, w * .95), cx = w / 2 + lx * .13 * U + shake, cy = h * (.50 + F.y) - ly * .16 * U + F.shake * .005 * Math.cos(time * 47) * U; g.lineJoin = g.lineCap = 'round';
  if (F.dim > .01) for (const s of form.n === 1 ? [0] : [-1, 1]) {
    const small = s > 0 ? 1 - F.odd * .42 : 1 + F.odd * .10, a = F.wide * U * small * (form.wide ?? 1) * (1 - .10 * Math.abs(lx) * (Math.sign(lx) === s ? 0 : 1)), b = Math.max(.012 * U, F.high * U * small * (form.high ?? 1)), x = cx + s * F.x * U * (1 - .05 * Math.abs(lx)), y = cy + (s > 0 ? F.odd * .05 * U : 0), heart = clamp(F.heart), glow = mix(.35, 1, F.dim); g.save(); g.translate(x, y); g.scale(1 + .10 * shut, Math.max(.06, 1 - .94 * shut)); g.beginPath();
    eye(g, a, b, F.round * (form.round ?? 1), heart); g.clip();
    const f = g.createRadialGradient(0, -b * .15, b * .1, 0, 0, Math.max(a, b) * 1.15); f.addColorStop(0, rgb(1.0 * glow)); f.addColorStop(.62, rgb(.86 * glow)); f.addColorStop(1, rgb(.52 * glow)); g.fillStyle = f; g.fillRect(-a * 1.3, -b * 1.3, a * 2.6, b * 2.6);
    // Lids are the dark coming in from above and below.
    g.fillStyle = '#000'; if (F.top > .01 || Math.abs(F.tilt) > .01) { const t = -b + F.top * 2 * b, d = F.tilt * b * .85; g.beginPath(); g.moveTo(-a * 1.5, -b * 1.6); g.lineTo(a * 1.5, -b * 1.6); g.lineTo(a * 1.5, t + s * d * .9); g.lineTo(-a * 1.5, t - s * d * .9); g.fill(); }
    if (F.curve > .01) { g.beginPath(); g.ellipse(0, b * (1.02 + .55 * (1 - F.curve)), a * 1.45, b * 1.30 * F.curve + b * .02, 0, 0, 7); g.fill(); } if (F.low > .01) g.fillRect(-a * 1.5, b - F.low * 2 * b, a * 3, b * 2.2);
    if (F.work > .02) { const q = (time * .9) % 1, n = 4; g.globalAlpha = F.work; for (let i = 0; i < n; i++) { const p = ((i / n + q) % 1) * 2 - 1; g.fillRect(p * a * 1.1 - a * .07, -b * 1.2, a * .14, b * 2.4); } g.globalAlpha = 1; } g.restore();
    if (F.brow > .02 && shut < .5) { g.strokeStyle = rgb(.8, F.brow); g.lineWidth = .026 * U; g.beginPath(); g.moveTo(x - s * a * .9, y - b * 1.42); g.lineTo(x + s * a * .9, y - b * 1.20); g.stroke(); }
  }
  // Small signs beside the eyes: a row of lights that runs while it thinks, a question, a battery nearly empty.
  if (F.work > .02) { const n = 7, p = time * 6; for (let i = 0; i < n; i++) { const on = .25 + .75 * Math.max(0, Math.cos((p - i) / n * 6.283)) ** 3; g.fillStyle = rgb(on, F.work); g.beginPath(); g.arc(w / 2 + (i - (n - 1) / 2) * .062 * U, h * .77, .0165 * U, 0, 7); g.fill(); } }
  if (F.ask > .02) { g.strokeStyle = rgb(.95, F.ask); g.fillStyle = rgb(.95, F.ask); g.lineWidth = .032 * U; const x = w * .845, y = h * .235, r = .052 * U; g.beginPath(); g.arc(x, y, r, -Math.PI * .95, Math.PI * .28); g.quadraticCurveTo(x, y + r * 1.05, x, y + r * 1.75); g.stroke(); g.beginPath(); g.arc(x, y + r * 2.75, .0195 * U, 0, 7); g.fill(); }
  if (F.sleep > .02) { const x = w * .5, y = h * .815, a = .115 * U, b = .045 * U, low = .35 + .65 * (Math.sin(time * 3.2) > -.2 ? 1 : 0); g.strokeStyle = `rgba(255,120,70,${.8 * F.sleep})`; g.lineWidth = .015 * U; g.beginPath(); box(g, x - a, y - b, a * 2, b * 2, .016 * U); g.stroke(); g.fillStyle = `rgba(255,120,70,${.8 * F.sleep})`; g.fillRect(x + a + .010 * U, y - b * .45, .016 * U, b * .9); g.fillStyle = `rgba(255,70,40,${F.sleep * low})`; g.fillRect(x - a + .020 * U, y - b + .020 * U, a * .32, b * 2 - .040 * U); }
  g.restore();
}
function eye(g, a, b, round, heart) {
  if (heart > .5) { const k = 1 / 1.02; g.moveTo(0, b * k); g.bezierCurveTo(-a * .55, b * .52, -a * 1.12, b * .12, -a * 1.05, -b * .32); g.bezierCurveTo(-a * .98, -b * .88, -a * .28, -b * .98, 0, -b * .42); g.bezierCurveTo(a * .28, -b * .98, a * .98, -b * .88, a * 1.05, -b * .32); g.bezierCurveTo(a * 1.12, b * .12, a * .55, b * .52, 0, b * k); return; }
  box(g, -a, -b, a * 2, b * 2, Math.min(a, b) * (.35 + .65 * round));
}
function box(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
