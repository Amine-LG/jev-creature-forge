// The score of a dance: eight-count phrases that the body and the music both read, so that a hit is seen and heard at the same moment.
// A dance goes groove, build-up, signature move, pause, groove again, a second build-up and a finishing pose, then starts again with other variations.
// Everything is worked out from (style, manner, seed) and a beat number. Nothing is remembered between two calls.
export const STYLES = ['groovy', 'robot', 'stomp', 'elegant', 'chaotic', 'moonwalk', 'breakdance'];
export const NAMES = { groovy: 'Groovy', robot: 'Robot', stomp: 'Heavy stomp', elegant: 'Elegant', chaotic: 'Chaotic', moonwalk: 'Moonwalk', breakdance: 'Breakdance' };

const PLAN = ['groove', 'groove', 'build', 'signature', 'pause', 'groove', 'build', 'signature', 'finish'], ENERGY = { groove: .55, build: .8, signature: 1, pause: .15, finish: .9 };
// bpm from calm to lively; swing 0 even .. 1 fully swung; hits: [beat, force] inside an eight-count.
const FEEL = {
  groovy: { bpm: [100, 118], swing: .3, plan: PLAN, hits: { groove: [[1, .5], [3, .7], [5, .5], [7, .7]], build: [[0, .4], [2, .5], [4, .6], [5, .65], [6, .75], [6.5, .8], [7, .9], [7.5, 1]], signature: [[0, 1], [2, .6], [3, .8], [4, 1], [6, .6], [7, .9]], pause: [[0, 1], [6, .5], [7, .8]], finish: [[0, .8], [2, .8], [4, 1], [6, 1]] } },
  robot: { bpm: [96, 112], swing: 0, plan: PLAN, hits: { groove: [[0, .8], [1, .6], [2, .8], [3, .6], [4, .8], [5, .6], [6, .8], [7, .6]], build: [[0, .5], [1, .6], [2, .7], [3, .75], [4, .8], [5, .85], [6, .9], [6.5, .9], [7, 1], [7.5, 1]], signature: [[0, 1], [1, .5], [2, 1], [3, .5], [4, 1], [4.5, .7], [5, .8], [6, 1]], pause: [[0, 1], [7, .6], [7.5, .7]], finish: [[0, .9], [1, .9], [2, .9], [4, 1]] } },
  stomp: { bpm: [72, 90], swing: .1, plan: ['groove', 'build', 'signature', 'groove', 'pause', 'signature', 'finish'], hits: { groove: [[0, 1], [2, .8], [4, 1], [6, .8]], build: [[0, .7], [2, .8], [4, .85], [5, .85], [6, .95], [7, 1]], signature: [[0, 1], [1, 1], [3, 1], [4, 1], [5, 1], [7, 1]], pause: [[0, 1], [4, .5]], finish: [[0, 1], [2, 1], [4, 1]] } },
  elegant: { bpm: [80, 96], swing: 0, plan: ['groove', 'groove', 'signature', 'groove', 'build', 'signature', 'pause', 'finish'], hits: { groove: [[0, .6], [4, .6]], build: [[0, .5], [2, .5], [4, .7], [6, .8], [7, .7]], signature: [[0, .8], [3, .5], [4, .9], [7, .6]], pause: [[0, .5]], finish: [[0, .7], [4, 1]] } },
  moonwalk: { bpm: [118, 118], swing: 0, plan: PLAN, hits: { groove: [[1, .7], [2, .5], [3, .5], [4, .9], [5, .6], [6, .5], [7, .7]], build: [[0, .5], [1, .5], [2, .5], [3, .6], [4, .7], [5, .8], [6, .9], [6.5, .9], [7, 1]], signature: [[1, .9], [2, .6], [3, .6], [4, 1], [6, 1], [7.5, .7]], pause: [[0, 1], [6, .6], [7, .7]], finish: [[1, .8], [2, .7], [5.5, .8], [7, 1]] } },
  breakdance: { bpm: [112, 112], swing: .1, plan: ['groove', 'build', 'signature', 'groove', 'pause', 'build', 'signature', 'finish'], hits: { groove: [[0, .8], [1, .6], [2, .8], [3, .6], [4, .8], [5, .6], [6, .8], [7, .7]], build: [[0, .9], [1, .6], [2, .7], [3, .7], [4, .8], [5, .8], [6, 1], [7, .8]], signature: [[0, .8], [1, 1], [2.5, .7], [4, 1], [5.75, 1], [7.5, .9]], pause: [[0, 1], [6, .6], [7, .8]], finish: [[0, .8], [1, .8], [2, .8], [3, .9], [4, 1]] } },
  chaotic: { bpm: [128, 146], swing: .12, plan: ['groove', 'signature', 'pause', 'build', 'signature', 'groove', 'build', 'signature', 'pause', 'finish'], hits: { groove: [[0, .8], [1.5, .7], [3, .8], [4.5, .7], [6, .8], [7.5, .6]], build: [[0, .6], [1, .6], [2, .7], [3, .7], [4, .8], [4.5, .8], [5, .85], [5.5, .85], [6, .9], [6.5, .9], [7, 1], [7.5, 1]], signature: [[0, 1], [.5, .6], [2, .9], [3.5, 1], [4, .6], [5.5, 1], [7, 1]], pause: [[0, 1], [5, .4], [7.5, 1]], finish: [[0, 1], [1, .8], [2, 1], [3, .8], [4, 1]] } },
};
// The first phrase after a style is chosen has its own hits: a hook that says which style this is before two seconds have passed.
const HOOK = { moonwalk: [[.75, .9], [2, .6], [3, .6], [4, 1], [5.75, 1], [7.5, .7]], breakdance: [[0, .8], [1, 1], [2.5, .7], [4.5, 1], [6.5, .8]], groovy: [[1, .8], [2, .8], [3, 1], [5.5, .7], [7, .6]], robot: [[1, 1], [2, .7], [3, .7], [4, .7], [5, .7], [5.5, .9], [6.5, .7], [7, .7]], stomp: [[2, 1], [4, 1], [6, .8]], elegant: [[1, .7], [3.5, .8], [5, .5]], chaotic: [[.5, .8], [1.5, 1], [3.25, 1], [4.25, .9], [6, .6], [7, .6]] };
const clamp = v => Math.max(0, Math.min(1, v)), num = (v, d) => Number.isFinite(v) ? clamp(v) : d;
const dice = (...n) => { let h = 2166136261; for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); h ^= h >>> 15; } return (h >>> 0) / 4294967296; };
export const seedOf = text => { let h = 7; for (const c of String(text ?? '')) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return h >>> 0; };

