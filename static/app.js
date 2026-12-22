// The page. New words make a new creature; a change keeps the one on the plate, lights the part and lets it grow into its new shape.
import { Ask } from './ui/ask.js';
import { Bubble } from './ui/bubble.js';
import { Progress } from './ui/progress.js';
import { Menu, Settings, crossing, showCredits, showWhy } from './ui/panels.js';
import { answers, phenotype, second } from './ui/server.js';
import { Shelf, snapshot } from './ui/shelf.js';
import { explained } from './ui/explain.js';
import { fileName, pack, save, unpack } from './ui/recipe.js';
import { about, surprise } from './ui/words.js';

const $ = id => document.getElementById(id), asked = new URLSearchParams(location.search), mock = asked.get('mock'), dev = asked.get('dev') === '1';
// ?mock=1 stands in for everything, ?mock=view keeps the real server and replaces only the 3D part.
const from = mock ? './ui/mock/' : './forge3d/', view = name => { document.body.dataset.view = name; }, painted = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok)));
const KEPT = ['id', 'prompt', 'genome', 'decisions', 'phenotype', 'explain', 'alternatives', 'model', 'ready', 'given'], NONE = { id: null, prompt: '', genome: null, decisions: [], phenotype: null, explain: null, alternatives: [], model: null, ready: false, given: '' };
const state = { busy: false, stage: '', ...NONE, error: '', note: '', timings: {} };
const undo = []; let job = null, viewer = null, retry = null, tap = null, move = 'rest', key = true;

// The heavy modules load after the first paint, once. A failed load is tried again on the next use.
const once = load => { let p; return () => p ??= load().catch(e => { p = null; throw e; }); };
const maker = once(() => import(from + 'maker.js'));
const screen = once(async () => { const { Viewer } = await import(from + 'viewer.js'); viewer = new Viewer($('creature'), { onPart: (part, at) => touch(part, at ? [at.x, at.y] : tap) }); viewer.onPlay = now => { move = now; sync(); }; return viewer; });

const progress = new Progress({ stop: () => { job?.stop.abort(); job = null; back(); progress.clear(); } });
const ask = new Ask(submit), menu = new Menu({ place }), shelf = new Shelf(open);
const bubble = new Bubble({ change: (words, part) => { bubble.close(); submit(words, 'edit', performance.now(), part); }, swap, closed: () => { if (!state.busy) viewer?.glow?.(null); } });
const settings = new Settings({ known: has => { key = has; ask.key(has); }, saved: () => { settings.dialog.close(); retry?.(); } });
if (mock === '1') (await import('./ui/mock/server.js')).install();

const habitat = () => state.phenotype?.habitat || null, manner = () => [state.phenotype?.manner?.words || ''].flat().join(' and ');
const title = () => state.phenotype?.name || state.given || short(state.prompt), short = t => { t = String(t || '').trim().replace(/^(an?|the)\s+/i, ''); return t ? (t = t[0].toUpperCase() + t.slice(1)).length > 34 ? t.slice(0, 33).replace(/\s\S*$/, '') + '…' : t : 'Unnamed'; };
function sync() {
  const has = !!state.model, still = has && !state.busy; for (const id of ['card', 'download']) { $(id).hidden = !has; $(id).disabled = !still; } for (const id of ['picture', 'save']) $(id).disabled = !still; $('undo').hidden = !undo.length; $('undo').disabled = state.busy;
  $('moves').hidden = !has || !viewer?.play; for (const b of $('moves').children) { b.setAttribute('aria-pressed', String(b.dataset.move === move)); b.disabled = !still; } menu.places(habitat(), still && !!viewer?.place);
  const old = has && document.body.dataset.view !== 'busy'; $('why').hidden = !old; $('why').disabled = !still; $('name').textContent = old ? title() : state.busy ? 'Something is coming' : 'Creature Forge'; $('manner').textContent = old ? manner() || (title() === short(state.prompt) ? '' : short(state.prompt)) : state.busy ? 'Jev is deciding what your words mean.' : 'A field book of animals that should not exist.'; shelf.mark(old ? state.id : null);
  if (dev) report();
}
// The last finished creature, exactly as it was. It is still in memory, so it returns at once.
function back() { const gone = document.body.dataset.view === 'busy'; state.busy = false; state.stage = ''; viewer?.glow?.(null); if (state.model) { if (gone) { viewer.show(state.model); viewer.play?.(move); if (habitat()) viewer.place?.(habitat()); } view('ready'); } else view('empty'); sync(); }

