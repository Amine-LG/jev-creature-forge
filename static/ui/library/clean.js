// Creatures that come from outside (a file, an older version of the app) are read field by field: only what is known, only plain data,
// only so much of it. Nothing from a file is ever used as HTML, and the server checks every genome again before it is built.
// No browser needed: the page, the tests and scripts/add-to-catalogue all use this file.
export const LIBRARY = 'creature-forge-library', CATALOGUE = 'creature-forge-catalogue', RECIPE = 'jev-creature-forge';
export const LIMITS = { file: 96e6, creatures: 2000, versions: 500, prompt: 1000, words: 1000, name: 120, note: 600, thumb: 120e3, nodes: 150e3, depth: 16, text: 4000 };
const KINDS = new Set(['new', 'edit', 'swap', 'part', 'place', 'open', 'ready']), SECRET = /^(api[_-]?key|authorization|secret|token|password)$/i, NEVER = new Set(['__proto__', 'constructor', 'prototype']);
const object = v => !!v && typeof v === 'object' && !Array.isArray(v), text = (v, most) => typeof v === 'string' ? v.slice(0, most) : '', time = v => Number.isFinite(v) && v > 0 && v < 8e12 ? Math.round(v) : 0;
const known = v => typeof v === 'string' && /^[\w-]{4,64}$/.test(v) ? v : '';
export const fresh = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

// A copy that holds nothing but plain values. Throws when it is too deep, too large, or carries something that looks like a key.
export function plain(v, room = { left: LIMITS.nodes }, depth = 0) {
  if (--room.left < 0 || depth > LIMITS.depth) throw new Error('too large');
  if (v === null || typeof v === 'boolean') return v; if (typeof v === 'number') return Number.isFinite(v) ? v : null; if (typeof v === 'string') { if (v.length > LIMITS.text) throw new Error('too large'); return v; }
  if (Array.isArray(v)) return v.map(x => plain(x, room, depth + 1)); if (typeof v !== 'object') return null;
  const out = {}; for (const [k, x] of Object.entries(v)) { if (NEVER.has(k) || x === undefined) continue; if (k.length > 120) throw new Error('too large'); if (SECRET.test(k) && typeof x === 'string' && x.length > 11) throw new Error('a key');      // one of Jev's possible answers is called "secret"; that is a number, not a key
    out[k] = plain(x, room, depth + 1); } return out;
}
export const picture = v => typeof v === 'string' && v.length <= LIMITS.thumb && /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/.test(v) ? v : '';
const told = v => (Array.isArray(v) ? v : []).filter(object).slice(0, 60).map(c => ({ part: text(c.part, 40), text: text(c.text, 300) })).filter(c => c.part || c.text);
const landed = v => (Array.isArray(v) ? v : []).filter(object).slice(0, 60).map(c => ({ text: text(c.text, 300), sure: Number.isFinite(c.sure) ? c.sure : null })).filter(c => c.text);

// Jev's questions and answers for this version, in the shape the tree shows them.
// Rows as ARCHITECTURE.md describes them, and the older items whose options are only texts.
const number = v => Number.isFinite(v) ? v : null, some = v => Array.isArray(v) ? v : [], key = v => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v).slice(0, 200) : '', source = v => ['jev', 'words', 'tap', 'code'].includes(v) ? v : 'code';
const options = v => some(v).slice(0, 250).map(o => typeof o === 'string' ? o.slice(0, 300) : object(o) ? { key: key(o.key), text: text(o.text, 300), p: number(o.p) } : null).filter(Boolean);
export const items = v => some(v).filter(object).slice(0, 150).map(i => 'winner' in i ? { id: text(i.id, 60), level: number(i.level) ?? text(i.level, 40), region: text(i.region, 40) || null, ask: text(i.ask, 400), options: options(i.options), winner: key(i.winner), second: key(i.second) || null, state: ['clear', 'close', 'flat'].includes(i.state) ? i.state : 'clear', source: source(i.source), did: text(i.did, 400), part: text(i.part, 40) || null, ...(object(i.rule) ? { rule: { name: text(i.rule.name, 40), says: text(i.rule.says, 300), was: key(i.rule.was) || null, became: key(i.rule.became) || null } } : {}) }
  : { id: text(i.id, 60), ask: text(i.ask, 400), options: options(i.options), more: number(i.more) ?? 0, value: text(i.value, 200), sure: number(i.sure), second: text(i.second, 200) || null, source: source(i.source) }).filter(i => i.ask && (i.winner || i.value));
