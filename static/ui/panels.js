// The menu and its dialogs: Jev's decisions, cross two, credits, the key.
import { info, setKey } from './server.js';
import { called, ANIMALS, PLACES, crossed, two } from './words.js';
import { parts, reasons, sentence, sureness } from './explain.js';
const $ = id => document.getElementById(id), el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });

export class Menu {
  constructor({ place, shown }) { this.shown = shown;
    this.box = $('menu'); this.button = $('menu-button'); this.button.addEventListener('click', () => this.show(this.box.hidden)); $('menu-close').addEventListener('click', () => { this.show(false); this.button.focus(); });
    this.box.addEventListener('click', e => { if (e.target.closest('.acts button')) this.show(false); });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.tools')) this.show(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !this.box.hidden) { e.preventDefault(); this.show(false); this.button.focus(); } });
    for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    $('places').replaceChildren(...Object.entries(PLACES).map(([key, name]) => { const b = el('button', name, { type: 'button' }); b.dataset.place = key; b.addEventListener('click', () => place(key)); return b; }));
  }
  places(now, usable) { for (const b of $('places').children) { b.setAttribute('aria-pressed', String(b.dataset.place === now)); b.disabled = !usable; } }
  show(open) { if (this.box.hidden === !open) return; this.box.hidden = !open; this.button.setAttribute('aria-expanded', String(open)); this.shown?.(open); if (open) this.box.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); }
}

const was = sure => { const s = sureness(sure); return s === 'a close call' ? 'It was a close call' : `Jev was ${s}`; };
// Everything that was decided, part by part, with who decided it. A second choice can be taken with one tap.
export function showWhy(state, { swap, touch }) {
  const d = $('why-dialog'), tag = { jev: 'Jev', words: 'You', code: 'Code' };
  const rows = parts(state).map(p => { const s = el('section'), h = el('h3'), b = el('button', called(p, state.phenotype), { type: 'button', title: 'Change this part' }), ul = el('ul'); b.addEventListener('click', () => { d.close(); touch(p); }); h.append(b);
    ul.append(...reasons(state, p).map(e => { const li = el('li'), text = el('div', sentence(e.text)); if (e.from === 'jev' && typeof e.sure === 'number') text.append(el('small', was(e.sure))); if (e.runner && e.gene) { const or = el('button', `Or: ${e.runner.label}`, { type: 'button' }); or.addEventListener('click', () => { d.close(); swap(e, p); }); text.append(or); } li.append(el('i', tag[e.from] || 'Code', { className: `from ${tag[e.from] ? e.from : 'code'}` }), text); return li; })); s.append(h, ul); return s; });
  if (state.landed?.length) { const s = el('section'), ul = el('ul'); ul.append(...state.landed.map(e => { const li = el('li'), text = el('div', sentence(e.text)); if (typeof e.sure === 'number') text.append(el('small', was(e.sure))); li.append(el('i', 'Jev', { className: 'from jev' }), text); return li; })); s.append(el('h3', 'What it is like', { className: 'plain' }), ul); rows.unshift(s); }
  $('why-list').replaceChildren(...(rows.length ? rows : [el('p', 'Nothing was recorded for this one.')])); d.showModal(); d.scrollTop = 0;
}

export function crossing(go) {
  const [x, y] = [$('cross-a'), $('cross-b')], names = () => ANIMALS.map(n => el('option', n[0].toUpperCase() + n.slice(1), { value: n })), shuffle = () => { [x.value, y.value] = two(); }; x.append(...names()); y.append(...names()); shuffle();
  $('shuffle').addEventListener('click', shuffle); $('cross').addEventListener('click', () => $('cross-dialog').showModal()); $('cross-form').addEventListener('submit', e => { e.preventDefault(); $('cross-dialog').close(); go(crossed(x.value, y.value)); });
}

export async function showCredits() {
  $('credits-dialog').showModal(); if ($('credits-list').childElementCount) return;
  try {
    const { sources } = await (await fetch('/static/assets3d/credits.json')).json();
    $('credits-list').replaceChildren(...Object.values(sources).map(s => { const li = el('li'); li.append(el('a', s.title, { href: s.url, target: '_blank', rel: 'noopener' }), ` by ${s.author}, `, el('a', s.licence, { href: s.licence_url, target: '_blank', rel: 'noopener' }), `. ${s.changes || ''}`); return li; }));
  } catch { $('credits-list').replaceChildren(el('li', 'The list could not be loaded.')); }
}

export class Settings {
  constructor({ saved, known }) {
    this.dialog = $('settings-dialog'); this.key = $('api-key'); this.said = $('key-feedback'); this.known = known;
    this.dialog.addEventListener('close', () => { this.key.value = ''; this.hide(true); });
    $('reveal').addEventListener('click', () => { this.hide(this.key.type === 'text'); this.key.focus(); });
    $('key-form').addEventListener('submit', async e => { e.preventDefault(); if (!this.key.value.trim()) { this.said.textContent = 'Paste a key first.'; this.key.focus(); return; } if (await this.send(this.key.value, 'Key saved.')) saved(); });
    $('forget-key').addEventListener('click', () => this.send('', 'Key forgotten.')); $('add-key').addEventListener('click', () => this.open());
  }
  hide(yes) { this.key.type = yes ? 'password' : 'text'; $('reveal').textContent = yes ? 'Show' : 'Hide'; $('reveal').setAttribute('aria-pressed', String(!yes)); $('reveal').setAttribute('aria-label', yes ? 'Show the key' : 'Hide the key'); }
  status({ key_configured, key_source }) { this.known?.(!!key_configured); $('key-status').textContent = key_source === 'session' ? 'A key is saved until the app stops.' : key_configured ? 'A key is already set up. You are ready.' : 'No key yet.'; $('forget-key').hidden = key_source !== 'session'; }
  async check() { try { this.status(await info()); } catch { /* the first request will say so */ } }
  async open(message = '') { if (!this.dialog.open) this.dialog.showModal(); this.said.textContent = message; this.key.focus(); try { this.status(await info()); } catch { this.said.textContent = 'The app cannot reach its server. Is it still running?'; } }
  async send(value, done) {
    const b = $('save-key'); b.disabled = true; this.said.textContent = '';
    try { this.status(await setKey(value)); this.said.textContent = done; return true; }
    catch (e) { this.said.textContent = e instanceof TypeError ? 'The app cannot reach its server. Is it still running?' : e.message; return false; }
    finally { this.key.value = ''; this.hide(true); b.disabled = false; }
  }
}
