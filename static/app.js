// The page. New words make a new creature; a change keeps the one on the plate, lights the part and lets it grow into its new shape.
import { Ask, longest } from './ui/ask.js';
import { Bubble } from './ui/bubble.js';
import { Progress } from './ui/progress.js';
import { Menu, Settings, crossing, showCredits, showWhy } from './ui/panels.js';
import { answers, phenotype, second } from './ui/server.js';
import { Shelf, snapshot } from './ui/shelf.js';
import { explained } from './ui/explain.js';
import { Gate } from './ui/gate.js';
import { fileName, pack, save, unpack } from './ui/recipe.js';
import { about, surprise } from './ui/words.js';
import { Choices } from './ui/choices.js';
import { Room, echo, fit } from './ui/room.js';
import { prefs } from './ui/prefs.js';
import { sound } from './sound/index.js';

const $ = id => document.getElementById(id), asked = new URLSearchParams(location.search), mock = asked.get('mock'), dev = asked.get('dev') === '1';
// ?mock=1 stands in for everything, ?mock=view keeps the real server and replaces only the 3D part.
const from = mock ? './ui/mock/' : './forge3d/', view = name => { document.body.dataset.view = name; }, painted = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok)));
const KEPT = ['id', 'prompt', 'genome', 'decisions', 'phenotype', 'explain', 'landed', 'alternatives', 'model', 'ready', 'given'], NONE = { id: null, prompt: '', genome: null, decisions: [], phenotype: null, explain: null, landed: [], alternatives: [], model: null, ready: false, given: '' };
const state = { busy: false, stage: '', ...NONE, error: '', note: '', timings: {} };
const undo = []; let job = null, viewer = null, retry = null, tap = null, move = 'rest', key = true, greeted = false, greeting = false, coming = '';

// The heavy modules load after the first paint, once. A failed load is tried again on the next use.
const once = load => { let p; return () => p ??= load().catch(e => { p = null; throw e; }); };
const maker = once(() => import(from + 'maker.js'));
const screen = once(async () => { const { Viewer } = await import(from + 'viewer.js'); viewer = new Viewer($('creature'), { onPart: (part, at) => touch(part, at ? [at.x, at.y] : tap) }); viewer.onPlay = now => { if (greeting) return; move = now; sync(); }; room.viewer = viewer; sound.connect(viewer); viewer.on?.('quality', q => { if (q.loading !== undefined) choices.loading(q.loading, q.words); else if (q.level) fell(q); }); viewer.background?.(prefs.get().background); room.measure(); level(); return viewer; });

