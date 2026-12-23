// What surrounds the creature: how much of the scene is free of controls, what colour everything has, and how it takes part when something is forged.
// Everything that moves is a transform or a fade of a finished layer, because the processor is busy drawing the creature.
import { character, css, roomOf, theme, toScreen } from './accent.js';
import { NATURAL } from '../forge3d/skin/matter.js';
// The card and the dock lie under the scene on an upright phone only; page.css says the same.
export const stacked = () => matchMedia('(max-width: 899px) and (not ((max-height: 520px) and (min-aspect-ratio: 7/5)))').matches;
const $ = id => document.getElementById(id), root = document.documentElement, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const again = (e, name) => { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); };

// The page opens in the colour it was left in.
const KEEP = 'creature-forge-room', kept = () => { try { const c = JSON.parse(localStorage.getItem(KEEP)); return c && Object.entries(c).every(([k, v]) => /^--[a-z]+$/.test(k) && /^#[\da-f]{6}$/.test(v)) ? c : null; } catch { return null; } };

export class Room {
  constructor() { this.colours = kept(); for (const k in this.colours) root.style.setProperty(k, this.colours[k]); this.viewer = null; const o = new ResizeObserver(() => this.measure()); for (const id of ['ask', 'tag', 'timeline', 'progress', 'progress-words', 'menu', 'shelf']) o.observe($(id)); addEventListener('resize', () => this.measure()); this.measure(); }
  // The scene covers the page; controls float over it. The viewer hears how much of each edge they cover and keeps the whole creature in what is left.
  measure() {
    const W = innerWidth, H = innerHeight, small = stacked(), view = document.body.dataset.view, side_ = this.side || { right: 0, bottom: 0 }, box = id => { const e = $(id), r = e.getBoundingClientRect(); return r.width && r.height && r.bottom > 0 && getComputedStyle(e).visibility !== 'hidden' ? r : null; }, dock = box('ask') || { top: H - 6 }, top = box('top'), line = box('timeline'), who = box('tag'), told = view === 'busy' && box('progress'), key = !small && box('nokey');
    // What really stands in front of the creature. The card with only the name is a small corner: the creature stays in the middle under it.
    const head = Math.max(small && top ? top.bottom : 0, line ? line.bottom : 0), open = !!who && $('tag').hasAttribute('data-open'), menu = !small && box('menu') ? $('menu').offsetWidth : 0, drawer = !small && document.querySelector('dialog.lib[open]')?.offsetWidth || 0;
    const left = small ? 0 : Math.max(open ? Math.round(who.right) : 12, drawer), right = small ? 0 : Math.max(12 + side_.right, menu), top_ = Math.round(Math.max(head + (small ? 4 : line ? 6 : 0), !small && who && !open ? who.bottom : 0));
    // A note above the dock counts when it stands where the creature does.
    const note = view !== 'busy' && box('progress-words'), middle = (left + W - right) / 2, reach = (W - left - right) * .22, noted = note && note.left < middle + reach && note.right > middle - reach ? note.top : H;
    const floor = Math.min(noted, small && who ? Math.min(who.top, dock.top) : key ? key.top : dock.top), free = { left, top: top_, right, bottom: Math.max(side_.bottom + 6, Math.round(H - floor + 6)) }; this.covered = free;
    if (view !== 'busy' && view !== 'empty') this.viewer?.free?.(free); const ground = this.viewer?.model && this.viewer.horizon?.(), side = small ? 18 : 48, y = small ? (top ? top.bottom : 0) + 8 : 24;
    const all = { wx: side, wy: y, ww: W - side * 2, wh: Math.max(120, (told ? told.top : view === 'empty' && small && box('slot') ? box('slot').top : dock.top) - y - 10), fx: free.left, fy: free.top, fw: W - free.left - free.right, fh: H - free.top - free.bottom }; for (const [k, v] of Object.entries(all)) root.style.setProperty('--' + k, `${Math.round(v)}px`);
    root.style.setProperty('--ground', `${Math.round((view !== 'empty' && ground > .3 && ground < .98 ? ground : small ? .6 : .72) * 100)}%`); this.hall = { left: small ? 0 : side, top: y, right: small ? 0 : side, bottom: Math.round(H - y - all.wh) };
  }
  // The creature's own colour fades in over the last one.
  paint(model, phenotype) {
    let next; try { next = css(roomOf(model, phenotype)); } catch (e) { console.warn(e); return; } const old = this.colours; this.colours = next; if (old && JSON.stringify(old) === JSON.stringify(next)) return;
    if (old) { for (const k in old) $('room-old').style.setProperty(k, old[k]); again($('room-old'), 'fading'); } for (const k in next) root.style.setProperty(k, next[k]); try { localStorage.setItem(KEEP, JSON.stringify(next)); } catch { /* only for the next visit */ } document.querySelector('meta[name="theme-color"]').content = next['--wall'];
  }
  // Its body is decided but not grown yet: the tree of decisions already takes its colour. Without a creature it has the colour of the room again.
  tint(ph) {
    if (!ph) { $('tree').removeAttribute('style'); return; } try { const l = ph?.looks?.all || {}, own = l.color || { moss: [.1, .22, .03], frost: [.6, .8, .95] }[l.over?.kind] || NATURAL[l.material], coat = own ? [own] : Object.values(ph?.coat || {}).filter(Array.isArray).map(c => c.slice(0, 3)), t = css(theme(character(coat.map(c => c.map(v => toScreen(Math.min(1, Math.max(0, v))))), { eye: ph.eye?.iris, habitat: ph.habitat }))); for (const k of ['--spark', '--low', '--text']) $('tree').style.setProperty(k, t[k]); } catch (e) { console.warn(e); }
  }
}
// The name is as large as its longest word allows.
export function fit(e, most, high) { e.style.fontSize = ''; let size = parseFloat(getComputedStyle(e).fontSize); most && (size = Math.min(size, most)); while (size > 26 && (e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > high)) e.style.fontSize = `${size -= 3}px`; }
