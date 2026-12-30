// Insect parts sculpted by rule: name -> maker. See registry.js for what a maker returns.
const kinds = ['ant', 'bee', 'fly', 'beetle', 'ladybird', 'dragonfly', 'grasshopper', 'butterfly', 'mantis'], make = (what, kind) => () => import('./insect.js').then(m => m[what](kind));
const more = ['cockroach', 'mosquito', 'wasp', 'moth', 'tick', 'centipede'], add = (what, kind) => () => import('./small.js').then(m => m[what](kind));
export const insects = { ...Object.fromEntries(kinds.flatMap(k => [[`head_${k}`, make('head', k)], [`trunk_${k}`, make('trunk', k)]])), ...Object.fromEntries(more.flatMap(k => [[`head_${k}`, add('head', k)], [`trunk_${k}`, add('trunk', k)]])), leg_insect: make('leg', 'insect'), leg_grasshopper: make('leg', 'grasshopper'), arm_mantis: make('arm') };
