// The panel of one part: everything that is possible for it, as pictures. What is pressed happens at once and asks Jev nothing.
//
//   import { mountPartPanel } from './ui/parts/panel.js';
//   const panel = mountPartPanel(document.getElementById('part-panel'), { onApply, onUndo, onAsk, onClose, onSpace });
//   panel.open({ part, creature: { genome, decisions }, why })      panel.close()      panel.shown      panel.refresh(creature)
//
//   onApply({ part, edits, text })  draw the creature again with genome = { ...genome, edits } through /api/phenotype. Return (a promise of) the new
//                                   { genome, decisions }, or nothing when it could not be done. `text` is a short sentence: "Tail of a wolf".
//   onUndo()                        take the last change back; returns the same as onApply. Left out: the panel goes back by itself.
//   onAsk(part)                     "Say it in your own words": the main input, with this part meant.
//   onClose(part)                   the panel is gone.
//   onSpace({ right, bottom })      how many pixels of the page the panel covers, for viewer.free(). Zeros when it closes.
//   why                             optional: { text, origin, second: { label, take() }, more: { label, take() } }: the reason, Jev's second choice, and the way to all decisions about this part.
import { withBack, withOrder, withShape, withSize, withoutPart } from './orders.js';
import { file, version } from '../files.js';
import { stacked } from '../room.js';
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== false)); return e; }, HERE = file('parts/');
const cap = s => s && s[0].toUpperCase() + s.slice(1), TABS = [['shape', 'Shape'], ['size', 'Size'], ['colour', 'Colour'], ['material', 'Material'], ['worn', 'Worn']], FIRST = 12;
const PIECE = { grown: 'Grown-up', phones: 'Headphones', nimble: 'Fingers', star_on_stalk: 'Star on stem', four_point_star: '4-point star', crown_sign: 'Crown', crescent_moon: 'Crescent', plug_on_a_cable: 'Cable plug', scorpion_sting: 'Sting', fall_of_strands: 'Loose cords', fan_of_feathers: 'Feather fan', two_webbed_feet: 'Webbed feet', nothing_there: 'Bare back' };
const ICON = { close: 'M6 6l12 12M18 6L6 18', undo: 'M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3', reset: 'M4 12a8 8 0 1 0 3-6.200M4 4v5h5', remove: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', words: 'M4 6h16v11H9l-5 4z', search: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14M16.500 16.500L21 21' };
const icon = k => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${ICON[k]}"/>`; return s; };
async function possible(part, { genome, decisions }, signal) {
  const r = await fetch('/api/choices', { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-creature-forge': '1', ...(version ? { 'x-creature-files': version } : {}) }, body: JSON.stringify({ part, genome, history: decisions || [] }) })
    .catch(e => { if (e.name === 'AbortError') throw e; throw new Error('The app cannot reach its server right now. Close this and tap again.'); });
  if (!r.ok) throw new Error('The choices for this part could not be loaded. Close it and tap again.'); return r.json();
}

export function mountPartPanel(box, { onApply, onUndo, onAsk, onClose, onSpace } = {}) {
  let part = null, creature = null, data = null, why = null, tab = 'shape', all = false, busy = false, before = [], stop = null, from = null, last = '';
  const css = new URL('./panel.css', import.meta.url).href; if (![...document.styleSheets].some(s => s.href === css) && !document.querySelector(`link[href="${css}"]`)) document.head.append(el('link', { rel: 'stylesheet', href: css }));
  box.classList.add('part-panel'); box.hidden = true; box.setAttribute('role', 'dialog');
  const which = el('select', { className: 'pp-which' }), shut = el('button', { type: 'button', className: 'pp-bare', title: 'Close' }, icon('close')), reason = el('div', { className: 'pp-why' }), find = el('input', { type: 'search', placeholder: matchMedia('(max-width: 899px)').matches ? 'Search' : 'Search: owl, gold, long', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' }), tabs = el('div', { className: 'pp-tabs' }), body = el('div', { className: 'pp-body' }), said = el('p', { className: 'pp-said' }), foot = el('div', { className: 'pp-foot' });
  which.setAttribute('aria-label', 'Which part'); shut.setAttribute('aria-label', 'Close'); find.setAttribute('aria-label', 'Search everything for this part'); tabs.setAttribute('role', 'tablist'); said.setAttribute('role', 'status'); body.id = 'pp-body'; body.setAttribute('role', 'tabpanel');
  box.replaceChildren(el('header', {}, el('span', { className: 'pp-name' }, which), shut), reason, el('label', { className: 'pp-find' }, icon('search'), find), tabs, body, said, foot);

  // ---- pictures ----
  // Each row names its own picture, of its own part and id, with a hash in the address: static/parts/<part>/<id>.webp?v=…
  const look = row => row.pic ? el('img', { className: 'pp-pic', src: HERE + row.pic, alt: '', loading: 'lazy', decoding: 'async', width: 96, height: 96 }) : el('span', { className: 'pp-pic none', textContent: cap(row.name)[0] });
  const nearest = row => row.lent ? 'nearest shape' : '', share = row => row.sure ? `Jev: ${Math.round(row.sure * 100)}%` : '';

  // ---- doing it ----
  async function apply(edits, text, { back = false, note = '' } = {}) {
    if (busy) return; busy = true; box.setAttribute('aria-busy', 'true'); const was = creature.genome.edits || [], name = data?.name || part;          // another part can be opened before this is done
    try {
      const now = back && onUndo ? await onUndo() : await onApply?.({ part, edits, text }); if (!now?.genome) { said.textContent = 'That did not work. Nothing was changed.'; return; }
      if (back) before.pop(); else before.push(was); creature = { genome: now.genome, decisions: now.decisions || creature.decisions }; last = text; said.textContent = back ? 'Taken back.' : note || `${text.length > 32 ? `New ${name}` : text}. You chose this.`; await load(true);
    } catch (e) { if (e.name !== 'AbortError') said.textContent = e.message || 'That did not work. Nothing was changed.'; } finally { busy = false; box.removeAttribute('aria-busy'); }
  }
  const edits = () => creature.genome.edits || [], choose = (order, text, note) => apply(withOrder(edits(), order), text, { note });
  const orderOf = row => row.order || { do: part, from: row.id, ...data.mark };
  const nameOf = row => `${cap(data.name)} of ${/^[aeiou]/.test(row.name) ? 'an' : 'a'} ${row.name}`;

  // ---- the pieces ----
  // A shape the library describes: its picture and what it looks like.
  const line = row => { const b = el('button', { type: 'button' }, look(row), el('span', {}, row.looks, share(row) && el('small', { textContent: share(row) }))); b.dataset.id = row.id; b.setAttribute('aria-pressed', String(!!row.now)); b.addEventListener('click', () => { from = row.id; if (part !== 'back') apply(withShape(edits(), row.orders, data.shapes.find(r => r.now && r.orders)?.orders), row.looks); else apply(withBack(edits(), row.off || row.orders), row.off ? `Taken off: ${row.name}` : row.looks); }); return b; };
  const press = (row, text, order, ...kids) => { const b = el('button', { type: 'button' }, ...kids); b.dataset.id = row.id; b.setAttribute('aria-pressed', String(!!row.now)); b.addEventListener('click', () => { from = row.id; choose(order, text, row.note); }); return b; };
  function pieces(rows) {
    const make = row => {
      const name = PIECE[row.id] || cap(row.name), b = press(row, name, row.orders[0], el('span', { textContent: name }), share(row) && el('small', { textContent: share(row) }));
      b.title = row.looks; b.setAttribute('aria-description', row.looks); return b;
    };
    return [...new Set(rows.map(r => r.kind))].map(k => group(k, 'pieces', rows.filter(r => r.kind === k).sort((a, b) => !!b.now - !!a.now), make));
  }
  const tile = row => press(row, nameOf(row), orderOf(row), look(row), el('span', { textContent: cap(row.name) }), (share(row) || nearest(row)) && el('small', { textContent: [share(row), nearest(row)].filter(Boolean).join(', ') }));
  const dot = row => { const s = el('span', { className: `pp-dot ${row.hex ? '' : row.id}` }); if (row.hex) s.style.setProperty('--dot', row.hex); return press(row, `${cap(data.name)}: ${row.name.toLowerCase()}`, row.order, s, el('span', { textContent: row.name }), row.sure ? el('small', { textContent: share(row) }) : null); };
  const round = row => { const b = el('span', { className: 'pp-ball' }, row.pic && look(row)); if (row.hex) b.style.backgroundColor = row.hex; if (!b.firstChild) b.classList.add(row.id); return b; };
  const ball = row => press(row, `${cap(data.name)}: ${row.name.toLowerCase()}`, row.order, round(row), el('span', { textContent: row.name }), row.sure ? el('small', { textContent: share(row) }) : null);
  const group = (title, kind, rows, make) => rows?.length ? el('section', {}, title && el('h3', { textContent: title }), el('div', { className: `pp-${kind}` }, ...rows.map(make))) : null;
  function slider(s) {
    const name = `${s.title}: `, out = el('output', { textContent: cap(s.steps[s.now].words) }), r = el('input', { type: 'range', min: 0, max: s.steps.length - 1, step: 1, value: s.now }); r.setAttribute('aria-label', `${s.title} of its ${data.name}`); r.setAttribute('aria-valuetext', s.steps[s.now].words); r.dataset.id = `size:${s.part}`;
    r.addEventListener('input', () => { const w = s.steps[r.value].words; out.textContent = cap(w); r.setAttribute('aria-valuetext', w); }); r.addEventListener('change', () => { from = `size:${s.part}`; if (+r.value !== s.now) apply(withSize(edits(), s.part, s.steps[r.value].order), `${name}${s.steps[r.value].words}`); });
    const marks = el('span', { className: 'pp-marks' }, ...s.steps.map((x, i) => el('i', { className: x.by === 1 ? 'born' : '' }))); return el('section', { className: 'pp-size' }, el('h3', {}, s.title, out), el('div', {}, r, marks));
  }
  function stepper(c) {
    const at = c.fits.findIndex(f => f.n === c.now), move = d => { const f = c.fits[at + d], b = el('button', { type: 'button', textContent: d < 0 ? '−' : '+', disabled: !f }); b.dataset.id = `count:${d}`; b.setAttribute('aria-label', f ? `${f.n} instead of ${c.now}` : d < 0 ? 'Fewer do not fit' : 'More do not fit'); if (f) b.addEventListener('click', () => { from = `count:${d}`; choose(f.order, `${cap(data.name)}: ${f.n}`); }); return b; };
    return el('section', { className: 'pp-count' }, el('h3', { textContent: 'How many' }), el('div', {}, move(-1), el('b', { textContent: c.now }), move(1)));
  }
  const nothing = text => el('p', { className: 'pp-none', textContent: text });

  const kinds = (title, list) => { if (data.places) return pieces(list); const told = list.filter(r => r.looks), rest = list.filter(r => !r.looks); return [group(title, 'lines', told, line), group(told.length ? '' : title, 'tiles', rest, tile)]; };
  function shapes() {
    if (data.places && data.shapes.length) return pieces(data.shapes);
    if (part === 'back') return onBack();
    const best = data.shapes.filter(r => 'sure' in r), told = data.shapes.filter(r => !('sure' in r) && r.looks), rest = data.shapes.filter(r => !('sure' in r) && !r.like && !r.looks && (!r.lent || r.now)), open = [...rest.filter(r => r.now), ...rest.filter(r => !r.now)], out = kinds(best.some(r => r.sure) ? "Jev's best matches" : 'From this creature', best);
    if (!data.shapes.length) out.push(nothing(data.there ? `There is no other shape for this ${data.name} yet. Size, colour and material can change.` : `This body cannot carry a ${data.name} yet.`));
    out.push(group(best.length ? 'Other shapes' : '', 'lines', told, line)); const title = told.length || best.length ? 'From an animal' : '';
    if (!all) { out.push(group(title, 'tiles', open.slice(0, FIRST), tile)); if (open.length > FIRST) out.push(more(open)); }
    else for (const g of new Set(open.map(r => r.group))) out.push(group(g, 'tiles', open.filter(r => r.group === g), tile));
    return out;
  }
  // The back: everything that can stand on it at once, then the backs of animals. What is pressed is there; press it again to take it off.
  function onBack() {
    const told = data.shapes.filter(r => r.orders), out = [...new Set(told.map(r => r.kind))].map(k => group(k, 'lines', told.filter(r => r.kind === k), line));
    if (!data.shapes.length) out.push(nothing(`There is no other shape for this ${data.name} yet. Its size and its colour can change.`));
    const animals = data.shapes.filter(r => !r.orders && !r.like), open = [...animals.filter(r => 'sure' in r || r.now), ...animals.filter(r => !('sure' in r || r.now))];
    if (all) for (const g of new Set(open.map(r => r.group))) out.push(group(g, 'tiles', open.filter(r => r.group === g), tile));
    else { out.push(group('From an animal', 'tiles', open.slice(0, FIRST), tile)); if (open.length > FIRST) out.push(more(open)); }
    return out;
  }
  function more(open) { const b = el('button', { type: 'button', className: 'pp-more', textContent: `Show all ${open.length}` }); b.addEventListener('click', () => { all = true; draw(); body.querySelector(`[data-id="${CSS.escape(open[FIRST].id)}"]`)?.focus({ preventScroll: true }); }); return b; }
  function found(q) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), hit = (...t) => words.every(w => t.some(x => x && x.toLowerCase().split(/[\s-]+/).some(y => y.startsWith(w)))), out = [group('Worn', 'tiles', [...(data.hair || []), ...(data.worn || [])].filter(r => hit(r.looks, r.id.replace('_', ' '))), thing), ...kinds('Shape', data.shapes.filter(r => hit(r.name, r.full, data.places && PIECE[r.id], data.places && r.kind, r.looks || r.group, ...(r.words || []), ...(r.for || []))).slice(0, 60)), group('Colour', 'dots', data.colours.filter(r => hit(r.name, r.id)), dot), group('Made of', 'balls', data.materials.filter(r => hit(r.name, r.id)), ball), group('Growing on it', 'balls', data.coverings.filter(r => hit(r.name, r.id)), ball)];
    const steps = data.sizes.flatMap(s => s.steps.map((x, i) => ({ s, x, i }))).filter(({ s, x, i }) => i !== s.now && x.by !== 1 && (hit(x.words, s.title) || words.some(w => (x.by > 1 ? ['long', 'big', 'large', 'tall', 'heavy', 'fat', 'thick'] : ['short', 'small', 'little', 'thin']).some(k => k.startsWith(w) && w.length > 2))));
    if (steps.length) out.push(el('section', {}, el('h3', { textContent: 'Size' }), el('div', { className: 'pp-steps' }, ...steps.map(({ s, x }) => { const b = el('button', { type: 'button', textContent: data.sizes.length > 1 ? `${s.title}: ${x.words}` : cap(x.words) }); b.addEventListener('click', () => apply(withSize(edits(), s.part, x.order), `${s.title}: ${x.words}`)); return b; }))));
    return out.some(Boolean) ? out : [nothing(`Nothing here is called "${q}". You can still say it in your own words.`)];
  }
  // Things worn or held: press one to put it on, press it again to take it off.
  const thing = row => press(row, `${row.order.on === false ? 'No ' : ''}${row.looks}`, row.order, ...(row.pic ? [look(row), el('span', { textContent: cap(row.name) })] : [el('span', { textContent: row.looks })]));
  const dye = row => press(row, `Clothes in ${row.name.toLowerCase()}`, row.order, Object.assign(el('span', { className: 'pp-dot' }), { style: `--dot:${row.hex}` }), el('span', { textContent: row.name }));
  const stuff = row => press(row, row.name, row.order, el('span', { textContent: row.name }));
  const worn = () => [group('Hair', 'tiles', data.hair, thing), group('Clothes', 'words', data.clothes, thing), group('Made of', 'words', data.stuffs, stuff), group('Colour of the clothes', 'dots', data.dyes, dye), group(data.clothes?.length || data.hair?.length ? 'Things' : '', 'tiles', data.worn, thing), ...(data.tints || []).map(t => group(`Colour of the ${t.name}`, 'dots', t.colours, row => press({ ...row, id: `${t.id}:${row.id}` }, `Its ${t.name} in ${row.name.toLowerCase()}`, row.order, Object.assign(el('span', { className: 'pp-dot' }), { style: `--dot:${row.hex}` }), el('span', { textContent: row.name }))))];
  function draw() {
    if (!data) return; const q = find.value.trim(), at = body.scrollTop, has = { shape: 1, size: data.sizes.length || data.count, colour: data.colours.length, material: data.materials.length || data.coverings.length, worn: data.worn?.length || data.clothes?.length || data.hair?.length }; if (!has[tab]) tab = 'shape';
    tabs.hidden = !!q || !data.there && !data.worn?.length && !data.clothes?.length && !data.hair?.length; tabs.replaceChildren(...TABS.filter(([k]) => has[k]).map(([k, label]) => { const b = el('button', { type: 'button', role: 'tab', textContent: label, tabIndex: k === tab ? 0 : -1 }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(k === tab)); b.setAttribute('aria-controls', 'pp-body'); b.addEventListener('click', () => { tab = k; body.scrollTop = 0; draw(); tabs.querySelector('[aria-selected="true"]').focus(); }); return b; }));
    const parts = q ? found(q) : tab === 'worn' && (data.worn?.length || data.clothes?.length || data.hair?.length) ? worn() : !data.there ? [data.shapes.length ? el('p', { className: 'pp-none', textContent: `It has no ${data.name} yet. Pick one and it grows.` }) : null, ...shapes()] : tab === 'shape' ? shapes() : tab === 'size' ? [...data.sizes.map(slider), data.count && stepper(data.count)] : tab === 'colour' ? [group('', 'dots', data.colours, dot)] : [group('Made of', 'balls', data.materials, ball), group('Growing on it', 'balls', data.coverings, ball)];
    body.replaceChildren(...parts.filter(Boolean)); body.scrollTop = at; if (from) { const b = body.querySelector(`[data-id="${CSS.escape(from)}"]`); (b?.disabled ? b.parentElement.querySelector('button:not(:disabled)') : b)?.focus({ preventScroll: true }); b?.scrollIntoView({ block: 'nearest' }); from = null; }
    const act = (k, label, on, run) => { const b = el('button', { type: 'button', disabled: !on, title: label }, icon(k), el('span', { textContent: label })); b.addEventListener('click', run); return b; };
    const ask = el('button', { type: 'button', className: 'pp-ask' }, icon('words'), el('span', {}, el('b', { textContent: 'Or say it ' }), 'in your own words')); ask.addEventListener('click', () => { const p = part; shutIt(); onAsk?.(p); });
    foot.replaceChildren(el('div', { className: 'pp-acts' }, act('undo', 'Undo', before.length > 0, () => apply(before.at(-1), last, { back: true })), act('reset', 'As it was born', data.reset.length > 0, () => apply(withoutPart(edits(), data.reset), `${cap(data.name)} as it was born`)), act('remove', 'Remove', !!data.remove, () => part === 'back' && !data.places ? apply(withBack(edits(), data.remove), 'A bare back') : choose(data.remove[0], `No ${data.name}`))), ask);
  }
  async function load(quiet = false) {
    stop?.abort(); stop = new AbortController(); const { signal } = stop; if (!quiet) { body.scrollTop = 0; data = null; body.replaceChildren(el('div', { className: 'pp-wait' }, ...Array.from({ length: 9 }, () => el('i')))); foot.replaceChildren(); tabs.replaceChildren(); }
    try { const d = await possible(part, creature, signal); if (signal.aborted) return; data = d; if (d.reset) d.reset = [...d.reset]; which.replaceChildren(el('optgroup', { label: 'It has' }, ...d.parts.filter(p => p.there).map(p => new Option(cap(p.name), p.part))), el('optgroup', { label: 'It could have' }, ...d.parts.filter(p => !p.there).map(p => new Option(cap(p.name), p.part)))); which.value = part; draw(); }
    catch (e) { if (e.name !== 'AbortError') body.replaceChildren(nothing(e.message)); }
  }
  const space = () => { const r = box.hidden ? null : box.getBoundingClientRect(), wide = !stacked(); onSpace?.(!r ? { right: 0, bottom: 0 } : wide ? { right: Math.round(innerWidth - r.left), bottom: 0 } : { right: 0, bottom: Math.round(innerHeight - r.top) }); };
  function reasons() {
    const act = (text, take, name) => { const b = el('button', { type: 'button', textContent: text, className: name }); b.addEventListener('click', () => take()); return b; }; reason.hidden = !why?.text && !why?.more;
    reason.replaceChildren(...[why?.text && el('p', { textContent: why.text }), why?.text && why.origin && el('small', { textContent: why.origin }), why?.second && act(`Or: ${why.second.label}`, why.second.take, 'pp-second'), why?.more && act(why.more.label, why.more.take, 'pp-decided')].filter(Boolean));
  }
  function shutIt() { if (box.hidden) return; stop?.abort(); const p = part; box.hidden = true; part = null; before = []; space(); onClose?.(p); }

  which.addEventListener('change', () => { part = which.value; why = null; all = false; tab = 'shape'; find.value = ''; said.textContent = ''; before = []; reasons(); box.setAttribute('aria-label', cap(which.selectedOptions[0].text)); load(); });
  shut.addEventListener('click', shutIt); find.addEventListener('input', () => { body.scrollTop = 0; draw(); });
  find.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); body.querySelector('button')?.focus(); } });
  tabs.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const b = [...tabs.children]; b[(b.indexOf(document.activeElement) + d + b.length) % b.length]?.click(); });
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (find.value) { find.value = ''; draw(); } else shutIt(); return; }
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 0, ArrowUp: 0 }[e.key], grid = e.target.closest?.('.pp-lines, .pp-pieces, .pp-tiles, .pp-dots, .pp-balls'); if (d === undefined || !grid) return;
    const b = [...body.querySelectorAll('.pp-lines button, .pp-pieces button, .pp-tiles button, .pp-dots button, .pp-balls button')], i = b.indexOf(e.target), cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length; e.preventDefault(); b[i + (d || (e.key === 'ArrowDown' ? cols : -cols))]?.focus();
  });
  addEventListener('resize', () => { if (!box.hidden) space(); });
  return {
    get shown() { return !box.hidden; }, get part() { return part; }, close: shutIt, covers: space,
    open({ part: p, creature: c, why: w = null, tab: first = 'shape' }) { const fresh = box.hidden || p !== part || first !== 'shape'; part = p; creature = c; why = w; if (fresh) { tab = first; all = false; find.value = ''; said.textContent = ''; before = []; } box.hidden = false; box.setAttribute('aria-label', cap(p)); which.replaceChildren(new Option(cap(p), p)); reasons(); space(); load(); which.focus({ preventScroll: true }); },
    refresh(c) { creature = c; if (!box.hidden) load(true); }
  };
}
