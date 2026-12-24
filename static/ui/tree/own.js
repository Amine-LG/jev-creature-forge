// A version that Jev decided nothing about, because you chose it by hand (or because its answers were never saved). An empty tree would look broken:
// this says what was changed, shows it before and after, and leads to the decisions that are there.
//   const own = mountOwn(el);   own.show(v, before, judged && (() => …))   own.hide()        v, before: versions as library.versions() lists them
import { words } from '../library/tree.js';
const SAID = {
  part: ['You changed this by hand', 'Jev was not asked, so there are no decisions to show here.'], place: ['You moved it to another place', 'Jev was not asked, so there are no decisions to show here.'],
  swap: ['You took Jev’s second choice', 'Jev had weighed it already and was not asked again, so there are no new decisions here.'], lost: ['No decisions to show', 'The decisions of this version were not saved.'],
};
export const byHand = v => ['part', 'place', 'swap'].includes(v?.kind);
const did = v => { const t = words(v); return t === 'Changed by hand' ? '' : t; };
// What its button is called.
export const title = (v, i) => !v.parent ? '1. The creature' : `${i + 1}. ${v.words || { swap: 'Jev’s second choice', place: 'Another place', part: ['By hand', did(v)].filter(Boolean).join(' · ') }[v.kind] || 'A change'}`;
export function mountOwn(el) {
  const make = (tag, set = {}, ...kids) => { const e = Object.assign(document.createElement(tag), set); e.append(...kids); return e; };
  const picture = (v, says) => v?.thumb ? [make('figure', {}, make('img', { src: v.thumb, alt: '' }), make('figcaption', { textContent: says }))] : [];
  return {
    hide() { el.hidden = true; el.replaceChildren(); },
    show(v, before, onJudged) {
      const [head, why] = SAID[byHand(v) ? v.kind : 'lost'], what = byHand(v) ? did(v) : '', shots = byHand(v) && before?.thumb && v.thumb ? [...picture(before, 'Before'), ...picture(v, 'After')] : [];
      el.replaceChildren(make('h2', { textContent: head }), ...(what ? [make('p', { className: 'own-what', textContent: what })] : []), ...(shots.length ? [make('div', { className: 'own-shots' }, ...shots)] : []), make('p', { textContent: why }), ...(onJudged ? [make('button', { type: 'button', textContent: 'See what Jev decided', onclick: onJudged })] : [])); el.hidden = false;
    },
  };
}
