// Versions, "my creatures" and the ready-made catalogue. Nothing here asks Jev anything.
//
//   start({ onTrouble })                       once, after the first paint. onTrouble(text): one sentence when the browser cannot keep creatures.
//   record({ prompt, words, kind, name, genome, decisions, phenotype, landed, tree, change, facts, note, changes, picture }) → { id, version }
//        call it whenever a creature appears or changes. kind: 'new' (forged), 'open' (from a file), or a change of the one that stands:
//        'edit' (your words), 'swap' (Jev's second choice), 'part' (chosen in the part panel), 'place'. words: exactly what you typed, or ''.
//        tree: what the `done` event carries as `tree`, Jev's questions and answers.
//        picture: a function that makes one, such as () => viewer.picture({ width: 480, height: 480 }); it is called later, when the page is idle.
//   at(c)                                      the creature that stands now: what onOpen gave you, once it is really on screen; at(null) for the empty scene.
//   back()                                     on Undo: the version before the last change stands again. The undone version is kept.
//   mountTimeline(el, { onOpen, onWhy, onDraw })  the strip of versions; hidden while there is only one.
//   mountLibrary(el, { onOpen, onClose, onShow }) → { show('mine' | 'ready'), close() }      the drawer.
//        onOpen(c): c = { id, version, prompt, words, name, genome, decisions, landed, tree, change, facts, phenotype, thumb, ready }. Put c.prompt into the input, build it, then at(c).
//   catalogue()                                → the ready-made creatures: [{ id, file, shelf, prompt, edits, name, picture }]; loadReady(c) fetches one of them, frozen, when it is opened
//   forCatalogue({ prompt, name, genome, decisions, landed, tree, facts, picture })      downloads one file for scripts/add-to-catalogue.
import { file as ours } from '../files.js';
import { CATALOGUE, LIBRARY, LIMITS, fresh, picture as safe, plain, read, tree as safeTree, change as safeChange, facts as safeFacts } from './clean.js';
import { Store } from './store.js';
import { thumb, quiet } from './thumb.js';

let trouble = () => {}; export const store = new Store({ trouble: t => trouble(t) }), ears = new Set();
export const changed = fn => { ears.add(fn); return () => ears.delete(fn); }, tell = () => { for (const f of ears) f(); };
// { id, version, ready, base, before }: the one that stands. base: all of it, in case it must be kept from the start. before: for Undo.
export let here = null;
export function start({ onTrouble } = {}) { if (onTrouble) trouble = onTrouble; return store.ready().then(tell); }

const slim = list => (list || []).map(c => ({ part: c.part || '', text: c.text || '' })).filter(c => c.part || c.text), copy = v => v === undefined || v === null ? v : structuredClone(v);
const versionOf = (c, parent, kind, words) => { const id = fresh(); return { head: { id, parent, words: words || '', kind, note: c.note || '', changes: slim(c.changes), thumb: safe(c.thumb), at: Date.now() }, body: { id, genome: copy(c.genome), decisions: copy(c.decisions || []), landed: copy(c.landed || []), tree: safeTree(c.tree), change: safeChange(c.change), facts: safeFacts(c.facts), phenotype: copy(c.phenotype || null) } }; };
const whole = (c, kind) => { const v = versionOf(c, null, kind, c.prompt), now = v.head.at; return { head: { id: fresh(), prompt: c.prompt, name: c.name || '', made: now, at: now, now: v.head.id, versions: [v.head] }, bodies: [v.body] }; };

