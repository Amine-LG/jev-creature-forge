// Every creature gets its own voice, worked out from its size, its material and its temperament: a glass moth chimes, a stone beast rumbles.
import { SCALE, clamp, dice, hiss, note, osc, rustle, shape, strike, thump } from './tones.js';
const RINGING = { glass: 'glass', crystal: 'glass', ice: 'glass', metal: 'metal', gold: 'metal', stone: 'stone', lava: 'stone', bark: 'wood' };
// What Jev hears in it -> how that is made here, where it lies, how long, how hard the throat shakes (times a second, how deep), how far each call falls or rises, how far the mouth is open.
const SAID = {                        // near: where such a voice usually lies, in Hz; the body it comes from moves it halfway towards its own pitch
  growl: { kind: 'throat', near: 147, long: 1.5, shake: [27, .42], bend: .86 }, roar: { kind: 'throat', near: 160, long: 2.4, shake: [21, .30], bend: .62, loud: 1.35, open: 1, mouth: 1.7 }, purr: { kind: 'throat', near: 85, long: 3.2, shake: [23, .55], bend: 1.02, loud: .7, mouth: .3 },
  squeak: { kind: 'throat', near: 1270, long: .55, shake: [7, .06], bend: 1.35 }, croak: { kind: 'throat', near: 125, long: .8, shake: [38, .55], bend: .92, twice: true }, chirp: { kind: 'chirp', near: 300 }, hiss: { kind: 'hiss', near: 240, long: 1.6 }, click: { kind: 'clicks', near: 300 },
  chime: { kind: 'ringing', ring: 'glass', near: 620 }, rumble: { kind: 'ringing', ring: 'stone', near: 45, long: 2.4 }, whisper: { kind: 'breath', near: 200 },
};
export const VOICES = Object.keys(SAID), KINDS = [...new Set(Object.values(SAID).map(v => v.kind))];          // a new voice needs no code: an entry of library/voices.json may give the values of such a row itself
export const PLAIN = { size: .8, pitch: 230, kind: 'throat', ring: 'soft', manner: {}, seed: 5, root: 196 };

export function voiceOf(ph, seed = 1) {
  if (!ph) return PLAIN; const m = { energy: .5, pride: .4, nerves: .3, weight: .5, grace: .5, menace: .25, play: .4, ...(ph.manner || {}) }, size = clamp(ph.height_m || .8, .03, 12), stuff = ph.looks?.all?.material || (typeof ph.material === 'string' ? ph.material : ph.material?.kind) || ph.cover || 'fur', cover = String(stuff);
  const said = KINDS.includes(m.voice?.kind) ? m.voice : typeof m.voice === 'string' && Object.hasOwn(SAID, m.voice) ? SAID[m.voice] : null, ring = RINGING[cover] || 'soft', kind = said ? said.kind : RINGING[cover] ? 'ringing' : cover === 'feathers' ? 'chirp' : cover === 'chitin' ? 'clicks' : cover === 'slime' ? 'blob' : cover === 'smoke' || cover === 'energy' ? 'breath' : cover === 'scales' ? 'hiss' : 'throat';
  const own = 210 * size ** -.62 * (ring === 'glass' ? 2.1 : ring === 'stone' ? .55 : 1), pitch = said ? clamp(Math.sqrt(own * clamp(said.near || own, 30, 2000)), 52, 1100) : clamp(own, 52, 900); let root = pitch; while (root > 233) root /= 2; while (root < 116) root *= 2;
  return { size, pitch, kind, ring, said, chime: said?.ring || ring, shell: cover === 'chitin', manner: m, seed, root };                                    // `root` keeps the page's sounds and the dance in the creature's own key
}