// Stop returns to the creature you had. Before there is one, the ready-made creature comes instead, and that one cannot be stopped: the page is never empty.
const room = new Room(), gate = new Gate(), progress = new Progress({ landed: () => { if (document.body.dataset.view === 'busy') { room.hit(); sound.play('landed'); } }, stop: () => { if (!job || job.welcome) return; job.stop.abort(); job = null; gate.open(); back(); progress.clear(); if (!state.model) welcome(); } });
const ask = new Ask(submit), menu = new Menu({ place, shown: open => sound.play('menu', { open }) }), shelf = new Shelf(c => open(c));
const bubble = new Bubble({ addKey: () => { bubble.close(); settings.open(); }, change: (words, part) => { bubble.close(); submit(words, 'edit', performance.now(), part); }, swap, closed: () => { if (!state.busy) viewer?.glow?.(null); } });
// What you chose for the picture, the background, the sound and the dance. None of it touches the creature.
const choices = new Choices({ changed: (now, was) => { sound.set({ on: now.sound, volume: now.volume }); if (now.background !== was.background) { viewer?.background?.(now.background); sound.place(now.background === 'off' ? null : habitat()); room.measure(); echo(state.model ? title() : ''); } if (now.quality !== was.quality) level(); if (now.dance !== was.dance && move === 'dance') act('dance'); } });
sound.set({ on: prefs.get().sound, volume: prefs.get().volume }); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => sound.start(), { capture: true, passive: true });
// Auto measures this browser once a creature is here, and steps down if the pictures come too slowly. A level chosen by hand is never changed, only a lighter one suggested.
let auto = null, watch = null; const LEVEL = { light: 'Light', medium: 'Medium', high: 'High' };
async function measure() {
  if (auto || mock) return; const { measure, Watch } = await import('./forge3d/auto.js'); auto = await measure(); choices.why = auto.why;
  watch = new Watch({ level: auto.level, change: to => { auto = { ...auto, level: to }; choices.why = 'The last level was too slow here.'; level(); }, suggest: to => { state.note = `${LEVEL[choices.level]} is slow on this computer.`; progress.error(state.note, () => { progress.clear(); prefs.set({ quality: to }); }, `Use ${LEVEL[to]}`); } }); level();
  let last = 0; setInterval(() => { const v = viewer, now = performance.now(), fps = v?.stats?.fps, moving = v && !document.hidden && !state.busy && v.playing !== 'rest'; if (moving && fps > 0 && last) { const ms = 1000 / fps; for (let t = now - last; t > 0; t -= ms) watch.frame(ms); } last = moving ? now : 0; }, 500);
}
// The promise may come before the finer creature does, so its rebuilding is waited for too.
async function level() { const { quality } = prefs.get(), name = quality !== 'auto' ? quality : auto?.level || 'light', mine = leveling = {}; if (name === 'high' && viewer && !mock && !card3d()) { leveling = null; fell({ level: 'medium', text: 'This browser has no 3D graphics, so High is not possible here. Medium is on instead.' }); return; } if (watch) { watch.chosen = quality !== 'auto'; watch.reset(name); } if (!viewer?.quality) { choices.running(name); return; } const slow = setTimeout(() => { if (leveling === mine) choices.waiting(name); }, 250); try { await viewer.quality(name); for (let n = 0; n < 600 && leveling === mine && viewer.refining; n++) await new Promise(ok => setTimeout(ok, 200)); } catch (e) { console.warn(e); } clearTimeout(slow); if (leveling === mine) choices.running(leveling.fell || name); }
let leveling = null, has3d;
// Asked once, before anything for High is loaded.
function card3d() { return has3d ??= !!document.createElement('canvas').getContext('webgl2'); }
// High could not run here. The creature stands in Medium, the page says so once, and the choice shows what is really on.
function fell({ level: to, text }) { if (leveling) leveling.fell = to; choices.running(to); if (prefs.get().quality === 'auto') { auto = { ...auto, level: to }; choices.why = text || ''; choices.draw(); return; } prefs.set({ quality: to }); say(text || 'High did not start on this computer. Medium is on instead.'); }
const act = m => { greeting = false; move = m; viewer.play?.(m, { style: choices.style }); };
const settings = new Settings({ known: has => { key = has; ask.key(has); }, saved: () => { settings.dialog.close(); retry?.(); } });
if (mock === '1') (await import('./ui/mock/server.js')).install();

