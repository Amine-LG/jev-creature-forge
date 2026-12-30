// The drawer over the scene: your own creatures, and the ready-made ones. Search, delete with a way back, one file out, one file in.
import { catalogue, changed, exportAll, here, importFile, load, loadReady, store } from './index.js';
import { icon, make, shot } from './icons.js';
import { shelves } from '../shelf.js';

const bare = t => String(t || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase(), many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
export const called = c => c.name || (t => t.length > 40 ? t.slice(0, 39).replace(/\s\S*$/, '') + '…' : t)(c.prompt.trim().replace(/^(an?|the)\s+/i, '').replace(/^./, l => l.toUpperCase()));
export const fits = (c, search) => { const all = bare([c.name, c.prompt, c.shelf, ...(c.edits || []), ...(c.versions || []).map(v => v.words)].join(' ')); return bare(search).split(/\s+/).every(w => all.includes(w)); };

export function mountLibrary(el, { onOpen, onClose = () => {}, onShow = () => {} }) {
  let tab = 'mine', mine = [], ready = [], bin = [], timer = 0, busy = false;
  const tabs = ['mine', 'ready'].map(k => make('button', { role: 'tab', id: `lib-tab-${k}`, 'aria-controls': 'lib-list', onclick: () => pick(k) }, make('span', { text: k === 'mine' ? 'My creatures' : 'Ready-made' }), make('small', {})));
  const search = make('input', { type: 'search', id: 'lib-search', placeholder: 'Search names and words', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search creatures', oninput: () => draw() }), list = make('ul', { id: 'lib-list', class: 'lib-list', role: 'tabpanel', tabindex: -1 }), none = make('p', { class: 'lib-none' }), line = make('div', { class: 'lib-line', role: 'status' });
  const file = make('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: e => { const [f] = e.target.files; e.target.value = ''; if (f) take(f); } }), out = make('button', { onclick: () => give() }, icon('out'), make('span', { text: 'Export all' })), into = make('button', { onclick: () => file.click() }, icon('in'), make('span', { text: 'Import' }));
  const box = make('dialog', { class: 'lib', 'aria-label': 'Creatures' }, make('header', {}, make('div', { role: 'tablist', class: 'lib-tabs', 'aria-label': 'Which creatures' }, ...tabs), make('button', { class: 'bare back', 'aria-label': 'Back', onclick: () => box.close() }, icon('back'), make('span', { text: 'Back' }))), make('label', { class: 'lib-search' }, icon('search'), search), none, list, line, make('footer', {}, out, into, file)); el.replaceChildren(box);
  box.addEventListener('close', () => { onClose(); }); box.addEventListener('click', e => { if (e.target === box) box.close(); }); box.addEventListener('keydown', e => { const k = { ArrowLeft: 0, ArrowRight: 1 }[e.key]; if (k !== undefined && tabs.includes(e.target)) { pick(['mine', 'ready'][k]); tabs[k].focus(); } });
  const say = (text, action) => { line.replaceChildren(make('span', { text }), action || ''); line.toggleAttribute('data-on', !!text); };
  function pick(k) { tab = k; list.scrollTop = 0; draw(); }
  function draw() {
    const all = tab === 'mine' ? mine : ready, words = search.value.trim(), shown = words ? all.filter(c => fits(c, words)) : all; tabs.forEach((t, i) => { const on = ['mine', 'ready'][i] === tab; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; t.lastChild.textContent = String([mine, ready][i].length || ''); }); list.setAttribute('aria-labelledby', `lib-tab-${tab}`);
    none.hidden = shown.length > 0; none.textContent = words && all.length ? `Nothing here matches “${words}”.` : tab === 'mine' ? 'Nothing here yet. Every creature you make is kept in this browser, with all its versions.' : 'The ready-made creatures could not be loaded.'; search.parentElement.hidden = all.length < 7 && !words; out.disabled = !mine.length || busy; into.disabled = busy;
    const row = c => { const v = c.versions, name = called(c), now = here?.id === c.id, src = v ? (v.find(x => x.id === c.now) || v.at(-1)).thumb || v.findLast(x => x.thumb)?.thumb : c.picture;
      return make('li', { 'aria-current': now ? 'true' : undefined }, make('button', { class: 'lib-open', 'aria-label': `Open ${name}`, onclick: () => open(c) }, make('i', { class: 'lib-shot' }, shot(src)), make('b', { text: name }), make('span', { text: c.prompt, title: c.prompt }), c.edits?.length && make('em', { text: `Then: ${c.edits.join('. ')}` }), v?.length > 1 && make('em', { text: many(v.length, 'version') })), v && make('button', { class: 'lib-bin', 'aria-label': `Delete ${name}`, title: 'Delete', onclick: () => drop(c, name) }, icon('bin'))); };
    list.replaceChildren(...(tab === 'mine' ? shown.map(row) : shelves(shown).flatMap(([name, some]) => [name && make('li', { class: 'lib-shelf' }, make('h3', { text: name })), ...some.map(row)].filter(Boolean))));
  }
  let ticket = 0;
  async function open(c) { const mine = ++ticket; if (c.ready) { box.close(); return onOpen({ ...c }, () => loadReady(c)); } try { const full = await load(c.id); if (mine !== ticket) return; if (!full) throw new Error('This creature could not be read.'); box.close(); onOpen(full); } catch (e) { say(e.message); } }
  async function drop(c, name) {
    clearTimeout(timer); bin.push(c.id); await store.remove(c.id); await fill(); const undo = make('button', { text: 'Undo', onclick: async () => { clearTimeout(timer); const back = bin; bin = []; for (const id of back) await store.restore(id); say(''); await fill(); list.querySelector('.lib-open')?.focus(); } });
    say(bin.length > 1 ? `${bin.length} creatures deleted.` : `${name} is deleted.`, undo); undo.focus({ preventScroll: true }); timer = setTimeout(() => { bin = []; say(''); store.purge(0).then(fill); }, 9000);
  }
  async function give() { busy = true; draw(); say('Writing the file…'); try { const n = await exportAll(); say(`${many(n, 'creature')} saved in one file.`); } catch (e) { console.error(e); say('The file could not be written.'); } busy = false; draw(); }
  async function take(f) { busy = true; draw(); say('Reading the file…'); try { const n = await importFile(f), t = []; if (n.new) t.push(`${many(n.new, 'creature')} came in.`); if (n.more) t.push(`${many(n.more, 'creature')} got versions you did not have.`); if (n.same) t.push(n.new || n.more ? `${n.same} you had already.` : 'You already have everything in that file.'); if (n.bad) t.push(`${n.bad} could not be read.`); say(t.join(' ')); tab = 'mine'; } catch (e) { say(e.message); } busy = false; await fill(); }
  async function fill() { mine = await store.list(); if (box.open) draw(); }
  changed(() => { if (box.open) fill(); });
  return { box, close: () => box.close(), async show(which) { if (!box.open) onShow(); ready = await catalogue(); mine = await store.list(); tab = which || (mine.length ? 'mine' : 'ready'); search.value = ''; if (!bin.length) say(''); if (!box.open) box.showModal(); draw(); tabs[tab === 'mine' ? 0 : 1].focus({ preventScroll: true }); } };
}
