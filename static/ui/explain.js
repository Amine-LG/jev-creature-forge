// Why each part looks the way it does. Comes from the server's `explain`; older answers are read from `why` and the recorded probabilities. Nothing here is made up.
import { NAMES } from './words.js';
const NEAR = { muzzle: 'head', trunk: 'muzzle', tusks: 'muzzle', shell: 'back', beak: 'muzzle', eyes: 'head', ears: 'head', horns: 'head', mane: 'neck', neck: 'body', back: 'coat', belly: 'coat', arms: 'legs', feet: 'legs', wings: 'body', tail: 'body', fin: 'body', coat: 'body' };
export const sureness = p => p >= .93 ? 'certain' : p >= .78 ? 'nearly certain' : p >= .6 ? 'fairly sure' : p >= .45 ? 'leaning that way' : 'a close call';
export const sentence = text => !text ? '' : /[.!?]$/.test(text) ? text : text + '.';

export function explained({ explain, phenotype, decisions, alternatives } = {}) {
  if (Array.isArray(explain) && explain.length) return explain.filter(e => e?.text && e.part);
  return Object.entries(phenotype?.why || {}).flatMap(([part, list]) => (list || []).map(({ text, kind, gene }) => {
    const from = kind === 'jev' || kind === 'words' ? kind : 'code', d = from === 'jev' && (decisions || []).findLast?.(d => d.gene === gene && d.probabilities), p = d && Object.values(d.probabilities).filter(v => typeof v === 'number'), other = from === 'jev' && (alternatives || []).find(x => x.gene === gene), second = other?.options?.find(o => o.value !== other.current);
    return { part, text, from, sure: p?.length ? Math.max(...p) : null, gene, runner: second ? { value: second.value, label: String(second.value).replaceAll('_', ' '), sure: second.p } : null };
  }));
}
export const reasons = (state, part) => explained(state).filter(e => e.part === part);
// The best reason for a part; the nearest part answers when this one has nothing to say.
export function reason(state, part) { const all = explained(state); for (let p = part, n = 0; p && n < 4; p = NEAR[p], n++) { const found = all.filter(e => e.part === p); if (found.length) return found.find(e => e.runner) && found[0].from === 'code' ? found.find(e => e.runner) : found[0]; } return null; }
export const parts = state => { const all = explained(state); return Object.keys(NAMES).filter(p => all.some(e => e.part === p)); };
// How the reason came about, in a few words.
export const origin = e => e.from === 'words' ? 'You asked for it.' : e.from === 'jev' ? typeof e.sure === 'number' ? `Jev decided this: ${sureness(e.sure)}.` : 'Jev decided this.' : 'Worked out by code.';