const habitat = () => state.phenotype?.habitat || null, manner = () => [state.phenotype?.manner?.words || ''].flat().join(' and ');
const title = () => state.phenotype?.name || state.given || short(state.prompt), short = t => { t = String(t || '').trim().replace(/^(an?|the)\s+/i, ''); return t ? (t = t[0].toUpperCase() + t.slice(1)).length > 34 ? t.slice(0, 33).replace(/\s\S*$/, '') + '…' : t : 'Unnamed'; };
function sync() {
  const has = !!state.model, still = has && !state.busy; for (const id of ['card', 'download']) { $(id).hidden = !has; $(id).disabled = !still; } for (const id of ['picture', 'save']) $(id).disabled = !still; $('undo').hidden = !undo.length; $('undo').disabled = state.busy;
  $('moves').hidden = !has || !viewer?.play; for (const b of $('moves').children) { b.setAttribute('aria-pressed', String(b.dataset.move === move)); b.disabled = !still; } menu.places(habitat(), still && !!viewer?.place);
  const old = has && document.body.dataset.view !== 'busy'; $('why').hidden = !old; $('why').disabled = !still; const called = $('name').textContent; $('name').textContent = old ? title() : state.busy ? coming || 'Something is coming' : 'Creature Forge'; if (called !== $('name').textContent) fit($('name'), 0, innerWidth < 900 ? 84 : 150); $('dances').hidden = !(old && move === 'dance' && greeted); $('manner').textContent = old ? manner() || (title() === short(state.prompt) ? '' : short(state.prompt)) : !state.busy ? 'Describe a creature and it will stand here.' : coming ? 'On its way.' : 'Jev is deciding what your words mean.'; shelf.mark(old ? state.id : null); document.title = old ? `${title()} · Creature Forge` : 'Creature Forge'; $('creature').setAttribute('aria-label', `${old ? `${title()}: ${state.prompt}` : 'Your creature'}. Drag to turn it, scroll or pinch to zoom, tap a part to change it.`);
  if (dev) report();
}
// The last finished creature, exactly as it was. It is still in memory, so it returns at once.
function back() { const gone = document.body.dataset.view === 'busy'; state.busy = false; state.stage = ''; viewer?.glow?.(null); if (state.model) { if (gone) { viewer.show(state.model); act(move); if (habitat()) viewer.place?.(habitat()); } view('ready'); } else view('empty'); sync(); }

