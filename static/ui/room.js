// What surrounds the creature: how much of the scene is free of controls, what colour everything has, and how it takes part when something is forged.
// Everything that moves is a transform or a fade of a finished layer, because the processor is busy drawing the creature.
import { character, css, roomOf, theme, toScreen } from './accent.js';
import { NATURAL } from '../forge3d/skin/matter.js';
// The card and the dock lie under the scene on an upright phone only; page.css says the same.
export const stacked = () => matchMedia('(max-width: 899px) and (not ((max-height: 520px) and (min-aspect-ratio: 7/5)))').matches;
export const sideways = () => matchMedia('(max-height: 520px) and (min-aspect-ratio: 7/5)').matches, handheld = () => stacked() || sideways();
const $ = id => document.getElementById(id), root = document.documentElement, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const again = (e, name) => { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); };

// The page opens in the colour it was left in.
const KEEP = 'creature-forge-room', kept = () => { try { const c = JSON.parse(localStorage.getItem(KEEP)); return c && Object.entries(c).every(([k, v]) => /^--[a-z]+$/.test(k) && /^#[\da-f]{6}$/.test(v)) ? c : null; } catch { return null; } };

export class Room {
  constructor() { this.colours = kept(); for (const k in this.colours) root.style.setProperty(k, this.colours[k]); this.viewer = null; const o = new ResizeObserver(() => this.measure()); for (const id of ['ask', 'tag', 'timeline', 'progress', 'progress-words', 'menu', 'shelf']) o.observe($(id)); addEventListener('resize', () => this.measure()); this.measure(); }
  // The scene covers the page; controls float over it. The viewer hears how much of each edge they cover and keeps the whole creature in what is left.
  measure() {
    const W = innerWidth, H = innerHeight, small = stacked(), aside = !small && sideways(), view = document.body.dataset.view, side_ = this.side || { right: 0, bottom: 0 }, box = id => { const e = $(id), r = e.getBoundingClientRect(); return r.width && r.height && r.bottom > 0 && getComputedStyle(e).visibility !== 'hidden' ? r : null; }, dock = box('ask'), top = box('top'), line = box('timeline'), who = box('tag'), told = document.body.matches('[data-view="busy"], [data-asking], [data-tree="ready"]') && box('progress'), key = !small && box('nokey'), full = r => r && r.width > W * .7;
    // What really stands in front of the creature. The card with only the name is a small corner: the creature stays in the middle under it.
    // On a phone the opened sentence lies over the scene for a moment, so nothing moves for it.
    const open = !!who && $('tag').hasAttribute('data-open'), head = Math.max(small && top ? top.bottom : 0, small && who && !open ? who.bottom : 0, line ? line.bottom : 0, small && open ? this.covered?.top || 0 : 0), menu = !small && box('menu') ? $('menu').offsetWidth : 0, drawer = !small && document.querySelector('dialog.lib[open]')?.offsetWidth || 0;
    const column = aside ? Math.max(0, ...[who, dock].filter(r => r && !full(r)).map(r => W - r.left)) : 0, left = small ? 0 : Math.max(open && !aside ? Math.round(who.right) : 12, drawer), right = small ? 0 : Math.max(12 + side_.right, menu, column), top_ = Math.round(Math.max(head + (small ? 4 : line ? 6 : 0), !small && !aside && who && !open ? who.bottom : 0, aside ? 8 : 0));
    // A note above the dock counts when it stands where the creature does.
    const note = view !== 'busy' && box('progress-words'), middle = (left + W - right) / 2, reach = (W - left - right) * .22, noted = note && note.left < middle + reach && note.right > middle - reach ? note.top : H, foot = dock && (!aside || full(dock)) ? dock.top : H - 6;
    const floor = Math.min(noted, told ? told.top : H, key && !aside ? key.top : foot), free = { left, top: top_, right, bottom: Math.max(side_.bottom + 6, Math.round(H - floor + 6)) }; this.covered = free;
    if (view !== 'busy' && view !== 'empty') this.viewer?.free?.(free); const ground = this.viewer?.model && this.viewer.horizon?.(), side = small ? 18 : aside ? 14 : 48, y = small || aside ? (top ? top.bottom : 0) + 8 : 24;
    const all = { wx: side, wy: y, ww: W - side * 2, wh: Math.max(120, (told ? told.top : view === 'empty' && small && box('slot') ? box('slot').top : foot) - y - 10), fx: free.left, fy: free.top, fw: W - free.left - free.right, fh: H - free.top - free.bottom }; for (const [k, v] of Object.entries(all)) root.style.setProperty('--' + k, `${Math.round(v)}px`);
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
export function fit(e, most, high, least = 26) { e.style.fontSize = ''; let size = parseFloat(getComputedStyle(e).fontSize); most && (size = Math.min(size, most)); while (size > least && (e.scrollWidth > e.clientWidth + 1 || e.offsetHeight > high)) e.style.fontSize = `${size -= 3}px`; }
// The keyboard of a phone. Some browsers make the page smaller for it, others lay it over the page; either way --seen is what can be seen,
// so the words and their button stand right above it. told(open): it came or went.
export function keyboard(told = () => {}) {
  const v = window.visualViewport, most = new Map(); let up = false;                     // pressing a button takes the focus from the words before the keyboard is gone: only its going counts
  const look = () => { const plain = !v || v.scale < 1.02, H = plain && v ? v.height : innerHeight, field = document.activeElement?.matches?.('textarea, input:not([type="radio"], [type="range"])'); most.set(innerWidth, Math.max(most.get(innerWidth) || 0, innerHeight)); root.style.setProperty('--seen', `${Math.round(H)}px`); root.style.setProperty('--slip', `${plain && v ? Math.round(v.offsetTop) : 0}px`); const now = (!!field || up) && handheld_() && H < most.get(innerWidth) - 120; if (now !== up) { up = now; document.body.toggleAttribute('data-keyboard', up); told(up); } };
  const handheld_ = () => matchMedia('(pointer: coarse)').matches || innerWidth < 900; for (const e of ['resize', 'scroll']) v?.addEventListener(e, look); addEventListener('resize', look); document.addEventListener('focusin', look); document.addEventListener('focusout', () => setTimeout(look)); look();
}
