// Who made the sculptures this creature is built from. Reads the plan, so a new body plan needs no change here.
const LIST = '/static/assets3d/credits.json';
let list; export const loadCredits = () => list ??= fetch(LIST).then(r => { if (!r.ok) throw new Error('The list of credits is missing'); return r.json(); }).catch(e => { list = null; throw e; });

export function usedParts(ph) {
  const found = new Set(), walk = v => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'part' && typeof x === 'string') found.add(x); else walk(x); } };
  walk(ph.plan); if (/antlers|palmate/.test(ph.parts?.horns?.kind)) found.add('antler'); return [...found].sort();
}
// Every source once, with the parts it gave. An unlisted part is reported, never skipped in silence.
export function creditsFor(ph, book) {
  const sources = new Map(), missing = []; for (const part of usedParts(ph)) { if (book.grown.includes(part)) continue; const id = book.parts[part]; if (!id || !book.sources[id]) { missing.push(part); continue; } if (!sources.has(id)) sources.set(id, { ...book.sources[id], parts: [] }); sources.get(id).parts.push(part); } return { sources: [...sources.values()], missing };
}
export const oneLine = ({ sources }) => sources.map(s => `"${s.title}" by ${s.author} (${s.url}), ${s.licence}, modified`).join('; ');
export function creditsText(credits, { title, about = [] }) {
  const lines = [title, 'Made with Jev Creature Forge.', '']; if (credits.sources.length) lines.push('CREDITS. Keep this list with the model.', 'Parts of this creature were made from sculptures shared under a Creative Commons licence.', 'You may use and sell the result, as long as you credit these authors and say the work was modified.', ''); else lines.push('No outside sculpture was used in this creature.', '');
  for (const s of credits.sources) lines.push(`"${s.title}" by ${s.author}`, `  ${s.url}`, `  Licence: ${s.licence}, ${s.licence_url}`, `  Used for: ${s.parts.map(p => p.replaceAll('_', ' ')).join(', ')}`, `  ${s.changes}`, '');
  if (credits.missing.length) lines.push(`WARNING: no author is recorded for: ${credits.missing.join(', ')}. Ask before you publish this model.`, ''); return [...lines, ...about].join('\r\n') + '\r\n';
}