// Every way to get a creature runs through here. `work` returns { genome, decisions, phenotype, prompt, note }.
// Without `parts` it is another creature and the plate empties; with them this one changes, there, where it stands.
async function run(work, { at = performance.now(), first = 0, words = '', parts = null, id = null, mode = 'edit', who = '', said = words, welcome = false } = {}) {
  job?.stop.abort(); const mine = job = { stop: new AbortController(), welcome }, { signal } = mine.stop, live = () => job === mine, t = {}, mark = name => { t[name] = Math.round(performance.now() - at); }, same = !!parts && !!state.model;
  const stage = i => { if (live()) { progress.stage(i); state.stage = $('progress-words').textContent; if (dev) report(); } }; if (document.body.dataset.view === 'busy' && same && viewer) viewer.show(state.model);
  retry = null; Object.assign(state, { busy: true, error: '', note: '', timings: t }); view(same ? 'changing' : 'busy'); bubble.close(); menu.show(false); coming = who; shelf.show(false); $('stage').classList.toggle('greets', welcome); if (!same) { greeting = false; room.begin(said || who); sound.play('forming', { seconds: who ? 3 : 7 }); } if (same) viewer?.glow?.(parts); else viewer?.leave(); progress.stage(first, true, !!who, !welcome); state.stage = $('progress-words').textContent; sync(); painted().then(() => mark('left'));
  try {
    const heard = [], got = await work(signal, { onChoosing: () => stage(1), onLanded: d => { if (!live()) return; heard.push({ text: d.text, sure: d.sure }); progress.land(d); } }); if (!live()) return; mark('answers');
    if (got.none) { job = null; back(); tell(() => say(got.none)); return; }
    if (!got.phenotype?.plan) { job = null; back(); tell(() => say('That body cannot be made yet. Try another animal.')); return; }
    const told = { explain: got.explain || got.phenotype.explain || null, alternatives: got.alternatives || [], decisions: got.decisions || [], landed: got.landed || (heard.length ? heard : same ? state.landed : []) }, fresh = { ...told, phenotype: got.phenotype }, moved = same && got.phenotype.habitat !== state.phenotype.habitat;
    if (same && looks(got.phenotype) === looks(state.phenotype) && !got.even) { job = null; back(); say(got.note || 'Those words changed nothing here. Try saying it another way.'); return; }
    if (!same && !progress.heard) for (const e of told.landed.length ? told.landed : explained(fresh).filter(e => e.from === 'jev').slice(0, 7)) progress.land(e);      // real decisions, told while the body grows
    if (same && got.changes?.length) { parts = [...new Set(got.changes.map(c => c.part).filter(Boolean))].flatMap(p => p === 'coat' || p === 'all' ? about('') : [p]); viewer?.glow?.(parts); }
    if (!same) room.tint(got.phenotype); let m = state.model; const redraw = !same || body(got.phenotype) !== body(state.phenotype);
    if (redraw) m = await maker().then(b => b.make(got.phenotype, { signal, onStage: s => { if (!live()) return; mark(s); stage(s === 'skin' ? 3 : 2); } })).catch(plain('This one could not be built.')); if (!live()) return;
    const v = await screen().catch(plain('The 3D view could not start.')); if (!live()) return; ask.creature(true, mode); if (!same) { undo.length = 0; }      // the input settles first, so the picture is drawn once at its final size
    if (redraw) await grow(v, m, same, parts); if (!live()) return; choices.creature(got.phenotype); sound.creature(got.phenotype); if (redraw) room.paint(m, got.phenotype); if (same) sound.play('edit', { kind: kind(got.changes, words) }); else { room.reveal(); sound.play('reveal'); } sound.place(prefs.get().background === 'off' ? null : got.phenotype.habitat); if (!live()) return; if (same) undo.push(keep()); if (undo.length > 6) undo.shift(); v.glow?.(null); if (got.phenotype.habitat && (moved || !same)) v.place?.(got.phenotype.habitat);
    Object.assign(state, NONE, { busy: false, stage: '', prompt: got.prompt, genome: got.genome, phenotype: got.phenotype, model: m, ...told, ready: !!got.ready && !same, given: got.given || (same ? state.given : ''), id: id || (same && !state.ready ? state.id : fresh_id()) }); job = null; mark('shown'); view('ready'); progress.clear(); if (got.note) say(got.note); if (!same) act(move);
    sync(); room.measure(); echo(title()); if (!auto) setTimeout(() => measure().catch(e => console.warn(e)), 1500); ask.dare(state.phenotype); await painted(); mark('total'); if (dev) report(); if (!state.ready) { store(); remember(1500); }
  } catch (e) {
    if (!live()) return; job = null; back(); if (dev || mock) console.info(e);
    const again = () => run(work, { first, words, parts, id, mode, who, said, welcome }); if (e.key) ask.key(key = false);
    sound.play('error'); tell(() => { retry = again; state.error = e.message || 'Something went wrong.'; if (e.key) progress.error(state.error, () => settings.open(), 'Add a key'); else progress.error(state.error, again); }, welcome);
  }
}
// If the change cannot be animated, the finished creature still comes: a picture is never lost to an effect.
async function grow(v, m, same, parts) { if (same && v.update) try { await v.update(m, { parts }); return; } catch (e) { console.warn(e); } await v.show(m); }
// What kind of change it was, for its sound: from what was really done, else from the words.
const kind = (changes, words) => { const d = changes?.map(c => c.order?.do).find(Boolean) || '', t = `${d} ${words}`.toLowerCase(); return /\b(remove|without|no more|take off)/.test(t) ? 'remove' : /\b(add|give|grow|attach|swap|replace)/.test(t) ? 'add' : /\b(material|cover|made? (it |the \w+ )?(of|out)|turn .* to|glass|gold|stone|metal|ice|crystal|moss|frost)/.test(t) ? 'material' : /\b(size|scale|bigger|smaller|longer|shorter|larger|thinner|older)/.test(t) ? 'shape' : 'colour'; };
const fresh_id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// What can be seen, and what the builder needs: a new place or another name does not grow a new body.
const TOLD = { why: 0, label: 0, explain: 0, name: 0, ratings: 0 }, PLACE = { habitat: 0, scene: 0 }, looks = p => p && JSON.stringify({ ...p, ...TOLD }), body = p => p && JSON.stringify({ ...p, ...TOLD, ...PLACE }), keep = () => Object.fromEntries(KEPT.map(k => [k, state[k]]));
const plain = text => e => { if (e.name !== 'AbortError') console.error(e); throw e.name === 'AbortError' ? e : new Error(text); };
// Said at once. If your words came before any creature did, the ready-made one still comes, and it is said again beside it.
function tell(it, last = false) { it(); if (!state.model && !last) welcome()?.then(() => { if (!state.busy) it(); }); }
function say(text) { state.note = text; progress.note(text); }