// Every way to get a creature runs through here. `work` returns { genome, decisions, phenotype, prompt, note }.
// Without `parts` it is another creature and the plate empties; with them this one changes, there, where it stands.
async function run(work, { at = performance.now(), first = 0, words = '', parts = null, id = null, mode = 'edit' } = {}) {
  job?.stop.abort(); const mine = job = { stop: new AbortController() }, { signal } = mine.stop, live = () => job === mine, t = {}, mark = name => { t[name] = Math.round(performance.now() - at); }, same = !!parts && !!state.model;
  const stage = i => { if (live()) { progress.stage(i); state.stage = $('progress-words').textContent; if (dev) report(); } }; if (document.body.dataset.view === 'busy' && same && viewer) viewer.show(state.model);
  retry = null; Object.assign(state, { busy: true, error: '', note: '', timings: t }); view(same ? 'changing' : 'busy'); bubble.close(); menu.show(false); if (same) viewer?.glow?.(parts); else viewer?.leave(); progress.stage(first, true); state.stage = $('progress-words').textContent; sync(); painted().then(() => mark('left'));
  try {
    const got = await work(signal, { onChoosing: () => stage(1), onLanded: d => { if (live()) progress.land(d); } }); if (!live()) return; mark('answers');
    if (got.none) { job = null; back(); say(got.none); return; }
    if (!got.phenotype?.plan) { job = null; back(); say('That body cannot be made yet. Try another animal.'); return; }
    const told = { explain: got.explain || got.phenotype.explain || null, alternatives: got.alternatives || [], decisions: got.decisions || [] }, fresh = { ...told, phenotype: got.phenotype }, moved = same && got.phenotype.habitat !== state.phenotype.habitat;
    if (same && looks(got.phenotype) === looks(state.phenotype) && !got.even) { job = null; back(); say(got.note || 'Those words changed nothing here. Try saying it another way.'); return; }
    if (!same && !progress.heard) for (const e of explained(fresh).filter(e => e.from === 'jev').slice(0, 7)) progress.land(e);      // real decisions, told while the body grows
    if (same && got.changes?.length) { parts = [...new Set(got.changes.map(c => c.part).filter(Boolean))].flatMap(p => p === 'coat' || p === 'all' ? about('') : [p]); viewer?.glow?.(parts); }
    let m = state.model; const redraw = !same || body(got.phenotype) !== body(state.phenotype);
    if (redraw) m = await maker().then(b => b.make(got.phenotype, { signal, onStage: s => { if (!live()) return; mark(s); stage(s === 'skin' ? 3 : 2); } })).catch(plain('This one could not be built.')); if (!live()) return;
    const v = await screen().catch(plain('The 3D view could not start.')); if (!live()) return; ask.clear(words); ask.creature(true, ask.field.value.trim() ? ask.mode : mode); if (!same) { undo.length = 0; }      // the input settles first, so the picture is drawn once at its final size; words you are typing keep their meaning
    if (redraw) await grow(v, m, same, parts); if (!live()) return; if (same) undo.push(keep()); if (undo.length > 6) undo.shift(); v.glow?.(null); if (got.phenotype.habitat && (moved || !same)) v.place?.(got.phenotype.habitat);
    Object.assign(state, NONE, { busy: false, stage: '', prompt: got.prompt, genome: got.genome, phenotype: got.phenotype, model: m, ...told, ready: !!got.ready && !same, given: got.given || (same ? state.given : ''), id: id || (same && !state.ready ? state.id : fresh_id()) }); job = null; mark('shown'); view('ready'); progress.clear(); if (got.note) say(got.note); if (!same) v.play?.(move);
    sync(); await painted(); mark('total'); if (dev) report(); if (!state.ready) { store(); remember(1500); }
  } catch (e) {
    if (!live()) return; job = null; back(); state.error = e.message || 'Something went wrong.'; if (dev || mock) console.info(e);
    retry = () => run(work, { first, words, parts, id, mode }); if (e.key) { ask.key(key = false); progress.error(state.error, () => settings.open(), 'Add a key'); } else progress.error(state.error, retry);
  }
}
// If the change cannot be animated, the finished creature still comes: a picture is never lost to an effect.
async function grow(v, m, same, parts) { if (same && v.update) try { await v.update(m, { parts }); return; } catch (e) { console.warn(e); } await v.show(m); }
const fresh_id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// What can be seen, and what the builder needs: a new place or another name does not grow a new body.
const TOLD = { why: 0, label: 0, explain: 0, name: 0, ratings: 0 }, PLACE = { habitat: 0, scene: 0, manner: 0 }, looks = p => p && JSON.stringify({ ...p, ...TOLD }), body = p => p && JSON.stringify({ ...p, ...TOLD, ...PLACE }), keep = () => Object.fromEntries(KEPT.map(k => [k, state[k]]));
const plain = text => e => { if (e.name !== 'AbortError') console.error(e); throw e.name === 'AbortError' ? e : new Error(text); };
function say(text) { state.note = text; progress.note(text); }

