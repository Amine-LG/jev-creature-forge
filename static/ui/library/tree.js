// Versions form a tree: going on from an old one starts another way, and the others stay. The strip shows one way at a time.
const newest = (a, b) => b.at - a.at || 0;
export const children = (all, id) => all.filter(v => v.parent === id);
// Where a way ends when you always follow the newest version.
export function tip(all, id) { for (let next; (next = children(all, id).map((v, i) => ({ v, i })).sort((a, b) => newest(a.v, b.v) || b.i - a.i)[0]?.v);) id = next.id; return id; }
// The way through `now`, from the first version to its newest end. Each stop knows the other ways that leave from the same version.
export function way(all, now) {
  const by = new Map(all.map(v => [v.id, v])); let v = by.get(tip(all, by.has(now) ? now : all[0]?.id)); const out = [];
  for (; v; v = by.get(v.parent)) out.unshift({ v, ways: v.parent ? children(all, v.parent) : [v] }); return out;
}
// What a version is called: your exact words, or, for something you chose by hand, what it did.
export const words = v => v.words || v.changes.map(c => c.text).filter(Boolean).join('. ') || v.note || 'Changed by hand';
// What it did, when that says more than the words themselves.
export const did = v => { const t = v.words ? v.changes.map(c => c.text).filter(Boolean).join('. ') : ''; return t && t !== v.words ? t : ''; };
