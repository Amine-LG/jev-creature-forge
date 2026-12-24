// The menu and its dialogs: credits, the key.
import { about } from '../about.js';
import { anew, file, version } from './files.js';
import { info, setKey, visitor } from './server.js';
import { PLACES } from './words.js';
const $ = id => document.getElementById(id), el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });

export class Menu {
  constructor({ place, shown }) { this.shown = shown;
    this.box = $('menu'); this.button = $('menu-button'); this.button.addEventListener('click', () => this.show(this.box.hidden)); $('menu-close').addEventListener('click', () => { this.show(false); this.button.focus(); });
    this.box.addEventListener('click', e => { if (e.target.closest('.acts button')) this.show(false); });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.tools')) this.show(false); });
    for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    $('places').replaceChildren(...Object.entries(PLACES).map(([key, name]) => { const b = el('button', name, { type: 'button' }); b.dataset.place = key; b.addEventListener('click', () => place(key)); return b; }));
  }
  places(now, usable) { for (const b of $('places').children) { b.setAttribute('aria-pressed', String(b.dataset.place === now)); b.disabled = !usable; } }
  show(open) { if (this.box.hidden === !open) return; this.box.hidden = !open; this.button.setAttribute('aria-expanded', String(open)); this.shown?.(open); if (open) this.box.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); }
}

export async function showCredits() {
  $('version').textContent = `version ${about.version}, `; $('credits-dialog').showModal(); if ($('credits-list').childElementCount) return;
  try {
    const { sources } = await (await fetch(file('assets3d/credits.json'))).json();
    $('credits-list').replaceChildren(...Object.values(sources).map(s => { const li = el('li'); li.append(el('a', s.title, { href: s.url, target: '_blank', rel: 'noopener' }), ` by ${s.author}, `, el('a', s.licence, { href: s.licence_url, target: '_blank', rel: 'noopener' }), `. ${s.changes || ''}`); return li; }));
  } catch { $('credits-list').replaceChildren(el('li', 'The list could not be loaded.')); }
}

export class Settings {
  constructor({ saved, known, hosted }) {
    this.dialog = $('settings-dialog'); this.key = $('api-key'); this.said = $('key-feedback'); this.known = known; this.hosted = hosted; if (!this.dialog) return;          // the hosted site is sent without it
    this.dialog.addEventListener('close', () => { this.key.value = ''; this.hide(true); });
    $('reveal').addEventListener('click', () => { this.hide(this.key.type === 'text'); this.key.focus(); });
    $('key-form').addEventListener('submit', async e => { e.preventDefault(); if (!this.key.value.trim()) { this.said.textContent = 'Paste a key first.'; this.key.focus(); return; } if (await this.send(this.key.value, 'Key saved.')) saved(); });
    $('forget-key').addEventListener('click', () => this.send('', 'Key forgotten.')); $('add-key').addEventListener('click', () => this.open());
  }
  hide(yes) { this.key.type = yes ? 'password' : 'text'; $('reveal').textContent = yes ? 'Show' : 'Hide'; $('reveal').setAttribute('aria-pressed', String(!yes)); $('reveal').setAttribute('aria-label', yes ? 'Show the key' : 'Hide the key'); }
  // A public site: the key never goes to the settings of the server. Without one, a few creatures a day may be free.
  guest(left) {
    if (!this.guests) { this.guests = true; $('key-where').textContent = 'Your key stays in this open page, is only passed on to TypeSafe with your request, and is gone when you reload or close it.'; } const own = !!visitor.key; this.known?.(own || left > 0, own ? null : left); $('nokey-why').textContent = 'Making your own creature needs a Jev key:';
    $('key-status').textContent = own ? 'Your key is set up until you reload or close this page.' : left > 0 ? `You can make ${left} more today without a key.` : 'No key yet.'; $('forget-key').hidden = !own;
  }
  status({ hosted, key_configured, key_source, public: open, shared_left = 0 }) { if (hosted) return this.hosted?.(hosted); if (!this.dialog) return; if (open) { this.guest(shared_left); return; } this.known?.(!!key_configured); $('key-status').textContent = key_source === 'session' ? 'A key is saved until the app stops.' : key_configured ? 'A key is already set up. You are ready.' : 'No key yet.'; $('forget-key').hidden = key_source !== 'session'; }
  // At home the first request will say what is wrong. The hosted page cannot do without this answer: it asks until it has it,
  // ever more slowly. When the rest of the page cannot be loaded because the site was updated in between, the page is loaded anew.
  async check() { for (let n = 1; ; n++) { let i; try { i = await info(); await this.status(i); return; } catch { if (this.dialog || i?.hosted && i.hosted.files !== version && anew()) return; await new Promise(ok => setTimeout(ok, Math.min(n * 3000, 30000))); } } }
  async open(message = '') { if (!this.dialog) return; if (!this.dialog.open) this.dialog.showModal(); this.said.textContent = message; this.key.focus(); try { this.status(await info()); } catch { this.said.textContent = 'The app cannot reach its server. Is it still running?'; } }
  async send(value, done) {
    const b = $('save-key'); b.disabled = true; this.said.textContent = '';
    try { if (this.guests) { visitor.set(value); this.status(await info()); } else this.status(await setKey(value)); this.said.textContent = done; return true; }
    catch (e) { this.said.textContent = e instanceof TypeError ? 'The app cannot reach its server. Is it still running?' : e.message; return false; }
    finally { this.key.value = ''; this.hide(true); b.disabled = false; }
  }
}