// One call of the creature. mood: 'hello' when it appears, 'poke' when it is touched, 'hum' small and private.
export function call(S, t, v, mood = 'poke', gain = 1) {
  const m = v.manner, r = dice(v.seed * 31 + (mood === 'poke' ? Math.floor(t * 7) : 1)), n = mood === 'hum' ? 1 : Math.round(1 + 2.2 * m.energy + 1.6 * m.nerves - 1.2 * m.weight + (mood === 'hello' ? .6 : 0) + r() * .8), count = v.said?.long > 1.4 ? clamp(Math.round(n * .5), 1, 2) : clamp(n, 1, 5), beat = clamp(.26 - .12 * m.energy - .06 * m.nerves + .16 * m.weight, .07, .42), up = mood === 'poke' ? 1.18 : 1; let at = t;
  for (let i = 0; i < count; i++) { const last = i === count - 1, lift = 1 + (m.play - .4) * .5 * (i % 2 ? 1 : -.4) + (r() - .5) * .16, f = v.pitch * up * lift, long = beat * (last ? 1.5 + m.pride : 1) * (v.said?.long ? Math.min(v.said.long, .9 / beat) : 1), g = gain * (last ? 1 : .75) * (v.said?.loud || 1); syllable(S, at, v, f, long, g, r); if (v.said?.twice) syllable(S, at + long * .95, v, f * .9, long, g, r); if (v.said && v.kind !== 'ringing' && v.ring !== 'soft') strike(S, at, note(clamp(v.root * 2, 60, 760), i), (v.kind === 'throat' || v.kind === 'chirp' ? .05 : .012) * gain, { ring: v.ring, length: .5, wet: .35 }); at += Math.max(beat, v.said?.long ? long * (v.said.twice ? 1.8 : .8) : 0) * (1.05 + .5 * r()); } return at - t + beat;
}
function syllable(S, t, v, f, long, gain, r) {
  const m = v.manner;
  if (v.kind === 'ringing') { const step = Math.floor(r() * 5); strike(S, t, note(clamp(v.pitch, 60, 760), step), .2 * gain, { ring: v.chime || v.ring, length: (v.chime || v.ring) === 'stone' ? .5 : 1.3, wet: .4 }); if ((v.chime || v.ring) === 'stone') { thump(S, t, .9, .5 * gain, { wet: .3 }); rustle(S, t, long * 1.6, (v.said ? .34 : .08) * gain, { type: 'lowpass', from: v.said ? 260 : 420, to: 130, wet: .3 }); } return; }
  if (v.kind === 'chirp') { const hz = clamp(f * 2.6, 240, 2400), g = shape(S, t, .13 * gain, .012, long * .3, long * .5, { wet: .3 }), o = osc(S, t, 'sine', hz * (1 + .35 * m.play), hz * (.7 + .5 * r()), long * 1.6, g, long); const w = S.ctx.createOscillator(), d = S.ctx.createGain(); w.frequency.value = 18 + 16 * m.nerves; d.gain.value = hz * .07; w.connect(d); d.connect(o.frequency); w.start(t); w.stop(t + long * 1.6); if (v.size > .5) { const g2 = shape(S, t, .12 * gain, .02, long * .4, long * .5, { wet: .3 }); osc(S, t, 'triangle', hz * .25, hz * .2, long * 1.6, g2, long); } return; }
  if (v.kind === 'clicks') { const n = 3 + Math.round(4 * r()); for (let i = 0; i < n; i++) strike(S, t + i * (.028 + .02 * r()), clamp(f * 2 * (1 + .12 * i), 160, 1500), .12 * gain, { ring: 'wood', length: .09, wet: .2 }); return; }
  if (v.kind === 'hiss' && v.said) return void rustle(S, t, long * 1.5, .26 * gain, { from: clamp(4200 * v.size ** -.2, 2400, 5200), to: 2600, q: .7, attack: long * .25, wet: .2 });         // air alone, no tone
  if (v.kind === 'hiss') rustle(S, t, long * 1.5, .1 * gain, { from: clamp(1500 * v.size ** -.2, 700, 2600), to: 900, q: .9, attack: long * .3, wet: .2 });
  if (v.kind === 'breath' && v.said) return void rustle(S, t, long * 2.4, .22 * gain, { from: clamp(f * 3, 500, 1500), to: clamp(f * 4, 700, 2000), q: 1.4, attack: long, wet: .5 });
  if (v.kind === 'breath') { rustle(S, t, long * 2.4, .12 * gain, { from: clamp(f * 2, 180, 1200), to: clamp(f * 3, 260, 1700), q: 3.5, attack: long, wet: .5 }); strike(S, t + long * .4, clamp(f, 90, 700), .07 * gain, { length: 1.1, wet: .6, attack: long * .5 }); return; }
  // A throat: a buzzing source through two moving resonances; big ones growl, small ones squeak. A blob wobbles instead.
  const { ctx } = S, dur = long * (v.kind === 'blob' ? 1.3 : 1.2), g = shape(S, t, (v.kind === 'hiss' ? .09 : .2) * gain, dur * .16, dur * .4, dur * .5, { wet: .18 }), low = ctx.createBiquadFilter(), a = ctx.createBiquadFilter(), mix = ctx.createGain(), size = clamp(v.size ** -.28, .55, 1.7);
  low.type = 'lowpass'; low.frequency.value = clamp(1500 * size, 700, 2600) * (v.said?.mouth || 1); a.type = 'peaking'; a.Q.value = 3; a.gain.value = 13; a.frequency.setValueAtTime(420 * size, t); a.frequency.linearRampToValueAtTime((820 + 300 * m.play + (v.said?.open ? 420 : 0)) * size, t + dur * .4); a.frequency.linearRampToValueAtTime(380 * size, t + dur * 1.2); mix.gain.value = .55; a.connect(low); low.connect(mix); mix.connect(g);
  const o = osc(S, t, v.kind === 'blob' ? 'sine' : f < 160 ? 'sawtooth' : 'triangle', f * (.86 + .2 * m.nerves), f, dur * 2, a, dur * .3); o.frequency.exponentialRampToValueAtTime(Math.max(30, f * (v.said?.bend || .62 + .5 * m.play)), t + dur * 1.3); osc(S, t, 'sine', f * .5, f * .42, dur * 1.8, g, dur);
  const shake = ctx.createOscillator(), depth = ctx.createGain(); shake.frequency.value = v.said?.shake ? v.said.shake[0] : v.kind === 'blob' ? 9 : m.menace > .5 || f < 110 ? 24 : 6 + 8 * m.nerves; if (shake.frequency.value > 20) { depth.gain.value = v.said?.shake?.[1] || .3; shake.connect(depth); depth.connect(mix.gain); } else { depth.gain.value = f * (v.kind === 'blob' ? .22 : .02 + .05 * m.nerves); shake.connect(depth); depth.connect(o.frequency); } shake.start(t); shake.stop(t + dur * 2);
}

