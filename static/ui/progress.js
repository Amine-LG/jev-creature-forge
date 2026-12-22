// One place for progress, Jev's decisions as they land, notes and errors. Each stage starts when that work really starts; there is no percentage.
import { sureness } from './explain.js';
export const STAGES = ['Understanding', 'Choosing the body', 'Growing the skin', 'Finishing'], AGAIN = ['Waking it up', 'Waking it up', 'Growing the skin', 'Finishing'];      // a kept creature was decided long ago
const $ = id => document.getElementById(id), SHOWN = 4, PACE = 380;

export class Progress {
  constructor({ stop, landed }) { this.landed = landed; this.box = $('progress'); this.at = -1; this.queue = []; $('stop').addEventListener('click', stop); $('retry').addEventListener('click', e => { if (e.detail < 2) this.act?.(); }); }
  put(kind, text, act, label = 'Try again') {
    if (kind) this.box.dataset.kind = kind; else delete this.box.dataset.kind; if ($('progress-words').textContent !== text) $('progress-words').textContent = text;
    this.act = act; $('retry').hidden = !act; $('retry').textContent = label; $('stop').hidden = kind !== 'stage' || !this.stoppable; if (kind !== 'stage') { this.queue = []; clearInterval(this.timer); this.timer = 0; $('landed').replaceChildren(); }
  }
  stage(i, restart = false, again = false, stoppable = true) {                                            // never goes back within one run
    if (!restart && i <= this.at) return; if (restart) { this.stoppable = stoppable; this.words = again ? AGAIN : STAGES; this.queue = []; this.heard = 0; $('landed').replaceChildren(); } this.at = i; this.put('stage', this.words[i]);
    this.box.querySelectorAll('.line i').forEach((e, n) => { e.className = n < i ? 'done' : n === i ? 'now' : ''; }); document.querySelectorAll('.forming [data-from]').forEach(e => e.classList.toggle('on', +e.dataset.from <= i));
  }
  // A decision Jev has really made. Several can land in the same instant, so they are written down one after another.
  land({ text, sure }) { if (!text || this.at < 0) return; this.heard = (this.heard || 0) + 1; this.queue.push({ text, sure }); if (!this.timer) { this.write(); this.timer = setInterval(() => this.write(), PACE); } }
  write() {
    const next = this.queue.shift(); if (!next) { clearInterval(this.timer); this.timer = 0; return; } const li = document.createElement('li'); li.append(next.text); if (typeof next.sure === 'number') li.append(Object.assign(document.createElement('small'), { textContent: sureness(next.sure) }));
    const list = $('landed'); list.append(li); this.landed?.(next); while (list.childElementCount > SHOWN) list.firstChild.remove();
  }
  note(text) { this.at = -1; this.put(text ? 'note' : '', text); }
  error(text, act, label) { this.at = -1; this.put('error', text, act, label); }
  clear() { this.note(''); }
}
