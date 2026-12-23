// The one input. It keeps your words until you clear them, and always says whether they change this creature or make a new one.
import { History } from './history.js';
import { meant } from './intent.js';
import { dares, ideas } from './words.js';
const WORDS = {
  edit: { label: 'Change this creature', hint: '', send: 'Change it', max: 400 },
  new: { label: 'Describe a creature', hint: 'Describe any creature', send: 'Create', max: 500 },
};
export const longest = mode => WORDS[mode].max;
const $ = id => document.getElementById(id);

export class Ask {
  constructor(submit) {
    this.mode = 'new'; this.exists = false; this.next = null; this.dares = []; this.ideas = []; this.history = new History(); const field = this.field = $('words'), send = e => { e.preventDefault(); submit(field.value, this.mode, e.timeStamp); };
    $('ask').addEventListener('submit', send);
    // A held Enter repeats. Only its first press counts, wherever the focus is.
    $('ask').addEventListener('keydown', e => { if (e.key === 'Enter' && e.repeat && !(e.target === field && e.shiftKey)) e.preventDefault(); else if (e.key === 'Enter' && e.target === field && !e.shiftKey && !e.isComposing) send(e); });
    field.addEventListener('keydown', e => this.arrow(e)); field.addEventListener('input', () => { if (!this.filling) this.history.leave(); this.wiped = !this.filling && !field.value; if (!this.filling) this.follow(); this.settle(); });
    $('clear').addEventListener('click', () => { this.clear(); field.focus(); });
    // A click counts also when that side is already on: whoever presses New means new, whatever they type next.
    $('choice').addEventListener('click', e => { if (e.target.name !== 'mode') return; this.next = null; this.hand = 'switch'; this.choose(e.target.value); field.focus(); if (field.value.trim() === this.last) field.select(); });      // words that were already used are marked, so the next ones replace them
    $('examples').addEventListener('click', e => { const b = e.target.closest('button'); if (b && this.mode === 'edit') submit(b.textContent, 'edit', e.timeStamp); else if (b) make(b.textContent, e.timeStamp); });
    const make = (text, at) => { this.write(text, 'new'); submit(text, 'new', at); }; $('ideas').addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail < 2) make(b.textContent, e.timeStamp); });
    $('ideas').replaceChildren(...ideas(8, 2).map(t => Object.assign(document.createElement('button'), { type: 'button', textContent: t })));
    $('about').addEventListener('click', () => { this.about(null); field.focus(); }); this.sync();
  }
  // Your own creature is what you most likely want to change; before you have one, you want to make it.
  // While words are in the box the mode stays as it is; the suggestion waits until the box is empty.
  creature(exists, mode = exists ? 'edit' : 'new') { this.exists = exists; this.own = exists && mode === 'edit'; this.base = mode; this.wiped = false; if (!exists) this.mode = 'new'; this.next = mode; this.settle(); }
  // Typing something else than what was sent means the creature that stands there, unless you have said otherwise.
  follow() { if (this.hand === 'history' && !this.field.value) this.hand = null; const mode = meant({ mode: this.mode, text: this.field.value, last: this.last && { text: this.last, mode: this.was }, own: this.own, hand: this.hand, base: this.base }); if (mode !== this.mode) { this.next = null; this.choose(mode); } }
  settle() { if (!this.field.value.trim() && this.next) { this.mode = this.exists ? this.next : 'new'; this.next = null; } this.sync(); }
  choose(mode) { this.mode = this.exists ? mode : 'new'; this.sync(); }
  // Words put in the box by the page. Your own unsent ones are kept in the history first.
  write(text, mode) { this.hand = null; const mine = this.field.value.trim(); if (mine && mine !== text) this.history.add(mine, this.mode); this.next = null; this.choose(mode); this.fill(text); }
  // A creature was opened: its own words stand in the box, as if you had just sent them. What you were writing is kept in the history.
  shows(text) { text = String(text || '').trim(); const mine = this.field.value.trim(); if (mine && mine !== text && mine !== this.last) this.history.add(mine, this.mode); this.hand = null; this.last = text; this.was = 'new'; this.choose('new'); this.fill(text); }
  sent(text, mode) { this.hand = null; this.own = false; this.base = mode; if (this.field.value.trim() !== text) return; this.last = text; this.was = mode; this.history.add(text, mode); }
  // Ctrl+Z is for your typing while there is something typed or just wiped; right after sending it is for the creature.
  get typing() { const t = this.field.value.trim(); return t ? t !== this.last : !!this.wiped; }
  // As if typed, so the browser's own undo brings the text back.
  clear() { this.field.focus(); this.field.select(); if (!document.execCommand?.('delete') || this.field.value) this.fill(''); }
  fill(text) { this.filling = true; this.field.value = text; this.field.setSelectionRange(text.length, text.length); this.field.dispatchEvent(new Event('input', { bubbles: true })); this.filling = false; }
  // Up and down walk through what you sent before. Inside a longer text you are writing they move the cursor first, as always.
  arrow(e) {
    if (!['ArrowUp', 'ArrowDown'].includes(e.key) || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return; const f = this.field, up = e.key === 'ArrowUp', at = f.selectionStart, end = f.value.length;
    const untouched = at === end && f.selectionEnd === end && (this.history.draft ? this.placed === f.value : f.value.trim() === this.last), edge = f.selectionEnd === at && at === (up ? 0 : end); if (!untouched && !edge && !this.short()) return;
    const usable = i => i.mode === 'new' || this.exists, was = up ? this.history.older({ text: f.value, mode: this.mode }, usable) : this.history.newer(usable); if (!was) { if (untouched) e.preventDefault(); return; }
    e.preventDefault(); this.hand = 'history'; this.choose(was.mode); this.fill(was.text); this.placed = was.text;
  }
  short() { const s = getComputedStyle(this.field); return this.field.scrollHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom) < 1.6 * (parseFloat(s.lineHeight) || 1.3 * parseFloat(s.fontSize)); }
  dare(phenotype) { this.dares = dares(phenotype); this.ideas = ideas(2); this.sync(); }
  // left: how many can still be made today without a key of your own, or null when that does not matter
  key(has, left = null) { this.locked = !has; this.left = left; this.sync(); }
  // The next words are about one part of it, until they are sent or you take the part away again.
  about(part, name = '') { this.part = part; $('about').textContent = name; if (part) { this.choose('edit'); this.hand = 'switch'; this.field.focus(); this.field.select(); } else this.sync(); }
  // The switch, the label, the example and the button are all drawn from the one mode, here and nowhere else.
  sync() {
    const w = WORDS[this.mode], again = this.mode === 'new' && this.exists; $('choice').hidden = !this.exists || !!this.locked; $('nokey').hidden = !this.locked; $('chips').hidden = $('ideas').hidden = !!this.locked; for (const r of document.getElementsByName('mode')) r.checked = r.value === this.mode;
    $('about').hidden = !(this.part && this.mode === 'edit'); $('words-label').textContent = w.label; this.field.placeholder = this.exists ? '' : w.hint; $('send').replaceChildren(again ? 'Create new' : w.send, ...(this.left > 0 ? [' ', Object.assign(document.createElement('small'), { textContent: `${this.left} left today` })] : [])); $('clear').hidden = !this.field.value; document.body.dataset.mode = this.mode;
    $('examples').replaceChildren(...(!this.exists ? [] : this.mode === 'edit' ? this.dares : this.ideas).map(t => Object.assign(document.createElement('button'), { type: 'button', textContent: t })));
  }
}
