// The page. Words go in, the old creature leaves at once, all answers arrive, the body is built once and shown once.
import { Ask } from './ui/ask.js';
import { Progress } from './ui/progress.js';
import { Menu, Settings, reason, showCredits, showWhy } from './ui/panels.js';
import { answers, phenotype } from './ui/server.js';
import { fileName, pack, save, unpack } from './ui/recipe.js';

const $ = id => document.getElementById(id), asked = new URLSearchParams(location.search), mock = asked.get('mock'), dev = asked.get('dev') === '1';
// ?mock=1 stands in for everything, ?mock=view keeps the real server and replaces only the 3D part.
const from = mock ? './ui/mock/' : './forge3d/', view = name => { document.body.dataset.view = name; }, painted = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok)));
const state = { busy: false, stage: '', prompt: '', genome: null, decisions: [], phenotype: null, model: null, error: '', note: '', timings: {} };
const undo = []; let job = null, viewer = null, retry = null, tap = [0, 0];

// The heavy modules load after the first paint, once. A failed load is tried again on the next use.
const once = load => { let p; return () => p ??= load().catch(e => { p = null; throw e; }); };
const maker = once(() => import(from + 'maker.js'));
const screen = once(async () => { const { Viewer } = await import(from + 'viewer.js'); return viewer = new Viewer($('creature'), { onPart: showPart }); });

const progress = new Progress({ stop: () => { job?.stop.abort(); job = null; back(); progress.clear(); } });
const ask = new Ask(submit), menu = new Menu(), settings = new Settings({ saved: () => { if (!retry) return; settings.dialog.close(); retry(); } });
if (mock === '1') (await import('./ui/mock/server.js')).install();

function sync() {
  const has = !!state.model, still = has && !state.busy; $('download').hidden = !has; $('download').disabled = !still; for (const id of ['why', 'picture', 'save']) $(id).disabled = !still; $('undo').disabled = state.busy || !undo.length; ask.hush();
  if (dev) report();
}
// The last finished creature, exactly as it was. It is still in memory, so it returns at once.
function back() { state.busy = false; state.stage = ''; if (state.model) { viewer.show(state.model); view('ready'); } else view('empty'); sync(); }

// Every way to get a creature runs through here. `work` returns { genome, decisions, phenotype, prompt, note }.
async function run(work, { at = performance.now(), first = 0, words = '', edit = false } = {}) {
  job?.stop.abort(); const mine = job = { stop: new AbortController() }, { signal } = mine.stop, live = () => job === mine, t = {}, mark = name => { t[name] = Math.round(performance.now() - at); };
  const stage = i => { if (live()) { progress.stage(i); state.stage = $('progress-words').textContent; if (dev) report(); } };
  retry = null; Object.assign(state, { busy: true, error: '', note: '', timings: t }); view('busy'); viewer?.leave(); closePart(); menu.show(false); progress.stage(first, true); state.stage = $('progress-words').textContent; sync(); painted().then(() => mark('left'));
  try {
    const got = await work(signal, () => stage(1)); if (!live()) return; mark('answers');
    if (got.none) { job = null; back(); say(got.none); return; }
    if (!got.phenotype?.plan) { job = null; back(); say('That body cannot be made yet. Try another animal.'); return; }
    if (edit && looks(got.phenotype) === looks(state.phenotype)) { job = null; back(); say(got.note || 'Those words changed nothing here. Try saying it another way.'); return; }
    const m = await maker().then(b => b.make(got.phenotype, { signal, onStage: s => { if (!live()) return; mark(s); stage(s === 'skin' ? 3 : 2); } })).catch(plain('This one could not be built.')); if (!live()) return;
    const v = await screen().catch(plain('The 3D view could not start.')); if (!live()) return; ask.clear(words); ask.creature(true); await v.show(m); if (!live()) return;      // the input settles first, so the picture is drawn once at its final size
    if (state.model) { undo.push(keep()); if (undo.length > 6) undo.shift(); }
    Object.assign(state, { busy: false, stage: '', prompt: got.prompt, genome: got.genome, decisions: got.decisions || [], phenotype: got.phenotype, model: m }); job = null; mark('shown'); view('ready'); progress.clear(); if (got.note) say(got.note);
    sync(); await painted(); mark('total'); if (dev) report();
  } catch (e) {
    if (!live()) return; job = null; back(); state.error = e.message || 'Something went wrong.'; if (dev || mock) console.info(e);
    retry = () => run(work, { first, words, edit }); if (e.key) progress.error(state.error, () => settings.open(), 'Add a key'); else progress.error(state.error, retry);
  }
}
const looks = p => p && JSON.stringify({ ...p, why: 0, label: 0 }), keep = () => { const { prompt, genome, decisions, phenotype, model } = state; return { prompt, genome, decisions, phenotype, model }; };
const plain = text => e => { if (e.name !== 'AbortError') console.error(e); throw e.name === 'AbortError' ? e : new Error(text); };
function say(text) { state.note = text; progress.note(text); }

