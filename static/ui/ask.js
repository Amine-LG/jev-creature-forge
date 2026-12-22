// The one input. It always says whether your words change this creature or start a new one.
const WORDS = {
  edit: { label: 'Change this creature', hint: 'Change its head to a dinosaur', send: 'Change it', max: 400, examples: ['Give it wings', 'Make it red', 'Make it older and thinner'] },
  new: { label: 'Describe a creature', hint: 'An owl crossed with an octopus, made of wet stone', send: 'Create', max: 500, examples: ['A human crossed with a horse', 'Something that guards a drowned church'] },
};
const $ = id => document.getElementById(id);

export class Ask {
  constructor(submit) {
    this.mode = 'new'; this.exists = false; const field = this.field = $('words');
    $('ask').addEventListener('submit', e => { e.preventDefault(); submit(field.value, this.mode, e.timeStamp); });
    field.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(field.value, this.mode, e.timeStamp); } });
    $('choice').addEventListener('change', e => { this.choose(e.target.value); field.focus(); });
    $('examples').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { field.value = b.textContent; this.hush(); $('send').focus(); } });
    this.sync();
  }
  // A creature on screen is what you most likely want to change; with none there is nothing to change.
  creature(exists) { this.exists = exists; this.choose(exists ? 'edit' : 'new'); }
  choose(mode) { this.mode = this.exists ? mode : 'new'; this.sync(); }
  clear(text) { if (this.field.value.trim() === text) this.field.value = ''; }
  hush() { $('examples').classList.toggle('quiet-now', this.field.value.trim() !== ''); }      // examples step back once you have words of your own
  sync() {
    const w = WORDS[this.mode], again = this.mode === 'new' && this.exists; $('choice').hidden = !this.exists; for (const r of document.getElementsByName('mode')) r.checked = r.value === this.mode;
    $('words-label').textContent = w.label; this.field.placeholder = w.hint; this.field.maxLength = w.max; $('send').textContent = again ? 'Create new' : w.send;
    $('examples').dataset.mode = this.mode; $('examples').replaceChildren(...w.examples.map(t => Object.assign(document.createElement('button'), { type: 'button', textContent: t }))); this.hush();
  }
}
