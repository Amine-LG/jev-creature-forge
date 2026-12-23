// A choice becomes one order in the creature's list of edits. The same kind of choice for the same part replaces the one before it.
const TONES = new Set(['darker', 'lighter']), tone = o => o.do === 'paint' && TONES.has(o.value);
const same = (a, b) => a.do === b.do && (a.part || '') === (b.part || '') && tone(a) === tone(b) && (a.do !== 'don' || a.value === b.value)
  && (a.do !== 'hair' && a.do !== 'beard' || !a.value === !b.value);

// edits: the creature's list, never changed itself. order: from /api/choices.
export function withOrder(edits, order) {
  let out = tone(order) ? [...edits] : edits.filter(o => !same(o, order));
  if (order.do === 'paint' && order.part === 'coat' && !tone(order)) out = out.filter(o => !(o.do === 'paint' && o.part === 'coat'));
  if ('from' in order || 'kind' in order || order.on) {                          // a new shape keeps the size that was chosen for the old one
    const sized = out.filter(o => o.do === 'scale' && o.part === order.do); return [...out.filter(o => !sized.includes(o)), order, ...sized];
  }
  return [...out, order];
}
// A size counts from how the creature was born, so an earlier size of this part goes. No order: back to that size.
export const withSize = (edits, part, order) => [...edits.filter(o => !(o.do === 'scale' && o.part === part)), ...(order ? [order] : [])];
// Several things stand on a back at once (wings, a shell, spines, a sail): each replaces only its own kind.
const slot = o => o.do !== 'back' ? `${o.do} ${o.part || ''}` : o.kind === 'sail' ? 'sail' : o.from ? 'from' : 'rough';
export const withBack = (edits, orders) => orders.reduce((out, o) => [...out.filter(x => slot(x) !== slot(o) && !(o.do === 'wings' && x.part === 'wings' && (x.do === 'count' || x.do === 'scale'))), o], edits);
export const withoutPart = (edits, places) => edits.filter((_, i) => !places.includes(i));
// A shape of the library can take several orders. Those of the described shape that was there before it go first.
export function withShape(edits, orders, before = []) {
  const plain = o => JSON.stringify(Object.entries(o).filter(([k]) => k !== 'who').sort()), gone = new Set(before.map(plain)); return orders.reduce(withOrder, edits.filter(o => !gone.has(plain(o))));
}
