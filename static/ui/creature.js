// One place that hears of every creature: a new one, an opened one, a change, a step back, another place to live.
//   creatures.on(e => ...)   e: { kind: 'new' | 'open' | 'edit' | 'part' | 'swap' | 'place' | 'undo' | 'plain', prompt, words, genome, decisions, phenotype, landed, note, changes, name }
//   prompt: what the creature was asked to be, exactly as it was said.   words: what was typed just now, '' when nothing was.
//   creatures.now            the last event, or null while the scene is empty
const heard = new Set();
export const creatures = {
  now: null,
  on(fn) { heard.add(fn); return () => heard.delete(fn); },
  tell(e) { this.now = e; for (const fn of [...heard]) try { fn(e); } catch (x) { console.error(x); } },
};