function submit(text, mode = ask.mode, at = performance.now()) {
  text = String(text || '').trim(); if (text.length < 2) { ask.field.focus(); return Promise.resolve(); }
  if (matchMedia('(pointer: coarse)').matches) ask.field.blur();                          // on a phone the keyboard would cover the creature
  if (mode === 'edit' && state.genome) {
    const { prompt, genome, decisions } = state;
    return run(async (signal, onChoosing) => { const e = await answers('/api/edit', { prompt: prompt || 'creature', instruction: text, genome, history: decisions }, { signal, onChoosing }); return e.type === 'rejected' ? { none: e.note || 'Those words do not say what to change. Try naming a part.' } : { ...e, prompt }; }, { at, words: text, edit: true });
  }
  return run(async (signal, onChoosing) => { const e = await answers('/api/generate', { prompt: text }, { signal, onChoosing }); return e.type === 'rejected' ? { none: e.note || 'That does not sound like a creature. Try an animal, or something that lives.' } : { ...e, prompt: text }; }, { at, words: text });
}

// A tapped part: one sentence, next to the finger.
function closePart() { $('bubble').hidden = true; }
function showPart(part) {
  const text = part && !state.busy && reason(state.phenotype?.why, part), b = $('bubble'); if (!text) { closePart(); return; }
  b.textContent = text; b.hidden = false; const s = $('stage').getBoundingClientRect(), x = tap[0] - s.left, y = tap[1] - s.top; b.style.left = `${Math.max(12, Math.min(s.width - b.offsetWidth - 12, x - b.offsetWidth / 2))}px`; b.style.top = `${y - b.offsetHeight - 16 > 70 ? y - b.offsetHeight - 16 : Math.min(s.height - b.offsetHeight - 12, y + 20)}px`;
}
document.addEventListener('pointerdown', e => { closePart(); tap = [e.clientX, e.clientY]; }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePart(); if (state.busy && !document.querySelector('dialog[open]')) $('stop').click(); } });
$('creature').addEventListener('keydown', e => { if (viewer?.key?.(e)) e.preventDefault(); else if (e.key === '0') viewer?.reset(); });
$('words').addEventListener('input', () => { ask.hush(); if (!state.busy && progress.box.dataset.kind) { state.note = ''; progress.clear(); } });

// Saving things. A failure is told in the same place as every other one.
async function keepFile(button, work) { const words = button.textContent; button.disabled = true; if (button.id === 'download') button.textContent = 'Saving…'; try { await painted(); await work(); } catch (e) { if (dev || mock) console.info(e); progress.error('That could not be saved.', () => { progress.clear(); keepFile(button, work); }); } finally { button.textContent = words; sync(); } }
$('download').addEventListener('click', () => keepFile($('download'), async () => (await import(from + 'glb.js')).download(state.model, state.phenotype, state.prompt)));
$('picture').addEventListener('click', () => keepFile($('picture'), async () => save(fileName(state.prompt) + '.png', await viewer.picture())));
$('save').addEventListener('click', () => keepFile($('save'), async () => save(fileName(state.prompt) + '.recipe.json', pack(state))));
$('open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', e => { const [file] = e.target.files; e.target.value = ''; if (file) run(async signal => { const d = await unpack(file), r = await phenotype({ genome: d.genome, history: d.decisions }, signal).catch(e => { if (e.status === 422) e.message = 'That saved creature is broken or too old to open.'; throw e; }); return { ...d, ...r }; }, { first: 1 }); });
$('undo').addEventListener('click', () => { if (state.busy || !undo.length) return; retry = null; Object.assign(state, undo.pop(), { error: '', note: '' }); progress.clear(); closePart(); back(); ask.creature(true); });
$('why').addEventListener('click', () => showWhy(state.phenotype?.why)); $('credits').addEventListener('click', showCredits); $('settings').addEventListener('click', () => settings.open());

// Developer only (?dev=1): real timings, and the creature drawn without Jev's answers.
function report() {
  const t = state.timings, s = viewer?.stats || {}, f = v => v === undefined ? '–' : typeof v === 'number' ? Math.round(v * 10) / 10 : v, gap = (a, b) => t[a] === undefined || t[b] === undefined ? '–' : t[a] - t[b];
  $('dev').querySelector('pre').textContent = `left    ${f(t.left)} ms\nanswers ${f(t.answers)} ms\nbuild   ${gap('skin', 'answers')} ms\nbake    ${gap('shown', 'skin')} ms\ntotal   ${f(t.total)} ms\nframe   ${f(s.frame ?? s.ms)} ms\nfps     ${f(s.fps)}`;
}
if (dev) {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Without Jev' }); $('dev').append(document.createElement('pre'), b); $('dev').hidden = false; setInterval(report, 1000);
  b.addEventListener('click', () => { if (state.genome) { const { prompt, genome, decisions } = state; run(async signal => ({ prompt, genome, decisions, ...await phenotype({ genome, history: decisions, without_jev: true }, signal) }), { first: 1 }); } });
}

window.CreatureForge = { state, submit, undo, get viewer() { return viewer; } };
sync();
painted().then(() => Promise.all([maker().then(m => m.warm?.()), screen()])).catch(e => { console.error(e); if (!state.busy && !state.error) { state.error = 'The 3D view could not start.'; progress.error(state.error, () => location.reload()); } });
