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

// One version, split in two: what the lists show, and what the creature is built from.
export function version(raw) {
  if (!object(raw) || !object(raw.genome) || !Object.keys(raw.genome).length) return null;
  const head = { id: known(raw.id) || fresh(), parent: known(raw.parent) || null, words: text(raw.words, LIMITS.words), kind: KINDS.has(raw.kind) ? raw.kind : 'edit', note: text(raw.note, LIMITS.note), changes: told(raw.changes), thumb: picture(raw.thumb), at: time(raw.at) };
  return { head, body: { id: head.id, genome: plain(raw.genome), decisions: Array.isArray(raw.decisions) ? plain(raw.decisions.slice(0, 2000)) : [], landed: landed(raw.landed) } };
}
// One creature with all its versions. A version whose origin is missing hangs on the first one, so nothing is lost and there is never a ring.
export function creature(raw) {
  if (!object(raw) || typeof raw.prompt !== 'string' || !raw.prompt.trim() || raw.prompt.length > LIMITS.prompt) return null;
  const list = Array.isArray(raw.versions) ? raw.versions : [{ ...raw, id: null, parent: null, kind: 'open', words: raw.prompt, thumb: raw.picture }]; if (!list.length || list.length > LIMITS.versions) return null;
  const versions = [], bodies = [], ids = new Set(); for (const r of list) { const v = version(r); if (!v || ids.has(v.head.id)) continue; if (!ids.has(v.head.parent)) v.head.parent = versions[0]?.id || null; ids.add(v.head.id); versions.push(v.head); bodies.push(v.body); }
  if (!versions.length) return null; const now = Date.now(); for (const v of versions) v.at ||= time(raw.at) || now;
  return { head: { id: known(raw.id) || fresh(), prompt: raw.prompt, name: text(raw.name, LIMITS.name), made: time(raw.made) || versions[0].at, at: time(raw.at) || versions.at(-1).at, now: ids.has(raw.now) ? raw.now : versions.at(-1).id, versions }, bodies };
}
// A whole file: a library, one creature for the catalogue, or one saved creature. Returns what could be read and how many could not.
export function read(words) {
  let d; try { d = JSON.parse(words); } catch { throw new Error('That file is not a saved creature.'); }
  if (!object(d) || ![LIBRARY, CATALOGUE, RECIPE].includes(d.format)) throw new Error('That file is not a saved creature.');
  const list = d.format === LIBRARY ? Array.isArray(d.creatures) ? d.creatures : [] : [d]; if (list.length > LIMITS.creatures) throw new Error('That file holds more creatures than this app can take in.');
  let bad = 0, key = false; const good = []; for (const raw of list) { let c = null; try { c = creature(raw); } catch (e) { key ||= e.message === 'a key'; } if (c) good.push(c); else bad++; }
  if (!good.length) throw new Error(key ? 'That file seems to contain a key, so it was not opened.' : 'No creature in that file could be read.'); return { good, bad };
}