export function record(c) {
  const alone = !here || c.kind === 'new' || c.kind === 'open'; let id, v, done, before = null, origin = alone ? null : here.origin || null;
  if (alone) { const w = whole(c, c.kind === 'open' ? 'open' : 'new'); id = w.head.id; v = w.head.versions[0]; done = store.add(w.head, w.bodies); }
  else {
    // A ready-made creature, or one you deleted while it stood here, is kept from its beginning as soon as you change it.
    const first = whole(here.base, here.ready ? 'ready' : 'new'); if (here.id && !here.ready) { first.head.id = here.id; first.head.versions[0].id = first.bodies[0].id = here.version; }
    id = first.head.id; if (here.ready) origin = { id: here.id, version: first.head.versions[0].id }; before = here.ready ? { id, version: first.head.versions[0].id, ready: false, base: here.base, origin, before: null } : here;
    const mine = versionOf(c, before.version, c.kind || 'edit', c.words); v = mine.head; done = store.append(id, v, mine.body, first);
  }
  here = { id, version: v.id, ready: false, before, origin, base: { ...c, prompt: alone ? c.prompt : here.base.prompt, name: c.name || here?.base?.name || '', thumb: '' } };
  done.then(tell, e => console.error(e)); if (c.picture) done.then(quiet).then(() => thumb(c.picture)).then(t => { if (!t) return; if (here?.version === v.id) here.base.thumb = t; return store.thumb(id, v.id, t); }).then(tell).catch(e => console.warn('No small picture', e));
  return { id, version: v.id };
}
// Jev was asked and nothing changed: what that cost belongs to the version that stands there.
export function spent(facts) {
  if (!here) return; here.base = { ...here.base, facts }; const { version, ready } = here; if (ready || !version) return;
  store.act(async t => { const b = await t.get('bodies', version); if (b) await t.put('bodies', { ...b, facts: safeFacts(facts) }); }).catch(e => console.warn('The cost was not kept', e));
}
export function at(c) {
  if (!c) { here = null; tell(); return; }
  if (c.ready && here?.origin?.id === c.id) c = { id: here.id, version: here.origin.version };      // Undo back to the ready-made one: that is the first version of yours
  if (c.ready) { here = { id: c.id, version: null, ready: true, base: { ...c, thumb: safe(c.thumb) } }; const seat = here; if (!seat.base.thumb && c.picture) thumb(c.picture).then(t => { seat.base.thumb = t; }).catch(() => {}); tell(); return; }
  if (here?.id === c.id && here.version === c.version) return; const seat = here = { id: c.id, version: c.version, ready: false, origin: here?.id === c.id ? here.origin : null, base: c.genome ? c : here?.base || {} };
  if (!c.genome) load(c.id, c.version).then(full => { if (here === seat && full) seat.base = full; }); store.stand(c.id, c.version).then(tell);
}
// A version as the page needs it. The small lists stay out of the way: this is the only place that reads a whole body.
export async function load(id, version) {
  const c = await store.head(id), v = c?.versions.find(v => v.id === (version || c.now)) || c?.versions.at(-1); if (!v) return null; const b = await store.body(v.id); if (!b) return null;
  return { id: c.id, version: v.id, prompt: c.prompt, name: c.name, words: v.words, kind: v.kind, note: v.note, changes: v.changes, thumb: v.thumb, genome: b.genome, decisions: b.decisions, landed: b.landed || [], tree: b.tree || [], change: b.change || null, facts: b.facts || null, phenotype: b.phenotype || null, ready: false };
}
// All versions of the creature that stands here, the oldest first, without opening any of them.
// A ready-made one that was edited before it was frozen has two: as it was first, and as it stands here. `from` is empty then, because the page has all of it.
export async function versions() {
  if (here?.ready && here.base.change?.rows?.length) return [{ id: 'first', from: null, parent: null, words: here.base.prompt, kind: 'new', now: false }, { id: 'last', from: null, parent: 'first', words: here.base.change.words, kind: 'edit', now: true }];
  const c = here?.id && !here.ready ? await store.head(here.id) : null; return (c?.versions || []).map(v => ({ id: v.id, from: c.id, parent: v.parent, words: v.words, kind: v.kind, changes: v.changes || [], note: v.note, thumb: v.thumb, now: v.id === here.version }));
}
export function back() { const b = here?.before; if (!b) return null; here = b; store.stand(b.id, b.version).then(tell); return { id: b.id, version: b.version }; }
let ready = null;
export function catalogue() { return ready ??= fetch(ours('gallery/index.json')).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(l => l.map(c => ({ ...c, picture: ours(c.picture.replace('/static/', '')), ready: true }))).catch(() => { ready = null; return []; }); }
export async function loadReady(c) { const r = await fetch(ours(`gallery/${c.file}`)).catch(() => { throw new Error('The app cannot reach its server right now.'); }); if (!r.ok) throw new Error('This creature could not be loaded.'); const d = await r.json(); return { ...d, id: c.id, version: null, name: d.name || c.name, prompt: d.prompt || c.prompt, words: d.prompt || c.prompt, decisions: d.decisions || [], landed: d.landed || [], tree: d.tree || [], picture: c.picture, thumb: '', ready: true }; }

export function save(name, blob) { const url = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: url, download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(url), 20000); }
const file = t => String(t || 'creature').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'creature';
export async function forCatalogue(c) {
  const small = await thumb(c.picture).catch(() => ''); save(`${file(c.name || c.prompt)}.catalogue.json`, new Blob([JSON.stringify({ format: CATALOGUE, version: 1, prompt: c.prompt, name: c.name || '', genome: plain(c.genome), decisions: plain(c.decisions || []), landed: c.landed || [], tree: safeTree(c.tree), change: safeChange(c.change), facts: safeFacts(c.facts), picture: small })], { type: 'application/json' }));
}
// All of it in one file, written creature by creature so that a large collection does not fill the memory twice.
export async function pack() {
  const list = await store.list(), parts = [`{"format":"${LIBRARY}","version":1,"creatures":[`]; for (const [i, c] of list.entries()) { const versions = []; for (const v of c.versions) { const b = await store.body(v.id); if (b) versions.push({ ...v, genome: b.genome, decisions: b.decisions, landed: b.landed || [], tree: b.tree || [], change: b.change || null, facts: b.facts || null }); } parts.push((i ? ',\n' : '\n') + JSON.stringify({ id: c.id, prompt: c.prompt, name: c.name, made: c.made, at: c.at, now: c.now, versions })); await new Promise(ok => setTimeout(ok)); }
  parts.push('\n]}'); return { blob: new Blob(parts, { type: 'application/json' }), count: list.length };
}
export async function exportAll() { const { blob, count } = await pack(); if (count) save(`my-creatures-${new Date().toISOString().slice(0, 10)}.json`, blob); return count; }
export async function importFile(f) {
  if (f.size > LIMITS.file) throw new Error('That file is too large.'); const { good, bad } = read(await f.text()); const n = { new: 0, more: 0, same: 0, bad }; for (const c of good) n[await store.bring(c)]++; tell(); return n;
}
export { mountTimeline } from './timeline.js'; export { mountLibrary } from './drawer.js';
