// Insect parts sculpted by rule: name -> maker. See registry.js for what a maker returns.
const kinds = ['ant', 'bee', 'fly', 'beetle', 'ladybird', 'dragonfly', 'grasshopper', 'butterfly', 'mantis'], make = (what, kind) => () => import('./insect.js').then(m => m[what](kind));
export const insects = { ...Object.fromEntries(kinds.flatMap(k => [[`head_${k}`, make('head', k)], [`trunk_${k}`, make('trunk', k)]])), leg_insect: make('leg', 'insect'), leg_grasshopper: make('leg', 'grasshopper'), arm_mantis: make('arm') };
