// One place for progress, notes and errors. Each stage starts when that work really starts; there is no percentage. Jev's decisions grow as a tree above it (ui/tree).
export const STAGES = ['Understanding', 'Choosing the body', 'Growing the skin', 'Finishing'], AGAIN = ['Waking it up', 'Waking it up', 'Growing the skin', 'Finishing'];      // a kept creature was decided long ago
export const CHANGE = ['Reading your words', 'Jev is deciding', 'Building the new body', 'Building the new body']; export const HAND = CHANGE.map(() => CHANGE[2]);      // a change is over only when the new body stands
const $ = id => document.getElementById(id);

export class Progress {
  constructor({ stop, failed }) { this.failed = failed; this.box = $('progress'); this.at = -1; $('stop').addEventListener('click', stop); $('retry').addEventListener('click', e => { if (e.detail < 2) this.act?.(); }); }
  put(kind, text, act, label = 'Try again') {
    if (kind) this.box.dataset.kind = kind; else delete this.box.dataset.kind; if ($('progress-words').textContent !== text) $('progress-words').textContent = text;
    this.act = act; $('retry').hidden = !act; $('retry').textContent = label; $('stop').hidden = kind !== 'stage' || !this.stoppable;
  }
  stage(i, restart = false, again = null, stoppable = true) {                                            // never goes back within one run
    if (!restart && i <= this.at) return; if (restart) { this.stoppable = stoppable; this.words = again || STAGES; } this.at = i; this.put('stage', this.words[i]);
    this.box.querySelectorAll('.line i').forEach((e, n) => { e.className = n < i ? 'done' : n === i ? 'now' : ''; });
  }
  // A finer line about the work under way: what Jev has just decided, or what is being built. Only real events speak here.
  tell(text) { if (this.box.dataset.kind === 'stage' && text) $('progress-words').textContent = text; }
  says(words) { $('progress-said').textContent = words; $('progress-said').hidden = !words; }                 // whose creature is being made: your sentence, in one line
  ready(text, act, label) { this.at = -1; this.put('ready', text, act, label); }
  note(text, act, label) { this.at = -1; this.put(text ? 'note' : '', text, act, label); }
  error(text, act, label) { this.failed?.(); this.offer(text, act, label); }
  offer(text, act, label) { this.at = -1; this.put('error', text, act, label); }                         // nothing went wrong: something can be taken or left
  clear() { this.note(''); }
}