function submit(text, mode = ask.mode, at = performance.now(), part = null) {
  text = String(text || '').trim(); if (text.length < 2) { ask.field.focus(); return Promise.resolve(); } if (!state.genome) mode = 'new'; const most = longest(mode), what = JSON.stringify([mode, text, part]); if (text.length > most) { say(`That is too long. Please keep it under ${most} letters.`); return Promise.resolve(); }
  if (!gate.enter(what)) return Promise.resolve(); ask.sent(text, mode); sound.play('submit'); const over = () => gate.leave(what);
  if (matchMedia('(pointer: coarse)').matches) ask.field.blur();                          // on a phone the keyboard would cover the creature
  if (mode === 'edit' && state.genome) {
    const { prompt, genome, decisions } = state;
    return run(async (signal, tell) => { const e = await answers('/api/edit', { prompt: prompt || 'creature', instruction: text, genome, history: decisions, ...(part ? { part } : {}) }, { signal, ...tell }); return e.type === 'rejected' ? { none: e.note || 'Those words do not say what to change. Try naming a part.' } : { ...e, prompt }; }, { at, words: text, parts: part ? [part] : about(text) }).finally(over);
  }
  return run(async (signal, tell) => { const e = await answers('/api/generate', { prompt: text }, { signal, ...tell }); return e.type === 'rejected' ? { none: e.note || 'That does not sound like a creature. Try an animal, or something that lives.' } : { ...e, prompt: text }; }, { at, words: text }).finally(over);
}
// Jev's second choice, taken without asking again.
function swap(e, part) { bubble.close(); const { prompt, genome, decisions } = state; run(async signal => ({ prompt, changes: [{ part }], ...await second({ genome, history: decisions, gene: e.gene, value: e.runner.value }, signal) }), { first: 1, parts: [part] }); }
// A creature from the shelf, yours or ready-made. No question to Jev, so it works without a key.
function open(c, welcome = false) {
  return run(async signal => { const d = c.file ? await (await fetch(`/static/gallery/${c.file}`, { signal })).json() : c, r = await phenotype({ genome: d.genome, history: d.decisions || [] }, signal).catch(e => { if (d.phenotype && e.name !== 'AbortError') return { genome: d.genome, phenotype: d.phenotype }; throw e; }); return { ...d, ...r, prompt: d.prompt, given: d.name || c.name, ready: !!c.ready }; }, { first: 1, id: c.id, mode: c.ready ? 'new' : 'edit', who: c.name || short(c.prompt), said: c.prompt, welcome });
}
// Kept at once, and once more when the picture has settled.
let later = 0;
function store() { if (state.busy || state.ready || !state.model) return; const { id, prompt, genome, decisions, landed } = state; shelf.put({ id, prompt, name: title(), genome, decisions, landed, picture: snapshot($('creature')) }); }
function remember(wait) { clearTimeout(later); later = setTimeout(store, wait); }

// Another place at once; the body stays as it is.
async function place(where) {
  if (!state.model || state.busy) return; viewer.place?.(where); sound.place(where); if (prefs.get().background !== 'full') prefs.set({ background: 'full' }); state.phenotype = { ...state.phenotype, habitat: where }; sync(); const { genome, decisions, id } = state;
  try { const r = await phenotype({ genome, history: decisions, habitat: where }); if (state.id !== id || state.busy || state.genome !== genome) return; Object.assign(state, { genome: r.genome || genome, decisions: r.decisions || decisions }); remember(300); } catch (e) { if (dev || mock) console.info(e); }
}
$('moves').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; greeted = true; act(b.dataset.move); sync(); });

