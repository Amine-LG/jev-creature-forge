// Your creatures, kept in this browser (IndexedDB). Two drawers: `creatures` holds what the lists show, `bodies` holds the genome and
// Jev's answers of every version. When the browser cannot keep more, new creatures stay in memory until the page closes, and `trouble` says so.
import { creature, fresh } from './clean.js';
const NAME = 'creature-forge', OLD = 'creature-forge-shelf', DRAWERS = ['creatures', 'bodies', 'meta'];
export const FULL = 'This browser has no room for more creatures. New ones stay until you close the page: export them, or delete some.', NONE = 'This browser does not let the app keep creatures. They stay until you close the page: export the ones you like.';
const asked = r => new Promise((yes, no) => { r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });

export class Store {
  constructor({ idb, storage, trouble = () => {} } = {}) { this.idb = idb; this.storage = storage; this.trouble = trouble; this.loose = Object.fromEntries(DRAWERS.map(d => [d, new Map()])); this.queue = Promise.resolve(); this.said = ''; }
  ready() { return this.opened ??= this.start(); }
  async start() {
    try { const r = (this.idb ?? globalThis.indexedDB).open(NAME, 1); r.onupgradeneeded = () => { for (const d of DRAWERS) if (!r.result.objectStoreNames.contains(d)) r.result.createObjectStore(d, { keyPath: 'id' }); }; r.onblocked = () => {}; this.db = await asked(r); this.db.onversionchange = () => { this.db.close(); this.db = null; }; }
    catch { this.db = null; this.tell(NONE); }
    await this.moved().catch(e => console.warn(e)); await this.sweep().catch(e => console.warn(e));
  }
  tell(text) { if (this.said !== text) { this.said = text; this.trouble(text); } }
  // Everything that writes runs one after the other, and wholly or not at all. If the browser refuses, the same work is done in memory.
  act(work) { const mine = this.queue.then(() => this.ready()).then(() => this.write(work)); this.queue = mine.catch(() => {}); return mine; }
  async write(work) {
    if (this.db && !this.kept()) try {
      const t = this.db.transaction(DRAWERS, 'readwrite'), end = new Promise((yes, no) => { t.oncomplete = yes; t.onabort = () => no(t.error || new Error('refused')); }), box = d => t.objectStore(d); end.catch(() => {});
      let out; try { out = await work({ get: (d, id) => asked(box(d).get(id)), put: (d, v) => asked(box(d).put(v)), del: (d, id) => asked(box(d).delete(id)), all: d => asked(box(d).getAll()) }); } catch (e) { try { t.abort(); } catch { /* over already */ } throw e; }
      await end; return out;
    } catch (e) { if (!(e instanceof DOMException) && e?.message !== 'refused') throw e; console.warn(e); this.tell(e.name === 'QuotaExceededError' || !e.name ? FULL : NONE); }
    const out = await work({ get: (d, id) => this.look(d, id), put: async (d, v) => { this.loose[d].set(v.id, v); }, del: (d, id) => this.drop(d, id), all: d => this.every(d) }); return out;
  }
  kept() { return DRAWERS.some(d => this.loose[d].size); }
  async look(d, id) { return this.loose[d].get(id) ?? (this.db ? asked(this.db.transaction(d).objectStore(d).get(id)) : undefined); }
  async every(d) { const rows = this.db ? await asked(this.db.transaction(d).objectStore(d).getAll()) : []; return [...rows.filter(r => !this.loose[d].has(r.id)), ...this.loose[d].values()]; }
  async drop(d, id) { this.loose[d].delete(id); if (this.db) await asked(this.db.transaction(d, 'readwrite').objectStore(d).delete(id)); }
  // Room was made: what waited in memory goes into the browser after all.
  async settle() {
    if (!this.db || !this.kept()) return; const wait = this.loose; this.loose = Object.fromEntries(DRAWERS.map(d => [d, new Map()])); const rows = DRAWERS.flatMap(d => [...wait[d].values()].map(v => [d, v]));
    try { const t = this.db.transaction(DRAWERS, 'readwrite'), end = new Promise((yes, no) => { t.oncomplete = yes; t.onabort = () => no(t.error); }); for (const [d, v] of rows) t.objectStore(d).put(v); await end; this.said = ''; } catch { this.loose = wait; }
  }