// A foot lands. weight 0..1, ground is the habitat's name.
const GROUND = { snow: [2100, 1300, .16, .10], desert: [1300, 700, .12, .07], forest: [1700, 900, .11, .06], swamp: [520, 210, .16, .10], water: [480, 900, .2, .06], cave: [900, 500, .05, .04], ruins: [1100, 600, .05, .045], volcano: [1050, 380, .08, .065], studio: [800, 480, .04, .03] };
export function step(S, t, v, { weight = .4, ground = 'studio', side = 0 } = {}) {
  const [from, to, long, gain] = GROUND[ground] || GROUND.studio, big = clamp(.25 * Math.log2(1 + 6 * v.size) * (.5 + weight), .05, 1), pan = side * .25, hard = ground === 'cave' || ground === 'ruins' || ground === 'volcano' || ground === 'studio';
  thump(S, t, big, .05 + .3 * big, { pan, wet: ground === 'cave' ? .35 : .05 }); rustle(S, t, long * (.6 + .8 * big), gain * (.4 + .8 * big), { from, to, q: .7, pan, wet: ground === 'cave' ? .4 : .06 });
  if (hard && v.ring !== 'soft') strike(S, t, note(v.root * 2, Math.floor(weight * 5)), .035 + .05 * big, { ring: v.ring, length: .22, pan, wet: .25 }); else if (hard && v.shell) strike(S, t, 700, .03, { ring: 'wood', length: .05, pan });
}
