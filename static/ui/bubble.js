// A tapped part: what it is, why it looks that way, Jev's second choice, and a few things to do to it.
import { NAMES, PAINTS, quick } from './words.js';
import { origin, reason, sentence } from './explain.js';
const $ = id => document.getElementById(id), el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });

export class Bubble {
  constructor({ change, swap, closed }) { this.box = $('bubble'); this.part = null; Object.assign(this, { change, swap, closed }); document.addEventListener('pointerdown', e => { if (!this.box.contains(e.target)) this.close(); }, true); }
  close() { if (this.box.hidden) return; this.box.hidden = true; const part = this.part; this.part = null; this.closed?.(part); }
  // at: where it was tapped, inside the plate
  open(part, state, at, canAsk) {
    const why = reason(state, part), name = NAMES[part] || 'This part', h = el('h3', name), out = [h]; this.part = part; if (why) out.push(el('p', sentence(why.text)), el('p', origin(why), { className: 'sure' }));
    if (why?.runner && why.gene) { const b = el('button', `Or: ${why.runner.label}`, { type: 'button', className: 'or', title: "Jev's second choice" }); b.addEventListener('click', () => this.swap(why, part)); out.push(b); }
    if (canAsk) {
      const it = part === 'coat' ? 'body' : part === 'muzzle' ? 'mouth' : part, paints = el('div', '', { className: 'paints' }), more = el('div', '', { className: 'quick' });
      for (const [word, dot] of Object.entries(PAINTS).slice(0, 6)) { const b = el('button', '', { type: 'button', title: word }); b.setAttribute('aria-label', `Make the ${it} ${word}`); b.style.setProperty('--dot', dot); b.addEventListener('click', () => this.change(`make the ${it} ${word}`, part)); paints.append(b); }
      for (const [label, words] of quick(part)) { const b = el('button', label, { type: 'button' }); b.addEventListener('click', () => this.change(words, part)); more.append(b); } out.push(paints, more);
    }
    this.box.replaceChildren(...out); this.box.setAttribute('aria-label', name); this.box.hidden = false; const s = $('stage').getBoundingClientRect(), b = this.box, gap = 26, [x, y] = at || [s.width / 2, s.height / 3];
    const side = x + gap + b.offsetWidth < s.width - 10 ? x + gap : x - gap - b.offsetWidth > 10 ? x - gap - b.offsetWidth : Math.max(10, s.width - b.offsetWidth - 10); b.style.left = `${side}px`; b.style.top = `${Math.max(10, Math.min(s.height - b.offsetHeight - 12, y - 60))}px`;
  }
}