// Said once, until you have tapped something.
const TAPPED = 'creature-forge-tapped', tapped = () => { try { return !!localStorage.getItem(TAPPED); } catch { return true; } };
function touch(part, at) {
  if (!part || state.busy || !state.model) { bubble.close(); return; }
  if (!tapped()) { try { localStorage.setItem(TAPPED, '1'); } catch { /* said again next time */ } } if (progress.box.dataset.kind === 'note') { state.note = ''; progress.clear(); } sound.play('tap'); shelf.show(false); viewer.glow?.([part]); bubble.open(part, state, at, key);
}
function goBack() { if (state.busy || !undo.length) return; retry = null; const last = undo.pop(), was = { model: state.model, place: habitat() }; Object.assign(state, last, { error: '', note: '' }); progress.clear(); bubble.close(); sound.play('undo'); choices.creature(state.phenotype); if (was.model !== state.model) { grow(viewer, state.model, true, null); room.paint(state.model, state.phenotype); } if (was.place !== habitat()) viewer.place?.(habitat()); view('ready'); sync(); ask.dare(state.phenotype); if (!state.ready) remember(1500); }
document.addEventListener('pointerdown', e => { tap = [e.clientX, e.clientY]; }, true);
document.addEventListener('keydown', e => {
  if (e.defaultPrevented) return; if (e.key === 'Escape') { bubble.close(); shelf.show(false); if (state.busy && !document.querySelector('dialog[open]')) $('stop').click(); }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !(e.target === ask.field ? ask.typing : e.target.matches?.('input, textarea')) && !document.querySelector('dialog[open]')) { e.preventDefault(); goBack(); }
});
$('creature').addEventListener('keydown', e => { if (viewer?.key?.(e)) e.preventDefault(); else if (e.key === '0') viewer?.reset(); });
$('words').addEventListener('input', () => { if (!state.busy && progress.box.dataset.kind) { state.note = ''; progress.clear(); } });
$('undo').addEventListener('click', goBack); $('why').addEventListener('click', () => showWhy(state, { swap, touch: p => p === 'place' ? menu.show(true) : touch(p, null) })); $('credits').addEventListener('click', showCredits); $('settings').addEventListener('click', () => settings.open());
$('creatures').addEventListener('click', () => shelf.show(!$('slot').classList.contains('open'))); document.addEventListener('pointerdown', e => { if (!e.target.closest('.slot, #creatures')) shelf.show(false); });
$('surprise').addEventListener('click', e => { if (e.detail > 1) return; const words = surprise(); ask.write(words, 'new'); submit(words, 'new', e.timeStamp); }); crossing(words => { ask.write(words, 'new'); submit(words, 'new'); }); $('card-dialog').addEventListener('close', () => $('card').focus());

// Saving things. A failure is told in the same place as every other one.
async function keepFile(button, work) { const label = button.querySelector('span') || button, words = label.textContent; button.disabled = true; if (button.id === 'download') label.textContent = 'Saving…'; try { await painted(); await work(); if (button.id !== 'card') sound.play('save'); } catch (e) { if (dev || mock) console.info(e); progress.error('That could not be saved.', () => { progress.clear(); keepFile(button, work); }); } finally { label.textContent = words; sync(); } }
$('download').addEventListener('click', () => keepFile($('download'), async () => (await import(from + 'glb.js')).download(state.model, state.phenotype, title())));
$('picture').addEventListener('click', () => keepFile($('picture'), async () => save(fileName(title()) + '.png', await viewer.picture())));
$('save').addEventListener('click', () => keepFile($('save'), async () => save(fileName(title()) + '.recipe.json', pack(state))));
let made = null;
$('card').addEventListener('click', () => keepFile($('card'), async () => {
  const { card } = await import('./ui/card.js'), blob = await card({ picture: await viewer.picture({ width: 1200, height: 883 }), name: title(), prompt: state.prompt, manner: manner(), ratings: state.phenotype.ratings, said: said() }), img = $('card-picture'); if (img.src) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(blob); img.alt = `Card of ${title()}: ${state.prompt}`;
  made = new File([blob], fileName(title()) + '-card.png', { type: 'image/png' }); $('card-share').hidden = !navigator.canShare?.({ files: [made] }); $('card-dialog').showModal(); $('card-save').focus();
}));
$('card-save').addEventListener('click', () => save(made.name, made)); $('card-share').addEventListener('click', () => navigator.share({ files: [made], title: title() }).catch(() => {}));
$('open').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', e => { const [file] = e.target.files; e.target.value = ''; if (file) run(async signal => { const d = await unpack(file), r = await phenotype({ genome: d.genome, history: d.decisions }, signal).catch(e => { if (e.status === 422) e.message = 'That saved creature is broken or too old to open.'; throw e; }); return { ...d, ...r }; }, { first: 1, who: 'A saved creature' }); });