export const tree = v => some(v).filter(object).slice(0, 12).map(s => ({ ...(Number.isFinite(s.level) ? { level: s.level } : {}), stage: text(s.stage, 40), title: text(s.title, 80), items: items(s.items) })).filter(s => s.items.length);
// What an edit understood, changed and left alone; and the one line of facts. Null when there is none.
export const change = c => object(c) ? { words: text(c.words, 1000), rows: items(c.rows), changes: some(c.changes).filter(object).slice(0, 60).map(x => ({ part: text(x.part, 40), text: text(x.text, 300) })).filter(x => x.text), stayed: some(c.stayed).filter(p => typeof p === 'string').slice(0, 40).map(p => p.slice(0, 40)), note: text(c.note, 600) } : null;
export const facts = f => object(f) ? { model: text(f.model, 60), calls: number(f.calls), ms: number(f.ms), cost: number(f.cost) } : null;

// One version, split in two: what the lists show, and what the creature is built from.
export function version(raw) {
  if (!object(raw) || !object(raw.genome) || !Object.keys(raw.genome).length) return null;
  const head = { id: known(raw.id) || fresh(), parent: known(raw.parent) || null, words: text(raw.words, LIMITS.words), kind: KINDS.has(raw.kind) ? raw.kind : 'edit', note: text(raw.note, LIMITS.note), changes: told(raw.changes), thumb: picture(raw.thumb), at: time(raw.at) };
  return { head, body: { id: head.id, genome: plain(raw.genome), decisions: Array.isArray(raw.decisions) ? plain(raw.decisions.slice(0, 2000)) : [], landed: landed(raw.landed), tree: tree(raw.tree), change: change(raw.change), facts: facts(raw.facts) } };
}
// One creature with all its versions. A version whose origin is missing hangs on the first one, so nothing is lost and there is never a ring.
export function creature(raw) {
  if (!object(raw) || typeof raw.prompt !== 'string' || !raw.prompt.trim() || raw.prompt.length > LIMITS.prompt) return null;
  const list = Array.isArray(raw.versions) ? raw.versions : [{ ...raw, id: null, parent: null, kind: 'open', words: raw.prompt, thumb: raw.picture }]; if (!list.length || list.length > LIMITS.versions) return null;
  const versions = [], bodies = [], ids = new Set(); for (const r of list) { const v = version(r); if (!v || ids.has(v.head.id)) continue; if (!ids.has(v.head.parent)) v.head.parent = versions[0]?.id || null; ids.add(v.head.id); versions.push(v.head); bodies.push(v.body); }
  if (!versions.length) return null; const now = Date.now(); for (const v of versions) v.at ||= time(raw.at) || now;
  return { head: { id: known(raw.id) || fresh(), prompt: raw.prompt, name: text(raw.name, LIMITS.name) || text(raw.genome?.card?.name, LIMITS.name), made: time(raw.made) || versions[0].at, at: time(raw.at) || versions.at(-1).at, now: ids.has(raw.now) ? raw.now : versions.at(-1).id, versions }, bodies };
}
// A whole file: a library, one creature for the catalogue, or one saved creature. Returns what could be read and how many could not.
export function read(words) {
  let d; try { d = JSON.parse(words); } catch { throw new Error('That file is not a saved creature.'); }
  if (!object(d) || ![LIBRARY, CATALOGUE, RECIPE].includes(d.format)) throw new Error('That file is not a saved creature.');
  const list = d.format === LIBRARY ? Array.isArray(d.creatures) ? d.creatures : [] : [d]; if (list.length > LIMITS.creatures) throw new Error('That file holds more creatures than this app can take in.');
  let bad = 0, key = false; const good = []; for (const raw of list) { let c = null; try { c = creature(raw); } catch (e) { key ||= e.message === 'a key'; } if (c) good.push(c); else bad++; }
  if (!good.length) throw new Error(key ? 'That file seems to contain a key, so it was not opened.' : 'No creature in that file could be read.'); return { good, bad };
}
