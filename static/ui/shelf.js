// The ready-made creatures that stand ready in the empty scene. Your own ones and all versions live in the drawer (ui/library).
import { rail } from './rail.js';
const $ = id => document.getElementById(id);
let told = null;
export function shelve(list, open) {
  told ||= rail($('shelf'));
  $('shelf').replaceChildren(...list.map(c => { const b = document.createElement('button'), i = new Image(), name = c.name || c.prompt; b.type = 'button'; b.dataset.id = c.id; b.title = c.prompt || name; b.setAttribute('aria-label', `Open ${name}`); i.alt = ''; i.src = c.picture || ''; b.append(i); b.addEventListener('click', e => { if (e.detail < 2) open(c); }); return b; })); $('shelf-panel').hidden = !list.length;
}
