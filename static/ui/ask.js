// The one input. It always says whether your words change this creature or start a new one.
import { DARES } from './words.js';
const WORDS = {
  edit: { label: 'Change this creature', hint: 'Change its head to a dinosaur', send: 'Change it', max: 400 },
  new: { label: 'Describe a creature', hint: 'An owl crossed with an octopus, made of wet stone', send: 'Create', max: 500 },
};
const $ = id => document.getElementById(id);

export class Ask {
  constructor(submit) {
    this.mode = 'new'; this.exists = false; const field = this.field = $('words');
    $('ask').addEventListener('submit', e => { e.preventDefault(); submit(field.value, this.mode, e.timeStamp); });
    field.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(field.value, this.mode, e.timeStamp); } });
    $('choice').addEventListener('change', e => { this.choose(e.target.value); field.focus(); });
    $('examples').addEventListener('click', e => { const b = e.target.closest('button'); if (b) submit(b.textContent, 'edit', e.timeStamp); });
    this.dare(); this.sync();
  }
  // Your own creature is what you most likely want to change; before you have one, you want to make it.
  creature(exists, mode = exists ? 'edit' : 'new') { this.exists = exists; this.choose(mode); }
  choose(mode) { this.mode = this.exists ? mode : 'new'; this.sync(); }
  clear(text) { if (this.field.value.trim() === text) this.field.value = ''; }
  dare() { const left = [...DARES]; this.dares = [1, 2, 3].map(() => left.splice(Math.floor(Math.random() * left.length), 1)[0]); }
  key(has) { this.locked = !has; this.sync(); }
  sync() {
    const w = WORDS[this.mode], again = this.mode === 'new' && this.exists; $('choice').hidden = !this.exists || !!this.locked; $('nokey').hidden = !this.locked; $('chips').hidden = !!this.locked; for (const r of document.getElementsByName('mode')) r.checked = r.value === this.mode;
    $('words-label').textContent = w.label; this.field.placeholder = w.hint; this.field.maxLength = w.max; $('send').textContent = again ? 'Create new' : w.send;
    $('examples').replaceChildren(...(this.mode === 'edit' ? this.dares : []).map(t => Object.assign(document.createElement('button'), { type: 'button', textContent: t })));
  }
}
