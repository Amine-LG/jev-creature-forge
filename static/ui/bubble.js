// A tapped part: what it is, why it looks that way, Jev's second choice, and a few things to do to it.
import { PAINTS, asked, called, quick } from './words.js';
import { origin, reason, sentence } from './explain.js';
const $ = id => document.getElementById(id), el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props });

export class Bubble {
  constructor({ change, swap, closed, addKey }) {
    this.box = $('bubble'); this.part = null; Object.assign(this, { change, swap, closed, addKey }); let from = null;
    $('leader').innerHTML = '<svg width="1" height="1"><path class="under"/><path/><circle r="7"/></svg>';
    // A tap anywhere else puts it away; turning the creature only lets go of the line, and a tap on another part swaps it.
    document.addEventListener('pointerdown', e => { from = e.target === $('creature') ? [e.clientX, e.clientY] : null; this.fresh = false; if (!from && !this.box.contains(e.target)) this.close(); }, true);
    document.addEventListener('pointermove', e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) { from = null; this.fresh = true; $('leader').hidden = true; } }, true);
    $('creature').addEventListener('click', () => setTimeout(() => { if (!this.fresh) this.close(); }));
    addEventListener('resize', () => { $('leader').hidden = true; });
  }
  close() { if (this.box.hidden) return; this.box.hidden = true; $('leader').hidden = true; const part = this.part; this.part = null; this.closed?.(part); }
  // at: where it was tapped, on the screen
  open(part, state, at, canAsk) {
    this.fresh = true; const why = reason(state, part), name = called(part, state.phenotype), h = el('h3', name), out = [h]; this.part = part; if (why) out.push(el('p', sentence(why.text)), el('p', origin(why), { className: 'sure' }));
    if (why?.runner && why.gene) { const b = el('button', `Or: ${why.runner.label}`, { type: 'button', className: 'or', title: "Jev's second choice" }); b.addEventListener('click', () => this.swap(why, part)); out.push(b); }
    if (canAsk) {
      const it = asked(part, state.phenotype), paints = el('div', '', { className: 'paints' }), more = el('div', '', { className: 'quick' });
      for (const [word, dot] of Object.entries(PAINTS).slice(0, 6)) { const b = el('button', '', { type: 'button', title: word }); b.setAttribute('aria-label', `Make the ${it} ${word}`); b.style.setProperty('--dot', dot); b.addEventListener('click', () => this.change(`make the ${it} ${word}`, part)); paints.append(b); }
      for (const [label, words] of quick(part, why?.text, state.phenotype)) { const b = el('button', label, { type: 'button' }); b.addEventListener('click', () => this.change(words, part)); more.append(b); } out.push(paints, more);
    } else { const b = el('button', 'Add a key', { type: 'button', className: 'link' }); b.addEventListener('click', () => this.addKey?.()); const p = el('p', 'To change it, Jev needs a key. ', { className: 'sure' }); p.append(b); out.push(p); }
    this.box.replaceChildren(...out); this.box.setAttribute('aria-label', name); this.box.hidden = false; this.box.parentElement.scrollTop = 0; this.point(at, h); if (!at) this.box.querySelector('button')?.focus({ preventScroll: true });
  }
  // A line runs from the words to the tapped place: level first, then straight to the point.
  point(at, h) {
    const line = $('leader'); line.hidden = true; if (!at || innerWidth < 900) return; const b = h.getBoundingClientRect(), x1 = this.box.getBoundingClientRect().left - 14, y1 = b.top + b.height / 2, [x0, y0] = at, wide = x1 - x0; if (wide < 40) return;
    const pad = 12, left = x0 - pad, top = Math.min(y0, y1) - pad, bend = x0 + Math.min(wide * .4, Math.abs(y1 - y0) * 1.2 + 24), d = `M${x1 - left} ${y1 - top}H${bend - left}L${x0 - left} ${y0 - top}`, svg = line.firstChild; svg.setAttribute('width', wide + pad * 2); svg.setAttribute('height', Math.abs(y1 - y0) + pad * 2); for (const p of svg.querySelectorAll('path')) p.setAttribute('d', d); const c = svg.querySelector('circle'); c.setAttribute('cx', x0 - left); c.setAttribute('cy', y0 - top); line.style.transform = `translate(${left}px, ${top}px)`; line.hidden = false;
  }
}
