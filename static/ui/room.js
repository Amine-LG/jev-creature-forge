// The room around the creature: where its window is, what colour it has, and how it takes part when something is forged.
// Everything that moves is a transform or a fade of a finished layer, because the processor is busy drawing the creature.
import { character, css, roomOf, theme, toScreen } from './accent.js';
import { NATURAL } from '../forge3d/skin/matter.js';
const $ = id => document.getElementById(id), root = document.documentElement, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const again = (e, name) => { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); };

// The page opens in the colour it was left in.
const KEEP = 'creature-forge-room', kept = () => { try { const c = JSON.parse(localStorage.getItem(KEEP)); return c && Object.entries(c).every(([k, v]) => /^--[a-z]+$/.test(k) && /^#[\da-f]{6}$/.test(v)) ? c : null; } catch { return null; } };

export class Room {
  constructor() { this.colours = kept(); for (const k in this.colours) root.style.setProperty(k, this.colours[k]); this.viewer = null; new ResizeObserver(() => this.measure()).observe($('stage')); addEventListener('resize', () => this.measure()); this.measure(); }
  // The window stands behind the creature, and its lower edge lies where the feet touch the ground. The strip below it is the floor of the room.
  measure() {
    const s = $('stage').getBoundingClientRect(); if (!s.width || !s.height) return; const small = innerWidth < 900, air = { top: small ? 22 : 50, bottom: small ? 14 : 30, wide: small ? .74 : .92 }, seen = this.viewer; if (typeof seen?.pane === 'function') seen.pane({ ...(this.pane || { x: 0, y: 0, w: s.width, h: s.height }), air });      // first the creature finds its place, then the window is set behind its feet
    const side = small ? 14 : 32, x = Math.max(s.left, 0) + side, y = s.top + (small ? 2 : 20), w = s.width - side - (small ? side : 16), sill = clamp(s.height * .1, 22, 74), ground = this.viewer?.model && this.viewer.horizon?.(), low = ground > .4 && ground < .98 ? ground * s.height - s.height * .02 : s.height * (small ? .86 : .8), h = clamp(low, s.height * .62, s.height - sill * .6) - (y - s.top);
    for (const [k, v] of Object.entries({ wx: x, wy: y, ww: w, wh: h, sx: s.left, sy: s.top })) root.style.setProperty('--' + k, `${Math.round(v)}px`); root.style.setProperty('--fit', (h / 473).toFixed(3)); const said = $('echo').textContent; if (said && this.wide !== w) echo(said.replace('\n', ' ')); this.wide = w; const v = this.viewer; if (!v) return;
    const framed = typeof v.pane === 'function'; document.body.classList.toggle('unframed', !framed); if (!framed) return; const round = small ? 34 : 44, at = { x: Math.round(x) - s.left - 1, y: Math.round(y) - s.top - 1, w: Math.round(w) + 2, h: Math.round(h) + 2, radius: round * .82 };      // one pixel over the frame, so no gap shows between them      // the scenery's corners are cut flatter than a circle; this much smaller they fill the frame exactly
    v.pane(this.pane = { ...at, air, spill: { x: at.x + w / 2, y: at.y + h, rx: w * .4, ry: Math.min(s.height - at.y - h - 4, h * .16) } });
  }
  // The creature's own colour fades in over the last one.
  paint(model, phenotype) {
    let next; try { next = css(roomOf(model, phenotype)); } catch (e) { console.warn(e); return; } const old = this.colours; this.colours = next; if (old && JSON.stringify(old) === JSON.stringify(next)) return;
    if (old) { for (const k in old) $('room-old').style.setProperty(k, old[k]); again($('room-old'), 'fading'); } for (const k in next) root.style.setProperty(k, next[k]); try { localStorage.setItem(KEEP, JSON.stringify(next)); } catch { /* only for the next visit */ } document.querySelector('meta[name="theme-color"]').content = next['--wall'];
  }
  // A new creature is on its way: the window goes dark and a seed of light waits in it.
  begin(words = '') { this.heard = 0; const f = $('forming'); f.removeAttribute('style'); f.style.setProperty('--n', 0); $('stage').classList.remove('heard'); this.say(words); }
  // What was asked for, as large as the hall allows. It is there from the first moment, before any answer.
  say(words) {
    const e = $('said'); words = String(words).trim().replace(/\s+/g, ' '); if (words.length > 130) words = words.slice(0, 129).replace(/\s\S*$/, '') + '…'; e.textContent = words; if (!words) return; const high = parseFloat(root.style.getPropertyValue('--wh')) * .4; let a = 20, b = innerWidth < 900 ? 62 : 128;
    while (b - a > 2) { const s = (a + b) / 2; e.style.fontSize = `${s}px`; if (e.offsetHeight > high || e.scrollWidth > e.clientWidth + 1) b = s; else a = s; } e.style.fontSize = `${Math.floor(a)}px`;
  }
  // Its body is decided but not grown yet: the light already takes its colour.
  tint(ph) {
    try { const l = ph?.looks?.all || {}, own = l.color || { moss: [.1, .22, .03], frost: [.6, .8, .95] }[l.over?.kind] || NATURAL[l.material], coat = own ? [own] : Object.values(ph?.coat || {}).filter(Array.isArray).map(c => c.slice(0, 3)), t = css(theme(character(coat.map(c => c.map(v => toScreen(Math.min(1, Math.max(0, v))))), { eye: ph.eye?.iris, habitat: ph.habitat }))); for (const k of ['--spark', '--low', '--text']) $('forming').style.setProperty(k, t[k]); } catch (e) { console.warn(e); }
  }
  hit() { $('stage').classList.add('heard'); $('forming').style.setProperty('--n', this.heard = Math.min(8, (this.heard || 0) + 1)); again($('forming'), 'hit'); }                                                   // a real decision has landed
  reveal() { again($('dawn'), 'now'); }                                                   // the creature stands complete, and the light opens
}
// In the plain rooms the name stands on the wall behind the creature, as large as the wall.
export function echo(text) {
  const e = $('echo'), words = text.split(' '), box = e.parentElement, W = box.clientWidth, H = box.clientHeight; if (!W) return; let best = null;
  for (let cut = words.length; cut > 0; cut--) { const lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean); e.style.fontSize = '100px'; e.textContent = lines.join('\n'); const size = Math.min(100 * W * .94 / e.offsetWidth, H * .92 / lines.length); if (!best || size > best.size * 1.15) best = { size, text: e.textContent }; } e.textContent = best.text; e.style.fontSize = `${Math.floor(best.size)}px`;
}
// The name is as large as its longest word allows.
export function fit(e, most, high) { e.style.fontSize = ''; let size = parseFloat(getComputedStyle(e).fontSize); most && (size = Math.min(size, most)); while (size > 26 && (e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > high)) e.style.fontSize = `${size -= 3}px`; }
