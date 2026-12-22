// The menu and its three quiet dialogs: why, credits, settings.
import { info, setKey } from './server.js';
const $ = id => document.getElementById(id), el = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });
const NAMES = { head: 'Head', muzzle: 'Mouth', eyes: 'Eyes', ears: 'Ears', neck: 'Neck', body: 'Body', legs: 'Legs', feet: 'Feet', tail: 'Tail', coat: 'Skin', wings: 'Wings', horns: 'Horns' };
const NEAR = { muzzle: 'head', eyes: 'head', ears: 'head', horns: 'head', neck: 'body', feet: 'legs', wings: 'body', tail: 'body', coat: 'body' };

// One short sentence about a part; the nearest part answers when this one has nothing to say.
export function reason(why, part) { const text = (why?.[part]?.[0] || why?.[NEAR[part]]?.[0])?.text; return text ? /[.!?]$/.test(text) ? text : text + '.' : ''; }

export class Menu {
  constructor() {
    this.box = $('menu'); this.button = $('menu-button'); this.button.addEventListener('click', () => this.show(this.box.hidden));
    this.box.addEventListener('click', e => { if (e.target.closest('button')) this.show(false); });
    document.addEventListener('pointerdown', e => { if (!e.target.closest('.tools')) this.show(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !this.box.hidden) { this.show(false); this.button.focus(); } });
    for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  }
  show(open) { if (this.box.hidden === !open) return; this.box.hidden = !open; this.button.setAttribute('aria-expanded', String(open)); if (open) this.box.querySelector('button:not(:disabled)')?.focus({ preventScroll: true, focusVisible: false }); }
}

export function showWhy(why) {
  const rows = Object.keys(NAMES).filter(k => why?.[k]?.length).map(k => { const row = el('div', ''); row.append(el('dt', NAMES[k]), el('dd', reason(why, k))); return row; });
  $('why-list').replaceChildren(...(rows.length ? rows : [el('p', 'Nothing special was asked for, so it follows its animal.')])); $('why-dialog').showModal();
}

export async function showCredits() {
  $('credits-dialog').showModal(); if ($('credits-list').childElementCount) return;
  try {
    const { sources } = await (await fetch('/static/assets3d/credits.json')).json();
    $('credits-list').replaceChildren(...Object.values(sources).map(s => { const li = el('li', ''); li.append(el('a', s.title, { href: s.url, target: '_blank', rel: 'noopener' }), ` by ${s.author}, `, el('a', s.licence, { href: s.licence_url, target: '_blank', rel: 'noopener' }), `. ${s.changes || ''}`); return li; }));
  } catch { $('credits-list').replaceChildren(el('li', 'The list could not be loaded.')); }
}

export class Settings {
  constructor({ saved }) {
    this.dialog = $('settings-dialog'); this.key = $('api-key'); this.said = $('key-feedback');
    this.dialog.addEventListener('close', () => { this.key.value = ''; this.hide(true); });
    $('reveal').addEventListener('click', () => { this.hide(this.key.type === 'text'); this.key.focus(); });
    $('key-form').addEventListener('submit', async e => { e.preventDefault(); if (!this.key.value.trim()) { this.said.textContent = 'Paste a key first.'; this.key.focus(); return; } if (await this.send(this.key.value, 'Key saved.')) saved(); });
    $('forget-key').addEventListener('click', () => this.send('', 'Key forgotten.'));
  }
  hide(yes) { this.key.type = yes ? 'password' : 'text'; $('reveal').textContent = yes ? 'Show' : 'Hide'; $('reveal').setAttribute('aria-pressed', String(!yes)); $('reveal').setAttribute('aria-label', yes ? 'Show the key' : 'Hide the key'); }
  status({ key_configured, key_source }) { $('key-status').textContent = key_source === 'session' ? 'A key is saved until the app stops.' : key_configured ? 'A key is already set up. You are ready.' : 'No key yet.'; $('forget-key').hidden = key_source !== 'session'; }
  async open(message = '') { if (!this.dialog.open) this.dialog.showModal(); this.said.textContent = message; this.key.focus(); try { this.status(await info()); } catch { this.said.textContent = 'The app cannot reach its server. Is it still running?'; } }
  async send(value, done) {
    const b = $('save-key'); b.disabled = true; this.said.textContent = '';
    try { this.status(await setKey(value)); this.said.textContent = done; return true; }
    catch (e) { this.said.textContent = e instanceof TypeError ? 'The app cannot reach its server. Is it still running?' : e.message; return false; }
    finally { this.key.value = ''; this.hide(true); b.disabled = false; }
  }
}