function submit(text, mode = ask.mode, at = performance.now(), part = null) {
  text = String(text || '').trim(); if (text.length < 2) { ask.field.focus(); return Promise.resolve(); }
  if (matchMedia('(pointer: coarse)').matches) ask.field.blur();                          // on a phone the keyboard would cover the creature
  if (mode === 'edit' && state.genome) {
    const { prompt, genome, decisions } = state;
    return run(async (signal, tell) => { const e = await answers('/api/edit', { prompt: prompt || 'creature', instruction: text, genome, history: decisions, ...(part ? { part } : {}) }, { signal, ...tell }); return e.type === 'rejected' ? { none: e.note || 'Those words do not say what to change. Try naming a part.' } : { ...e, prompt }; }, { at, words: text, parts: part ? [part] : about(text) });
  }
  return run(async (signal, tell) => { const e = await answers('/api/generate', { prompt: text }, { signal, ...tell }); return e.type === 'rejected' ? { none: e.note || 'That does not sound like a creature. Try an animal, or something that lives.' } : { ...e, prompt: text }; }, { at, words: text });
}
// Jev's second choice, taken without asking again.
function swap(e, part) { bubble.close(); const { prompt, genome, decisions } = state; run(async signal => ({ prompt, changes: [{ part }], ...await second({ genome, history: decisions, gene: e.gene, value: e.runner.value }, signal) }), { first: 1, parts: [part] }); }
// A creature from the shelf, yours or ready-made. No question to Jev, so it works without a key.
function open(c) {
  return run(async signal => { const d = c.file ? await (await fetch(`/static/gallery/${c.file}`, { signal })).json() : c, r = await phenotype({ genome: d.genome, history: d.decisions || [] }, signal).catch(e => { if (d.phenotype && e.name !== 'AbortError') return { genome: d.genome, phenotype: d.phenotype }; throw e; }); return { ...d, ...r, prompt: d.prompt, given: d.name || c.name, ready: !!c.ready }; }, { first: 1, id: c.id, mode: c.ready ? 'new' : 'edit' });
}
// Kept at once, and once more when the picture has settled.
let later = 0;
function store() { if (state.busy || state.ready || !state.model) return; const { id, prompt, genome, decisions } = state; shelf.put({ id, prompt, name: title(), genome, decisions, picture: snapshot($('creature')) }); }
function remember(wait) { clearTimeout(later); later = setTimeout(store, wait); }

// Another place at once; the body stays as it is.
async function place(where) {
  if (!state.model || state.busy) return; viewer.place?.(where); state.phenotype = { ...state.phenotype, habitat: where }; sync(); const { genome, decisions, id } = state;
  try { const r = await phenotype({ genome, history: decisions, habitat: where }); if (state.id !== id || state.busy || state.genome !== genome) return; Object.assign(state, { genome: r.genome || genome, decisions: r.decisions || decisions }); remember(300); } catch (e) { if (dev || mock) console.info(e); }
}
$('moves').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; move = b.dataset.move; viewer.play?.(move); sync(); });

function touch(part, at) {
  if (!part || state.busy || !state.model) { bubble.close(); return; }
  const s = $('stage').getBoundingClientRect(); viewer.glow?.([part]); bubble.open(part, state, at && [at[0] - s.left, at[1] - s.top], key);
}
function goBack() { if (state.busy || !undo.length) return; retry = null; const last = undo.pop(), was = { model: state.model, place: habitat() }; Object.assign(state, last, { error: '', note: '' }); progress.clear(); bubble.close(); if (was.model !== state.model) grow(viewer, state.model, true, null); if (was.place !== habitat()) viewer.place?.(habitat()); view('ready'); sync(); if (!state.ready) remember(1500); }
document.addEventListener('pointerdown', e => { tap = [e.clientX, e.clientY]; }, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { bubble.close(); if (state.busy && !document.querySelector('dialog[open]')) $('stop').click(); }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !(e.target.matches?.('input, textarea') && e.target.value) && !document.querySelector('dialog[open]')) { e.preventDefault(); goBack(); }
});
$('creature').addEventListener('keydown', e => { if (viewer?.key?.(e)) e.preventDefault(); else if (e.key === '0') viewer?.reset(); });
$('words').addEventListener('input', () => { if (!state.busy && progress.box.dataset.kind) { state.note = ''; progress.clear(); } });
$('undo').addEventListener('click', goBack); $('why').addEventListener('click', () => showWhy(state, { swap, touch: p => touch(p, null) })); $('credits').addEventListener('click', showCredits); $('settings').addEventListener('click', () => settings.open());
$('surprise').addEventListener('click', e => { const words = surprise(); ask.choose('new'); ask.field.value = words; submit(words, 'new', e.timeStamp); }); crossing(words => { ask.choose('new'); ask.field.value = words; submit(words, 'new'); });

