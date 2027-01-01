// The strip of versions: one picture per version, in order, the one that stands now lit. Where you went on from an older version the way
// splits, and a small button shows the other ways. Nothing is ever thrown away by going back.
import { changed, here, load, store } from './index.js';
import { icon, make, shot } from './icons.js';
import { did, way, words } from './tree.js';
import { rail } from '../rail.js';

export function mountTimeline(el, { onOpen, onWhy, onDraw = () => {} }) {
  const list = make('ol', { class: 'tl-list' }), line = make('p', { class: 'tl-line' }), others = make('div', { class: 'tl-ways', hidden: true, role: 'group', 'aria-label': 'Other ways from here' }); el.classList.add('tl'); el.hidden = true; const step = (name, sign, mark) => make('button', { class: `tl-step tl-${name}`, type: 'button', 'aria-label': `${sign < 0 ? 'Earlier' : 'Later'} versions`, text: mark, onclick: () => list.scrollBy({ left: sign * list.clientWidth * .8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) });
  el.replaceChildren(others, step('earlier', -1, '←'), list, step('later', 1, '→'), line, ...(onWhy ? [make('button', { class: 'tl-why', type: 'button', text: 'Its decisions', onclick: () => onWhy(seen) })] : [])); rail(list);
  let drawn = '', all = [], from = null, seen = null;
  const tell = v => { if (!v) return; const quote = make('b', { text: v.words ? `“${v.words}”` : words(v) }), more = v.parent ? did(v) || (v.kind === 'swap' ? 'Jev’s second choice' : v.words ? '' : v.kind === 'part' ? 'Chosen by you' : '') : 'Where it began'; line.replaceChildren(quote, more ? make('span', { text: more }) : ''); line.title = [v.words || words(v), more, v.note].filter(Boolean).join('\n'); };
  const go = async v => { close(); if (v.id === seen) return; const c = await load(from, v.id); if (c) onOpen(c); };
  const close = back => { if (others.hidden) return; others.hidden = true; const b = list.querySelector('[aria-expanded="true"]'); b?.setAttribute('aria-expanded', 'false'); if (back) b?.focus(); };
  function split(b, stop) {
    if (b.getAttribute('aria-expanded') === 'true') return close(); close(); b.setAttribute('aria-expanded', 'true'); others.replaceChildren(make('p', { text: `${stop.ways.length} ways from here` }), ...stop.ways.map(v => make('button', { 'aria-current': v === stop.v ? 'true' : undefined, class: v.thumb ? undefined : 'tl-soon', onclick: () => go(v) }, shot(v.thumb || (all.find(p => p.id === v.parent) || {}).thumb), make('span', { text: words(v) }))), make('button', { class: 'tl-back back', onclick: () => close(true) }, icon('back'), make('span', { text: 'Back' })));
    others.hidden = false; const seat = el.getBoundingClientRect(); others.classList.toggle('tl-below', seat.top < Math.min(320, others.offsetHeight) + 12); others.style.left = Math.max(8, Math.min(b.getBoundingClientRect().left - el.getBoundingClientRect().left - 20, el.clientWidth - others.offsetWidth - 8)) + 'px'; others.querySelector('button').focus();
  }
  async function draw() {
    const now = here, c = now && !now.ready ? await store.head(now.id) : null; if (now !== here) return; const same = from === (c?.id || null) && seen === now?.version; all = c && !c.gone ? c.versions : []; from = c?.id || null; seen = now?.version; const key = JSON.stringify([from, seen, all.map(v => [v.id, v.thumb.length])]); if (key === drawn) return; drawn = key;
    el.hidden = all.length < 2; onDraw(all.length); if (el.hidden) { list.replaceChildren(); return; } const held = list.contains(document.activeElement), keep = list.scrollLeft, open = same && list.querySelector('.tl-fork[aria-expanded="true"]')?.parentNode.querySelector('.tl-stop').dataset.id; close();
    list.replaceChildren(...way(all, seen).map(stop => { const { v, ways } = stop, on = v.id === seen, b = make('button', { class: 'tl-stop', 'data-id': v.id, 'aria-current': on ? 'step' : undefined, tabindex: on ? 0 : -1, 'aria-label': `${v.parent ? 'Version' : 'First version'}: ${words(v)}${on ? ', on screen now' : ''}`, onclick: () => go(v), onpointerenter: () => tell(v), onfocus: () => tell(v), onpointerleave: () => tell(all.find(v => v.id === seen)), onblur: () => tell(all.find(v => v.id === seen)) }, shot(v.thumb || all.find(p => p.id === v.parent)?.thumb)); if (!v.thumb) b.classList.add('tl-soon');
      const fork = ways.length > 1 && make('button', { class: 'tl-fork', 'aria-expanded': 'false', 'aria-label': `${ways.length} ways from here`, title: `${ways.length} ways from here` }, icon('ways'), make('span', { text: String(ways.length) })); fork && fork.addEventListener('click', () => split(fork, stop)); return make('li', {}, fork, b); }));
    tell(all.find(v => v.id === seen)); list.scrollLeft = keep; const at = list.querySelector('[aria-current]'); if (at) { const l = at.offsetLeft - list.offsetLeft, r = l + at.offsetWidth; if (l < list.scrollLeft + 60 || r > list.scrollLeft + list.clientWidth - 60) list.scrollTo({ left: l - list.clientWidth / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); if (held) at.focus({ preventScroll: true }); }
    if (open) list.querySelector(`[data-id="${CSS.escape(open)}"]`)?.parentNode.querySelector('.tl-fork')?.click();          // only a picture arrived: what was open stays open
  }
  list.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; const all = [...list.querySelectorAll('.tl-stop')], next = all[all.indexOf(e.target.closest('li')?.querySelector('.tl-stop')) + d]; if (next) { e.preventDefault(); next.focus(); } });
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && !others.hidden) { e.stopPropagation(); close(true); } }); document.addEventListener('pointerdown', e => { if (!others.contains(e.target) && !e.target.closest?.('.tl-fork')) close(); });
  changed(draw); draw(); return { draw };
}
