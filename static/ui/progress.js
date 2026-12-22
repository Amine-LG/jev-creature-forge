// One place for progress, notes and errors. Each stage starts when that work really starts; there is no percentage.
export const STAGES = ['Understanding', 'Choosing the body', 'Growing the skin', 'Finishing'];
const $ = id => document.getElementById(id);

export class Progress {
  constructor({ stop }) { this.box = $('progress'); this.at = -1; $('stop').addEventListener('click', stop); $('retry').addEventListener('click', () => this.act?.()); }
  put(kind, text, act, label = 'Try again') {
    if (kind) this.box.dataset.kind = kind; else delete this.box.dataset.kind; if ($('progress-words').textContent !== text) $('progress-words').textContent = text;
    this.act = act; $('retry').hidden = !act; $('retry').textContent = label; $('stop').hidden = kind !== 'stage';
  }
  stage(i, restart = false) {                                            // never goes back within one run
    if (!restart && i <= this.at) return; this.at = i; this.put('stage', STAGES[i]);
    this.box.querySelectorAll('.line i').forEach((e, n) => { e.className = n < i ? 'done' : n === i ? 'now' : ''; }); document.querySelectorAll('.forming [data-from]').forEach(e => e.classList.toggle('on', +e.dataset.from <= i));
  }
  note(text) { this.at = -1; this.put(text ? 'note' : '', text); }
  error(text, act, label) { this.at = -1; this.put('error', text, act, label); }
  clear() { this.note(''); }
}