// Saving things. A failure is told in the same place as every other one.
async function keepFile(button, work) { const words = button.textContent; button.disabled = true; if (button.id === 'download') button.textContent = 'Saving…'; try { await painted(); await work(); } catch (e) { if (dev || mock) console.info(e); progress.error('That could not be saved.', () => { progress.clear(); keepFile(button, work); }); } finally { button.textContent = words; sync(); } }
$('download').addEventListener('click', () => keepFile($('download'), async () => (await import(from + 'glb.js')).download(state.model, state.phenotype, title())));
$('picture').addEventListener('click', () => keepFile($('picture'), async () => save(fileName(title()) + '.png', await viewer.picture())));
$('save').addEventListener('click', () => keepFile($('save'), async () => save(fileName(title()) + '.recipe.json', pack(state))));
let made = null;
$('card').addEventListener('click', () => keepFile($('card'), async () => {
  const { card } = await import('./ui/card.js'), blob = await card({ picture: await viewer.picture({ width: 1200, height: 900 }), name: title(), prompt: state.prompt, manner: manner(), ratings: state.phenotype.ratings }), img = $('card-picture'); if (img.src) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(blob); img.alt = `Card of ${title()}: ${state.prompt}`;
  made = new File([blob], fileName(title()) + '-card.png', { type: 'image/png' }); $('card-share').hidden = !navigator.canShare?.({ files: [made] }); $('card-dialog').showModal(); $('card-save').focus();
}));
$('card-save').addEventListener('click', () => save(made.name, made)); $('card-share').addEventListener('click', () => navigator.share({ files: [made], title: title() }).catch(() => {}));
$('open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', e => { const [file] = e.target.files; e.target.value = ''; if (file) run(async signal => { const d = await unpack(file), r = await phenotype({ genome: d.genome, history: d.decisions }, signal).catch(e => { if (e.status === 422) e.message = 'That saved creature is broken or too old to open.'; throw e; }); return { ...d, ...r }; }, { first: 1 }); });

// Developer only (?dev=1): real timings, and the creature drawn without Jev's answers.
function report() {
  const t = state.timings, s = viewer?.stats || {}, f = v => v === undefined ? '–' : typeof v === 'number' ? Math.round(v * 10) / 10 : v, gap = (a, b) => t[a] === undefined || t[b] === undefined ? '–' : t[a] - t[b];
  $('dev').querySelector('pre').textContent = `left    ${f(t.left)} ms\nanswers ${f(t.answers)} ms\nbuild   ${gap('skin', 'answers')} ms\nbake    ${gap('shown', 'skin')} ms\ntotal   ${f(t.total)} ms\nframe   ${f(s.frame ?? s.ms)} ms\nfps     ${f(s.fps)}`;
}
if (dev) {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Without Jev' }); $('dev').append(document.createElement('pre'), b); $('dev').hidden = false; setInterval(report, 1000);
  b.addEventListener('click', () => { if (state.genome) { const { prompt, genome, decisions } = state; run(async signal => ({ prompt, genome, decisions, ...await phenotype({ genome, history: decisions, without_jev: true }, signal) }), { first: 1 }); } });
}

window.CreatureForge = { state, submit, undo, shelf, get viewer() { return viewer; } };
sync(); settings.check();
painted().then(() => Promise.all([maker().then(m => m.warm?.()), screen()])).then(() => { sync(); }).catch(e => { console.error(e); if (!state.busy && !state.error) { state.error = 'The 3D view could not start.'; progress.error(state.error, () => location.reload()); } });
// Never an empty page: your last creature, or the first ready-made one, comes to say hello. Your own words go first.
shelf.gallery().then(ready => { const c = shelf.mine[0] || ready[0]; if (c && !state.busy && !state.model && !state.error && asked.get('open') !== '0') open(c); });
