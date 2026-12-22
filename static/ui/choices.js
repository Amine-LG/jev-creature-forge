// The quiet controls: picture quality, background, sound, dance style. Each shows what is chosen now; nothing here ever asks Jev or changes the creature.
import { prefs } from './prefs.js';
import { NAMES, STYLES, styleOf } from '../forge3d/score.js';
const $ = id => document.getElementById(id), press = (box, key, now) => { for (const b of $(box).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset[key] === now)); };
const SAID = { light: 'Light: quick on any computer.', medium: 'Medium: finer skin and softer shadows.', high: 'High: everything, for a strong graphics card.' };

export class Choices {
  constructor({ changed }) {
    this.level = 'light'; this.manner = null; this.changed = changed;
    for (const [box, key] of [['quality', 'quality'], ['background', 'background']]) $(box).addEventListener('click', e => { const b = e.target.closest('button'); if (b) prefs.set({ [key]: b.dataset[key] }); });
    $('mute').addEventListener('click', () => { const p = prefs.get(); prefs.set({ sound: !p.sound || !p.volume, volume: p.volume || .6 }); });
    $('volume').addEventListener('input', e => prefs.set({ volume: e.target.value / 100, sound: +e.target.value > 0 }));
    $('styles').replaceChildren(...STYLES.map(s => { const b = document.createElement('button'), mark = document.createElement('small'); b.type = 'button'; b.dataset.style = s; b.append(NAMES[s], mark); b.addEventListener('click', () => prefs.set({ dance: s === this.own ? 'auto' : s })); return b; }));
    let was = prefs.get(); prefs.on(now => { const before = was; was = now; this.draw(); this.changed(now, before); }); this.draw();
  }
  // The style in Jev's words or, without them, in the creature's own temperament.
  get own() { return styleOf(this.manner || {}); }
  get style() { const d = prefs.get().dance; return d === 'auto' ? this.own : d; }
  creature(phenotype) { this.manner = phenotype?.manner || null; this.draw(); }
  running(level) { this.level = level; this.wait = null; this.draw(); }
  // A finer picture is being made; the old one stays until then. A share is shown only when the picture maker really reports one.
  waiting(level) { this.wait = { level }; this.draw(); }
  loading(share, words) { if (this.wait) { Object.assign(this.wait, { share, words }); this.draw(); } }
  draw() {
    const p = prefs.get(), loud = p.sound && p.volume > 0; press('quality', 'quality', p.quality); press('background', 'background', p.background); press('styles', 'style', this.style); $('where').hidden = p.background !== 'full'; document.body.dataset.background = p.background;
    const w = this.wait; $('quality').toggleAttribute('data-wait', !!w); $('quality').style.setProperty('--share', w?.share ?? 0); $('quality-words').textContent = w ? `Loading ${w.level[0].toUpperCase() + w.level.slice(1)}${w.share > 0 ? `, ${Math.round(w.share * 100)}%` : ''}. ${w.words || 'You can go on meanwhile.'}` : p.quality === 'auto' ? `Now ${this.level}. ${this.why || ''}`.trim() : SAID[p.quality];
    $('mute').setAttribute('aria-pressed', String(loud)); $('mute').title = loud ? 'Turn the sound off' : 'Turn the sound on'; $('mute-icon').setAttribute('href', loud ? '#i-sound' : '#i-mute'); $('volume').value = Math.round((p.sound ? p.volume : 0) * 100);
    for (const b of $('styles').children) b.toggleAttribute('data-own', b.dataset.style === this.own); for (const b of $('styles').children) b.lastChild.textContent = b.dataset.style !== this.own ? '' : this.manner?.dance ? "Jev's pick" : 'Suits it';
  }
}