// Without Jev's answer (older creatures) the temperament decides.
export function styleOf(manner = {}) {
  if (STYLES.includes(manner?.dance)) return manner.dance; const m = k => num(manner?.[k], .5);
  const wish = { groovy: .55 + .5 * m('play') + .2 * m('energy') - .3 * m('nerves'), robot: .45 + .5 * (1 - m('grace')) + .3 * m('pride') - .4 * m('play'), stomp: .2 + .9 * m('weight') + .3 * m('menace') - .2 * m('grace'), elegant: .2 + .9 * m('grace') + .4 * m('pride') - .4 * m('energy'), chaotic: .1 + .8 * m('nerves') + .6 * m('energy') - .3 * m('weight') };
  return STYLES.reduce((a, b) => wish[b] > wish[a] ? b : a);
}

export function score(style, manner = {}, seed = 1) {
  const name = STYLES.includes(style) ? style : styleOf(manner), F = FEEL[name], lively = clamp(.5 + .5 * num(manner?.energy, .5) - .5 * num(manner?.weight, .5)), bpm = Math.round(F.bpm[0] + (F.bpm[1] - F.bpm[0]) * lively);
  const phrases = F.plan.map((kind, i) => ({ kind, beats: 8, energy: kind === 'groove' ? ENERGY.groove + .1 * Math.min(i, 3) : ENERGY[kind], accents: F.hits[kind].map(([beat, force]) => ({ beat, force })) }));
  const hook = { ...phrases[0], energy: .85, accents: HOOK[name].map(([beat, force]) => ({ beat, force })) };
  return { style: name, hook, bpm, swing: F.swing, seed: seed >>> 0, phrases, beats: phrases.length * 8 };
}

// Where a beat falls. `round` counts the repeats of the whole dance; `vary` (0..1) and `mirror` change from round to round, so no two rounds are the same.
export function at(S, beat) {
  const b = Math.max(0, beat), round = Math.floor(b / S.beats), inside = b - round * S.beats, index = Math.min(S.phrases.length - 1, Math.floor(inside / 8)), phrase = !round && !index && S.hook || S.phrases[index], local = inside - index * 8;
  let accent = 0, last = null, next = null; for (const a of phrase.accents) { if (a.beat <= local) last = a; else if (!next) next = a; const d = local - a.beat; if (d >= 0 && d < 1) accent = Math.max(accent, a.force * (1 - d) ** 2); }
  const energy = phrase.kind === 'build' ? phrase.energy * (.6 + .4 * local / 8) : phrase.energy;
  return { phrase, kind: phrase.kind, index, round, beat: local, accent, energy, last, next, vary: dice(S.seed, round, index), mirror: dice(S.seed, round, index, 5) > .5 };
}
// Straight time to swung time and back is the same function for body and music: the second half of every beat comes later.
export const swung = (S, beat) => { const i = Math.floor(beat), f = beat - i, m = .5 + S.swing / 6; return i + (f < m ? f * .5 / m : .5 + (f - m) * .5 / (1 - m)); };
export const beatAt = (S, ms, start) => Math.max(0, (ms - start) / 60000 * S.bpm);
export const timeOf = (S, beat, start) => start + beat * 60000 / S.bpm;
