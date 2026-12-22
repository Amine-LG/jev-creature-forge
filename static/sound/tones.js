// The instruments: small sounds made from sine waves and filtered noise. Every function takes (S, t, ...) where S = { ctx, out, wet } and t is the time on
// the audio clock. They all belong to one family: soft starts, round tops, notes from one five-tone scale, a short shared room.
export const SCALE = [0, 2, 4, 7, 9], TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const note = (root, step) => root * 2 ** ((SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);
export const dice = seed => { let s = seed >>> 0 || 1; return () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296); };

const NOISE = new WeakMap(); export function noise(ctx) { let b = NOISE.get(ctx); if (b) return b; b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = b.getChannelData(0), r = dice(7); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; NOISE.set(ctx, b); return b; }
export function room(ctx, seconds = .9) { const n = Math.floor(ctx.sampleRate * seconds), b = ctx.createBuffer(2, n, ctx.sampleRate), r = dice(3); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { const q = i / n; low += ((r() * 2 - 1) - low) * (.55 - .4 * q); d[i] = low * (1 - q) ** 3; } } const v = ctx.createConvolver(); v.buffer = b; return v; }

// A gain that rises gently and dies away; everything that sounds goes through one of these.
export function shape(S, t, peak, attack, hold, fade, { wet = .15, pan = 0 } = {}) {
  const { ctx } = S, g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.setValueAtTime(peak, t + attack + hold); g.gain.setTargetAtTime(0, t + attack + hold, fade / 4); let end = g;
  if (pan && ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = clamp(pan, -.7, .7); g.connect(end); } end.connect(S.out); if (wet && S.wet) { const w = ctx.createGain(); w.gain.value = wet; end.connect(w); w.connect(S.wet); } return g;
}
export function osc(S, t, type, from, to, seconds, into, bend = seconds) { const o = S.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(Math.max(20, from), t); if (to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + bend); o.connect(into); o.start(t); o.stop(t + seconds); return o; }
export function hiss(S, t, seconds, into, { type = 'bandpass', from = 1000, to = from, q = .8, rate = 1, at = 0 } = {}) { const n = S.ctx.createBufferSource(), f = S.ctx.createBiquadFilter(); n.buffer = noise(S.ctx); n.loop = true; n.playbackRate.value = rate; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); if (to !== from) f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + seconds); n.connect(f); f.connect(into); n.start(t, at % 1.9); n.stop(t + seconds + .02); return f; }

// How a material rings when it is struck: overtones [ratio, loudness, how long it lasts].
export const RING = { wood: [[1, 1, 1], [2.76, .28, .35], [5.4, .08, .16]], glass: [[1, 1, 1], [2.32, .5, .8], [4.25, .3, .55], [6.63, .12, .35]], metal: [[1, .8, 1], [1.52, .5, .9], [2.44, .42, .7], [3.9, .2, .5]], stone: [[1, 1, .5], [1.73, .4, .3], [2.9, .16, .16]], soft: [[1, 1, 1], [2, .16, .5]] };
export function strike(S, t, f, gain = .2, { ring = 'soft', length = .5, wet = .22, pan = 0, attack = .004 } = {}) { for (const [k, a, d] of RING[ring]) { if (f * k > 7500) continue; const s = length * d * Math.min(1.6, (440 / f) ** .3), g = shape(S, t, gain * a, attack, 0, s, { wet, pan }); osc(S, t, 'sine', f * k * 1.004, f * k, s * 1.6 + .05, g, .03); } }
export function thump(S, t, weight, gain = .5, { wet = .06, pan = 0 } = {}) { const f = 150 - 80 * weight, s = .1 + .26 * weight, g = shape(S, t, gain * (.35 + .65 * weight), .004, .005, s, { wet, pan }); osc(S, t, 'sine', f * 1.9, f * .62, s * 1.7, g, s * .5); }
export function rustle(S, t, seconds, gain, o = {}) { const g = shape(S, t, gain, o.attack ?? Math.min(.02, seconds * .3), seconds * .25, seconds * .7, { wet: o.wet ?? .08, pan: o.pan }); hiss(S, t, seconds * 1.4, g, o); }
