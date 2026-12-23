// "How Jev made this": a short summary, then every decision with its options, what code did with it, and the part it shaped.
//
//   const how = mountHow(el, { onLight, onWhatIf, onUndo, onReplay, onSpace, onClose })
//   how.open(state, { part, row })     state: { tree, words, change, model, calls, ms, cost, raw }. part: only what made this part. row: opened at once.
//       tree      `done.tree`, or any flat list of rows          change   for a version made by an edit: { words, rows, changes: [{ part, text }], stayed: ['head', …], note }
//       raw       [{ name, ms, input_tokens, output_tokens, cost_usd, request, response }], or a function that fetches it (a promise is fine)
//   how.refresh(state)                 the creature changed: the same place, with the new answers.
//   how.close()    how.shown
//
//   onLight(parts | null)              parts the chosen decision shaped, for viewer.glow().
//   onWhatIf({ id, option, text, again })  "What if?" again false: exchange this one answer and draw, no call. again true: the answer only steered what was
//                                      asked after it, so Jev is asked again from there (POST /api/whatif with again: true, a stream like generate).
//                                      Return a promise; a rejection's message is shown.
//   onUndo()                           take the "What if?" back.
//   onVersus()                         "Why Jev?", when state.versus. onReplay() "Watch it grow".        onSpace({ right, bottom })   what the panel covers, for viewer.free().
import { make } from '../library/icons.js';
import { NAMES } from '../words.js';
import { facts, flat, forPart, levels, percent, summary } from './rows.js';
export { flat, forPart, levels, summary };
const PATHS = { close: 'M6 6l12 12M18 6 6 18', back: 'M10.5 5.5 4 12l6.5 6.5M4 12h16', grow: 'M12 20.5V9M12 14c0-3.5-2.5-5-6-5 0 3.5 2.5 5 6 5ZM12 10.5c0-3.5 2.5-6 6.5-6 0 4-2.5 6-6.5 6Z', code: 'M8.5 7.5 4 12l4.5 4.5M15.5 7.5 20 12l-4.5 4.5', copy: 'M8.5 8.5h11v11h-11zM15.5 8.5v-4h-11v11h4', undo: 'M8.5 5 4.5 9l4 4M4.5 9H14a5.5 5.5 0 0 1 0 11h-3', words: 'M4 5.5h16v11H9.5L5.5 20v-3.5H4z', tap: 'M9.5 13V5.5a1.7 1.7 0 0 1 3.4 0V11l4.6 1c1.3.3 2 1.2 1.8 2.5l-.8 5.5h-7.5L7 15.5c-.9-1.3.9-2.8 2.5-1.5Z', rule: 'M4.5 8h15v8h-15zM8.5 8v3M12 8v4M15.5 8v3' };
const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', PATHS[k]); s.append(p); return s; };
const LIT = { crown: ['horns', 'ears'], back: ['back', 'wings', 'shell'], legs: ['legs', 'feet'], skin: ['coat'], place: null }, lit = r => { const p = r.part || r.region; return !p || p === 'place' ? null : r.part ? [r.part] : p in LIT ? LIT[p] : [p]; }, called = p => NAMES[p] || (p === 'crown' ? 'Top of its head' : p === 'skin' ? 'Skin' : p[0].toUpperCase() + p.slice(1));
const SOURCE = { jev: 'Jev', words: 'Your words', tap: 'Your tap', code: 'Code rule' }, list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountHow(el, { onLight = () => {}, onWhatIf, onUndo, onReplay, onVersus, onSpace = () => {}, onClose = () => {} } = {}) {
  let state = null, rows = [], open = new Set(), only = null, busy = false, from = null;
  const title = make('h2', { id: 'hw-title', tabindex: '-1' }), shut = make('button', { class: 'hw-bare back', 'aria-label': 'Back', onclick: () => back() }, icon('back'), make('span', { text: 'Back' })), body = make('div', { class: 'hw-body' }), said = make('div', { class: 'hw-said', role: 'status' }), foot = make('footer', { class: 'hw-foot' });
  el.classList.add('how'); el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'hw-title'); el.replaceChildren(make('header', {}, title, shut), body, said, foot);
  // One step back: from the raw requests to the summary, from the summary to the creature.
  function back() { if (el.dataset.view !== 'raw') return close(); draw(); body.scrollTop = 0; title.focus(); }
  el.addEventListener('keydown', e => { if (e.key !== 'Escape') return; e.stopPropagation(); if (el.dataset.view === 'raw') { draw(); title.focus(); } else close(); });
  const space = () => { if (el.hidden) return onSpace({ right: 0, bottom: 0 }); const w = el.offsetWidth, low = w > innerWidth * .8; onSpace(low ? { right: 0, bottom: el.offsetHeight } : { right: w + 16, bottom: 0 }); };
  addEventListener('resize', () => { if (!el.hidden) space(); });
  const tell = (text, undo) => said.replaceChildren(...(text ? [make('p', { text }), undo && onUndo && make('button', { onclick: async () => { said.replaceChildren(); await onUndo(); } }, icon('undo'), make('span', { text: 'Undo' }))].filter(Boolean) : []));

  // What your words mean is Jev's judgment too: such a row says both.
  const judged = r => r.source === 'jev' || r.source !== 'tap' && r.win.p !== null;
  // One decision. Closed: question, winner, how sure, and one bar that shows how the options shared Jev's vote. Open: every option by name.
  function share(r) {
    const known = r.options.filter(o => o.p !== null); if (!judged(r) || known.length < 2) return null; const bar = make('span', { class: 'hw-share', 'aria-hidden': 'true' }); let rest = 0, n = 0;
    for (const o of known) { if (o.p < .012 || n > 6) { rest += o.p; continue; } const s = make('i', { class: o === r.win ? 'win' : o === r.second ? 'second' : undefined }); s.style.flexGrow = o.p; bar.append(s); n++; } if (rest > .012) { const s = make('i'); s.style.flexGrow = rest; bar.append(s); } return bar;
  }
  const how_sure = r => !judged(r) ? '' : r.source === 'code' ? `after Jev’s choice, ${percent(r.win.p)}` : r.source === 'words' ? `as Jev read them${r.win.p >= .93 ? ', certain' : `, ${percent(r.win.p)} sure`}` : r.state === 'flat' ? 'no clear favourite' : r.win.p === null ? '' : r.win.p >= .93 ? 'certain' : r.state === 'close' ? `${percent(r.win.p)}, a close call` : `${percent(r.win.p)} sure`;
  const mark = r => make('span', { class: 'hw-mark' }, r.source !== 'jev' && icon({ words: 'words', tap: 'tap', code: 'rule' }[r.source]), make('b', { text: SOURCE[r.source] }), make('span', { text: how_sure(r) }));
  function entry(r) {
    const on = open.has(r.id), id = `hw-of-${r.id}`, more = make('div', { class: 'hw-more', id, hidden: !on }), li = make('li', { 'data-row': r.id, 'data-from': r.source, 'data-on': on }, make('button', { class: 'hw-row', 'aria-expanded': String(on), 'aria-controls': id, onclick: () => pick(r.id) }, make('span', { class: 'hw-ask', text: r.ask }), make('span', { class: 'hw-win', text: r.win.text }), share(r), mark(r)), more); if (on) details(r, more); return li;
  }
  function details(r, box) {
    const best = r.options.reduce((a, o) => (o.p ?? -1) > (a?.p ?? -1) ? o : a, null), shown = r.options.slice(0, 8), left = r.options.length - shown.length + r.more;
    const names = make('ol', { class: 'hw-options', 'aria-label': 'The options' }, ...shown.map(o => {
      const bar = make('i'); bar.style.transform = `scaleX(${o.p === null ? 0 : Math.max(.006, o.p)})`;
      return make('li', { class: o === r.win ? 'win' : o === r.second ? 'second' : undefined }, make('span', { text: o.text }), make('em', { text: percent(o.p) }), o.p !== null && make('u', { 'aria-hidden': 'true' }, bar), o === r.second && onWhatIf && make('button', { class: 'hw-if', disabled: busy, onclick: () => whatIf(r, o) }, make('b', { text: 'What if?' }), make('span', { text: r.again ? 'Ask Jev again from here' : 'See it with this instead' })));
    }));
    const line = [r.source === 'tap' && best && best !== r.win && best.p !== null ? `Jev had chosen: ${best.text} (${percent(best.p)}).` : '', r.state === 'flat' ? 'No answer stood out, so this question said little here.' : ''].filter(Boolean).join(' ');
    box.replaceChildren(...[r.options.length > 1 && names, left > 0 && make('p', { class: 'hw-left', text: `and ${left} more` }), line && make('p', { text: line }), r.did && r.did !== r.rule?.says && make('p', {}, make('b', { text: r.source === 'code' && !r.rule ? 'The rule: ' : 'What code did with it: ' }), make('span', { text: r.did })), r.rule && make('p', {}, make('b', { text: 'The rule: ' }), make('span', { text: r.rule.says })), became(r) && make('p', {}, make('b', { text: 'It became: ' }), make('span', { text: became(r) })), (r.part || r.region) && make('p', {}, make('b', { text: 'Shaped: ' }), make('span', { text: called(r.part || r.region) }))].filter(Boolean));
  }
  // The answer a rule put in place of this one, by the name it has among the options of the same part.
  const became = r => { const k = r.rule?.became; if (k === null || k === undefined || String(k) === r.win.key) return ''; return rows.filter(x => x.region === r.region).flatMap(x => x.options).find(o => o.key === String(k))?.text || ''; };
  const seat = id => [...body.querySelectorAll('[data-row]')].find(e => e.dataset.row === id);
  function pick(id, { show = false } = {}) {
    const r = rows.find(r => r.id === id); if (!r) return; if (!seat(id)) { only = null; draw(); } const li = seat(id); if (!li) return;
    const on = show || !open.has(id); for (const o of [...open]) if (o !== id || !on) fold(o); if (!on) { onLight(null); return; }
    open.add(id); li.dataset.on = ''; li.firstChild.setAttribute('aria-expanded', 'true'); li.lastChild.hidden = false; details(r, li.lastChild); onLight(lit(r)); if (show) { li.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); li.firstChild.focus({ preventScroll: true }); }
  }
  function fold(id) { open.delete(id); const li = seat(id); if (!li) return; delete li.dataset.on; li.firstChild.setAttribute('aria-expanded', 'false'); li.lastChild.hidden = true; li.lastChild.replaceChildren(); }
  async function whatIf(r, o) {
    if (busy) return; const lock = on => { busy = on; el.toggleAttribute('data-busy', on); body.querySelectorAll('.hw-if').forEach(b => { b.disabled = on; }); }; lock(true); tell(r.again ? 'Jev is asked again from here, in 1 to 4 calls. What came before stays.' : 'One answer changes. No new question goes to Jev.');
    try { await onWhatIf({ id: r.id, option: o.key, text: o.text, again: r.again }); tell(r.again ? 'Jev judged everything after this answer again. What came before stayed as it was.' : 'The same creature with that one answer exchanged. The answers after it stayed as they were.', true); } catch (e) { tell(e?.message || 'That could not be changed.'); } finally { lock(false); }
  }

  // A link and not a button: only that flows and breaks like the words around it.
  const blank = x => { const go = e => { e.preventDefault(); pick(x.row, { show: true }); }; return make('a', { class: 'hw-blank', href: `#hw-of-${x.row}`, role: 'button', title: 'See this decision', onclick: go, onkeydown: e => { if (e.key === ' ') go(e); }, text: x.text }); };
  function tale() {
    const lines = summary(rows); if (!lines.length) return null; const p = make('p', { class: 'hw-tale' });
    lines.forEach((l, i) => { if (i) p.append(' '); l.forEach(x => p.append(typeof x === 'string' ? x : blank(x))); }); return p;
  }
  function change(c, got) {
    const some = c.changes?.length, stayed = c.stayed?.length; return make('section', { class: 'hw-change' }, make('h3', { text: 'Your last change' }), c.words && make('p', { class: 'hw-quote', text: `“${c.words}”` }),
      got.length > 0 && make('h4', { text: 'What Jev understood' }), got.length > 0 && make('ol', { class: 'hw-rows' }, ...got.map(entry)), c.note && make('p', { text: c.note }),
      some && make('h4', { text: 'What changed' }), some && make('ul', { class: 'hw-changes' }, ...c.changes.map(x => make('li', {}, x.part ? make('button', { onclick: () => onLight([x.part]), text: x.text }) : make('span', { text: x.text })))),
      stayed && make('h4', { text: 'What stayed as it was' }), stayed && make('p', { text: list(c.stayed.map((p, i) => i ? called(p).toLowerCase() : called(p))) + '.' }));
  }
  function draw() {
    const at = body.scrollTop, mine = state.change ? flat(state.change.rows) : [], own = new Set(mine.map(r => r.id)); el.dataset.view = only ? 'part' : 'all'; title.textContent = only ? `${called(only)}: how Jev decided` : 'How Jev made this';
    const part = only && forPart(rows, only), page = only ? [part.length ? make('ol', { class: 'hw-rows' }, ...part.map(entry)) : make('p', { class: 'hw-none', text: 'No decision was only about this part. It follows from the rest of the body.' }), make('button', { class: 'hw-all', onclick: () => { only = null; open.clear(); onLight(null); draw(); body.scrollTop = 0; title.focus({ preventScroll: true }); }, text: 'Show how all of it was made' })]
      : [tale(), make('p', { class: 'hw-facts', text: facts(state, rows) }), state.change && change(state.change, mine), ...levels(rows.filter(r => !own.has(r.id))).map(l => make('section', { 'data-level': l.level }, make('h3', { text: l.title }), make('p', { class: 'hw-says', text: l.says }), make('ol', { class: 'hw-rows' }, ...l.rows.map(entry)))), !rows.length && make('p', { class: 'hw-none', text: 'This creature was kept without its decisions.' })];
    body.replaceChildren(...page.filter(Boolean)); body.scrollTop = at; foot.replaceChildren(...[onVersus && state.versus && make('button', { class: 'hw-versus', onclick: onVersus }, make('span', { text: 'Why Jev?' })), onReplay && rows.length > 0 && make('button', { onclick: () => { close(); onReplay(); } }, icon('grow'), make('span', { text: 'Watch it grow' })), state.raw && make('button', { class: 'hw-dev', onclick: raw }, icon('code'), make('span', { text: 'For developers' }))].filter(Boolean)); foot.hidden = !foot.childNodes.length;
  }

  // Exactly what was sent and what came back.
  async function raw() {
    el.dataset.view = 'raw'; open.clear(); title.textContent = 'Requests and answers'; onLight(null); tell(''); body.replaceChildren(make('p', { class: 'hw-none', text: 'One moment.' })); body.scrollTop = 0; foot.hidden = true; foot.replaceChildren(); title.focus();
    let calls; try { calls = typeof state.raw === 'function' ? await state.raw() : state.raw; } catch { calls = null; } if (el.dataset.view !== 'raw') return; if (!calls?.length) { body.replaceChildren(make('p', { class: 'hw-none', text: 'The raw requests of this creature are not here any more.' })); return; }
    const text = v => typeof v === 'string' ? v : JSON.stringify(v, null, 2) ?? '', copy = (label, value) => make('button', { class: 'hw-copy', onclick: async e => { const b = e.currentTarget.lastChild; try { await navigator.clipboard.writeText(text(value())); b.textContent = 'Copied'; } catch { b.textContent = 'Copying is not allowed here'; } setTimeout(() => { b.textContent = label; }, 1600); } }, icon('copy'), make('span', { text: label }));
    foot.hidden = false; foot.append(copy('Copy everything', () => calls)); body.replaceChildren(make('p', { class: 'hw-facts', text: facts(state, rows) }), ...calls.map((c, i) => {
      const d = make('details', { class: 'hw-call' }, make('summary', {}, make('b', { text: `${i + 1}. ${c.name || 'Request'}` }), make('span', { text: [c.ms && `${Math.round(c.ms)} ms`, c.input_tokens && `${c.input_tokens.toLocaleString('en')} tokens in`, c.output_tokens && `${c.output_tokens.toLocaleString('en')} out`, c.cost_usd && `$${c.cost_usd.toFixed(5)}`, c.cut && 'shortened'].filter(Boolean).join(' · ') })));
      d.addEventListener('toggle', () => { if (d.open && d.childNodes.length < 2) d.append(...[['Request', c.request], ['Answer', c.response]].flatMap(([k, v]) => [make('div', { class: 'hw-line' }, make('h4', { text: k }), copy('Copy', () => v)), make('pre', { tabindex: '0', text: text(v) })])); }); return d;
    }));
  }

  // The answers of an edit replace older ones to the same question.
  function take(s) { state = s || {}; const mine = state.change ? flat(state.change.rows) : [], ids = new Set(mine.map(r => r.id)); rows = [...mine, ...flat(state.tree).filter(r => !ids.has(r.id))]; }
  function show(s, { part = null, row = null } = {}) { if (el.hidden) from = document.activeElement; take(s); open.clear(); only = part; tell(''); el.hidden = false; draw(); body.scrollTop = 0; space(); title.focus({ preventScroll: true }); if (part) onLight(lit({ part })); if (row) pick(row, { show: true }); }
  function refresh(s) { if (el.hidden) return; take(s); for (const id of [...open]) if (!rows.some(r => r.id === id)) open.delete(id); if (el.dataset.view !== 'raw') draw(); }
  function close() { if (el.hidden) return; el.hidden = true; open.clear(); onLight(null); space(); if (from?.isConnected) from.focus({ preventScroll: true }); from = null; onClose(); }
  return { open: show, refresh, close, get shown() { return !el.hidden; } };
}