  // The newest first. A creature you deleted a moment ago is not in the list, but can still come back.
  async list() { await this.ready(); await this.queue; return (await this.every('creatures')).filter(c => !c.gone).sort((a, b) => b.at - a.at); }
  async head(id) { await this.ready(); await this.queue; return this.look('creatures', id); }
  async body(id) { await this.ready(); await this.queue; return this.look('bodies', id); }
  add(head, bodies) { return this.act(async t => { for (const b of bodies) await t.put('bodies', b); await t.put('creatures', head); }); }
  // Another tab may have added versions meanwhile, so the list is read and written in one go.
  append(id, version, body, first) { return this.act(async t => { let c = await t.get('creatures', id); if (!c) { c = first?.head; if (!c) return false; for (const b of first.bodies) await t.put('bodies', b); } await t.put('bodies', body); await t.put('creatures', { ...c, gone: 0, versions: [...c.versions.filter(v => v.id !== version.id), version], now: version.id, at: version.at }); return true; }); }
  change(id, work) { return this.act(async t => { const c = await t.get('creatures', id); if (c) await t.put('creatures', work(c)); return !!c; }); }
  thumb(id, version, thumb) { return this.change(id, c => ({ ...c, versions: c.versions.map(v => v.id === version ? { ...v, thumb } : v) })); }
  stand(id, version) { return this.change(id, c => ({ ...c, now: version })); }
  // Deleting only hides it. It really goes when the undo is over (`sweep`).
  remove(id) { return this.change(id, c => ({ ...c, gone: Date.now() })); }
  restore(id) { return this.change(id, c => ({ ...c, gone: 0 })); }
  purge(after) { const mine = this.queue.then(() => this.ready()).then(() => this.sweep(after)); this.queue = mine.catch(() => {}); return mine; }
  async sweep(after = 0) { const gone = (await this.every('creatures')).filter(c => c.gone && Date.now() - c.gone >= after); if (!gone.length) return; for (const c of gone) { for (const v of c.versions) await this.drop('bodies', v.id); await this.drop('creatures', c.id); } await this.settle(); }
  // What comes from a file. A creature you already have only gains the versions it did not have.
  async bring({ head, bodies }) {
    return this.act(async t => {
      const mine = await t.get('creatures', head.id); if (!mine) { for (const b of bodies) await t.put('bodies', b); await t.put('creatures', head); return 'new'; }
      if (mine.prompt !== head.prompt) { const names = new Map(head.versions.map(v => [v.id, fresh()])), to = v => names.get(v); for (const b of bodies) await t.put('bodies', { ...b, id: to(b.id) }); await t.put('creatures', { ...head, id: fresh(), now: to(head.now), versions: head.versions.map(v => ({ ...v, id: to(v.id), parent: v.parent && to(v.parent) })) }); return 'new'; }
      const have = new Set(mine.versions.map(v => v.id)), more = head.versions.filter(v => !have.has(v.id)); for (const b of bodies) if (!have.has(b.id)) await t.put('bodies', b);
      if (more.length || mine.gone) await t.put('creatures', { ...mine, gone: 0, versions: [...mine.versions, ...more].sort((a, b) => a.at - b.at) }); return more.length ? 'more' : 'same';
    });
  }
  // The last twelve creatures of the older app, once. The old list itself is not touched.
  async moved() {
    let old; try { old = JSON.parse((this.storage ?? globalThis.localStorage).getItem(OLD) || '[]'); } catch { return; } if (!Array.isArray(old) || !old.length) return;
    const row = await this.look('meta', 'moved') || { id: 'moved', ids: [] }, done = new Set(row.ids), now = Date.now(); let n = 0;
    for (const [i, c] of old.entries()) { if (!c?.id || done.has(c.id)) continue; let got = null; try { got = creature({ ...c, made: now - i * 1000, at: now - i * 1000 }); } catch { /* not readable */ } if (got) { got.head.id = /^[\w-]{4,64}$/.test(c.id) ? c.id : got.head.id; got.head.versions[0].kind = 'new'; if (!await this.look('creatures', got.head.id)) await this.write(async t => { for (const b of got.bodies) await t.put('bodies', b); await t.put('creatures', got.head); }); n++; } done.add(c.id); }
    if (n) await this.write(t => t.put('meta', { id: 'moved', ids: [...done] }));
  }
}
