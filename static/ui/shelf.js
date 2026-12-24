// The ready-made creatures that stand ready in the empty scene, on their named shelves. Only their small pictures: the creature itself is fetched when it is opened. Your own ones and all versions live in the drawer (ui/library).
import { rail } from './rail.js';
const $ = id => document.getElementById(id);
let told = null;
// The whole sentence a creature was made from, to its last word, above the picture under the pointer.
function says(words, at) {
  const p = $('shelf-says'); p.hidden = !words; if (!words) return; p.textContent = words; const home = $('shelf-panel').getBoundingClientRect(), b = at.getBoundingClientRect();
  p.style.left = `${Math.max(0, Math.min(home.width - p.offsetWidth, b.left - home.left + b.width / 2 - p.offsetWidth / 2))}px`; p.style.top = `${b.top - home.top - p.offsetHeight - 9}px`;
}
// [name, creatures] of each shelf, in the order of the list.
export const shelves = list => [...list.reduce((m, c) => m.set(c.shelf || '', [...(m.get(c.shelf || '') || []), c]), new Map())];
export function shelve(list, open) {
  told ||= rail($('shelf'));
  const button = c => { const b = document.createElement('button'), i = new Image(), name = c.name || c.prompt; b.type = 'button'; b.dataset.id = c.id; b.setAttribute('aria-label', c.prompt && c.prompt !== name ? `Open ${name}: ${c.prompt}` : `Open ${name}`); for (const on of ['pointerenter', 'focus']) b.addEventListener(on, e => { if (e.pointerType !== 'touch') says(c.prompt || name, b); }); for (const off of ['pointerleave', 'blur', 'click']) b.addEventListener(off, () => says('')); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = c.picture || ''; b.append(i); b.addEventListener('click', e => { if (e.detail < 2) open(c); }); return b; };
  $('shelf').replaceChildren(...shelves(list).map(([name, some]) => { const s = document.createElement('section'), h = document.createElement('h3'), row = document.createElement('div'); h.textContent = name; h.hidden = !name; row.append(...some.map(button)); s.append(h, row); return s; })); $('shelf-panel').hidden = !list.length;
}
