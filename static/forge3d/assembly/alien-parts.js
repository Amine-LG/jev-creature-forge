// Alien parts sculpted by rule: name -> maker. See registry.js for what a maker returns.
const from = (what, kind) => () => import('./alien.js').then(m => m[what](kind));
export const aliens = { ...Object.fromEntries(['stilt', 'lantern', 'prism', 'maw', 'coral'].flatMap(k => [[`head_${k}`, from('head', k)], [`trunk_${k}`, from('trunk', k)]])), leg_stilt: from('leg', 'stilt'), leg_prism: from('leg', 'prism'), leg_coral: from('leg', 'coral'), tail_prism: from('tail') };