// Developer only (?dev=1): real timings, and the creature drawn without Jev's answers.
function report() {
  const t = state.timings, s = viewer?.stats || {}, f = v => v === undefined ? '–' : typeof v === 'number' ? Math.round(v * 10) / 10 : v, gap = (a, b) => t[a] === undefined || t[b] === undefined ? '–' : t[a] - t[b];
  $('dev').querySelector('pre').textContent = `left    ${f(t.left)} ms\nanswers ${f(t.answers)} ms\nbuild   ${gap('skin', 'answers')} ms\nbake    ${gap('shown', 'skin')} ms\ntotal   ${f(t.total)} ms\nframe   ${f(s.frame ?? s.ms)} ms\nfps     ${f(s.fps)}`;
}
if (dev) {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Without Jev' }); $('dev').append(document.createElement('pre'), b); $('dev').hidden = false; setInterval(report, 1000);
  b.addEventListener('click', () => { if (state.genome) { const { prompt, genome, decisions } = state; run(async signal => ({ prompt, genome, decisions, ...await phenotype({ genome, history: decisions, without_jev: true }, signal) }), { first: 1 }); } });
}

window.CreatureForge = { state, room, prefs, sound, submit, undo, shelf, get viewer() { return viewer; } };
sync(); settings.check();
painted().then(() => Promise.all([maker().then(m => m.warm?.()), screen()])).then(() => { sync(); }).catch(e => { console.error(e); if (!state.busy && !state.error) { state.error = 'The 3D view could not start.'; progress.error(state.error, () => location.reload()); } });
// Never an empty page: your last creature, or the first ready-made one, comes to say hello. Your own words go first.
shelf.gallery().then(() => { if (!state.error) welcome(); });
function welcome() { const c = shelf.mine[0] || shelf.ready[0]; if (c && !state.busy && !state.model) return poster(c), open(c, true).then(() => { if (state.id !== c.id) return; if (!mock && move === 'rest' && !matchMedia('(prefers-reduced-motion: reduce)').matches) hello(); if (!tapped() && !state.busy && !state.error) say(key ? 'Tap any part to change it.' : 'Tap any part to see why it looks that way.'); }); }
// Its picture stands there at once, until the creature itself is built and takes over.
function poster(c) { const i = $('poster'), small = () => { i.onerror = null; i.classList.add('small'); if (c.picture) i.src = c.picture; }; if (!c.file) return small(); i.onerror = small; i.src = `/static/gallery/${c.file.replace('.json', '.webp')}`; }
// One of Jev's own lines about it, for the card: the last one that is neither its name nor its place.
function said() { return state.landed.filter(e => !/^(Jev names|It lives)/.test(e.text)).at(-1)?.text || ''; }
// It says hello with a few steps of its dance. Nobody asked for a dance, so the switch stays on Rest.
function hello() { greeting = true; viewer.play?.('dance', { style: choices.style }); setTimeout(() => { if (greeting) act('rest'); }, 5200); }
