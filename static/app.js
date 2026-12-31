// The page. New words make a new creature; a change keeps the one on the plate, lights the part and lets it grow into its new shape.
import { Ask, longest } from './ui/ask.js';
import { mountPartPanel } from './ui/parts/panel.js';
import { origin, reason, sentence } from './ui/explain.js';
import { AGAIN, CHANGE, HAND, Progress } from './ui/progress.js';
import { Menu, Settings, showCredits } from './ui/panels.js';
import { answers, phenotype, second, site, whatif } from './ui/server.js';
import { shelve } from './ui/shelf.js';
import * as library from './ui/library/index.js';
import { mountHow } from './ui/how/index.js';
import { flat, forPart, settled, sureness } from './ui/how/rows.js';
import { fromDecisions, mountTree } from './ui/tree/index.js';
import { byHand, mountOwn, title as version_title } from './ui/tree/own.js';
import { node, worth } from './ui/tree/read.js';
import { Gate } from './ui/gate.js';
import { fileName, pack, save } from './ui/recipe.js';
import { about, called, surprise } from './ui/words.js';
import { Choices } from './ui/choices.js';
import { Room, fit, handheld, keyboard, sideways, stacked } from './ui/room.js';
import { prefs } from './ui/prefs.js';
import { creatures } from './ui/creature.js';
import { sound } from './sound/index.js';
import { costLine, money, paid, paidLine, session, sessionLine } from './ui/money.js';
import { thumb } from './ui/library/thumb.js';
import { mountVersus } from './ui/versus.js';
import { mountLayers } from './ui/layers.js';

const $ = id => document.getElementById(id), asked = new URLSearchParams(location.search), mock = asked.get('mock'), dev = asked.get('dev') === '1';
// ?mock=1 stands in for everything, ?mock=view keeps the real server and replaces only the 3D part.
const from = mock ? './ui/mock/' : './forge3d/', view = name => { document.body.dataset.view = name; room.measure(); }, painted = () => new Promise(ok => requestAnimationFrame(() => setTimeout(ok)));
const KEPT = ['id', 'prompt', 'genome', 'decisions', 'phenotype', 'explain', 'landed', 'alternatives', 'model', 'ready', 'given', 'seat', 'tree', 'change', 'facts', 'paid', 'raw'], NONE = { id: null, seat: null, tree: [], change: null, facts: null, paid: null, raw: null, prompt: '', genome: null, decisions: [], phenotype: null, explain: null, landed: [], alternatives: [], model: null, ready: false, given: '' };
const state = { busy: false, stage: '', ...NONE, error: '', note: '', timings: {} };
const undo = []; let job = null, turning = false, viewer = null, retry = null, move = 'rest', key = true, coming = '';

// Nothing is built and nothing heavy is loaded before you choose something. Then each module loads once. A failed load is tried again on the next use.
const once = load => { let p; return () => p ??= load().catch(e => { p = null; throw e; }); };
const maker = once(() => import(from + 'maker.js'));
const screen = once(async () => { const { Viewer } = await import(from + 'viewer.js'); viewer = new Viewer($('creature'), { onPart: (part, at) => touch(part, at?.worn) }); room.viewer = viewer; sound.connect(viewer); viewer.on?.('quality', q => { if (q.loading !== undefined) choices.loading(q.loading, q.words); else if (q.level) fell(q); }); viewer.background?.(prefs.get().background); room.measure(); level(); return viewer; });

const steps = () => $('moves').querySelectorAll('[data-move]');
// The music belongs to the dance. Whatever ends the dance ends the music in the same moment.
function quiet() { if (move === 'dance') { move = 'rest'; viewer?.play?.('rest'); $('dances').hidden = true; for (const b of steps()) b.setAttribute('aria-pressed', String(b.dataset.move === move)); } sound.stop(); }
for (const [on, away] of [['visibilitychange', () => document.hidden], ['pagehide', () => true], ['pageshow', () => document.hidden]]) addEventListener(on, () => sound.hide(away()), true);
// Stop returns to the creature you had, or to the empty scene.
const room = new Room(), gate = new Gate(), progress = new Progress({ failed: () => quiet(), stop: () => { if (!job) return; job.stop.abort(); job = null; gate.open(); back(); progress.clear(); } });
const ask = new Ask(submit), menu = new Menu({ place, shown: open => { sound.play('menu', { open }); room.measure(); } });
// Everything a tapped part can be. What is pressed there is built at once: it is your word, so nobody is asked.
const panel = mountPartPanel($('part-panel'), {
  onApply: async ({ part, edits, text }) => { const { prompt, genome, decisions } = state; await run(async signal => ({ prompt, decisions, changes: [{ part, text }], ...await phenotype({ genome: { ...genome, edits }, history: decisions }, signal) }), { first: 1, parts: [part], words: text, kind: 'panel' }); return state.genome === genome ? null : state; },
  onUndo: () => { goBack(); return state; }, onAsk: part => key ? ask.about(part, called(part, state.phenotype)) : settings.open(), onClose: () => { if (!state.busy) viewer?.glow?.(null); },
  onSpace: now => beside({ right: now.right && $('part-panel').offsetWidth, bottom: now.bottom && $('part-panel').offsetHeight }),      // its full size: when it opens it is still sliding in
});
// "How Jev made it": every decision with its options, and the part it shaped. Only one of the two stands beside the creature.
const behind = mountHow($('how'), {
  onLight: parts => { if (!state.busy) viewer?.glow?.(parts); }, onReplay: regrow, onUndo: goBack, onSpace: beside,
  onWhatIf: exchange, onVersus: () => why.open(state.genome),
});
// "Why Jev?": the same words and code, read by code alone and judged by Jev.
const why = mountVersus({ onTry: text => { behind.close(); ask.write(text, 'new'); submit(text, 'new').then(() => { if (state.prompt === text) why.open(state.genome); }); } }); $('versus').addEventListener('click', () => why.open(state.genome));
// One saved answer exchanged for another. Refused, or nothing to see: an error with the reason.
async function exchange({ id, option, text, again }) { const { prompt, genome, decisions } = state, part = flat(rows()).find(r => r.id === id)?.part; await run(async signal => ({ prompt, same: 'That answer changes nothing you can see here.', changes: [{ part, text }], ...await whatif({ genome, history: decisions, id, option, again }, signal) }), { first: 1, parts: [part].filter(Boolean), words: text, kind: 'whatif' }); if (state.genome === genome) throw new Error(state.error || state.note); behind.refresh(story()); }
// Why a part is as it is: the shape that was chosen for it, by whom, and what came second. Creatures from before bring their own reasons.
function because(part, own) {
  const old = reason(state, part), shape = own.find(r => /^(shape|whose)_/.test(r.id)), r = shape || own[0];
  const other = r => r?.source === 'jev' && r.second?.text ? { label: r.second.text, take: () => { panel.close(); exchange({ id: r.id, option: r.second.key, text: r.second.text }).catch(() => {}); } } : null;
  if (old) return { text: sentence(old.text), origin: origin(old), second: old.runner && old.gene ? { label: old.runner.label, take: () => swap(old, part) } : other(shape) };
  return r ? { text: sentence(r.win.text), origin: `${sureness(r)}.`, second: other(r) } : {};
}
function beside(side) { room.side = side; document.body.toggleAttribute('data-panel', !!(side.right || side.bottom)); document.body.style.setProperty('--panel', `${side.right}px`); room.measure(); }
const rows = () => state.tree?.length ? state.tree : fromDecisions(state.decisions), story = () => ({ tree: rows(), words: state.prompt, versus: !!state.genome?.judged, change: state.change, raw: state.raw?.length ? state.raw : null, ...state.facts });
function explain(at) { panel.close(); shut(true); if (progress.box.dataset.kind === 'note') { state.note = ''; progress.clear(); } behind.open(story(), at); }
// What an edit did: the words, what Jev understood, what is different now, and what was left alone.
function changed(got, words) { const list = got.changes || []; return { words, rows: got.tree || [], changes: list, note: got.note || '', stayed: settled(list, [...new Set(flat(rows()).map(r => r.part).filter(Boolean))]) }; }
// What this creature has cost so far: counted by the server, never guessed. Nothing is known for creatures from elsewhere.
function spent(was, { model, totals, receipt }, ms) { const now = totals ? { calls: totals.requests, cost: totals.reported_cost_usd ?? totals.estimated_cost_usd } : receipt ? { calls: 1, cost: receipt.reported_cost_usd ?? receipt.estimated_cost_usd } : null; return !now ? was || null : { model: model || was?.model, calls: now.calls + (was?.calls || 0), cost: now.cost + (was?.cost || 0), ms: (totals?.ms ?? ms) + (was?.ms || 0) }; }
// What you chose for the picture, the background, the sound and the dance. None of it touches the creature.
const choices = new Choices({ changed: (now, was) => { sound.set({ on: now.sound, volume: now.volume }); if (now.background !== was.background) { viewer?.background?.(now.background); sound.place(now.background === 'off' ? null : habitat()); room.measure(); } if (now.quality !== was.quality) level(); if (now.dance !== was.dance && move === 'dance') act('dance'); } });
sound.set({ on: prefs.get().sound, volume: prefs.get().volume }); for (const e of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(e, () => sound.start(), { capture: true, passive: true });
// Auto measures this browser once a creature is here, and steps down if the pictures come too slowly. A level chosen by hand is never changed, only a lighter one suggested.
let auto = null, watch = null; const LEVEL = { light: 'Light', medium: 'Medium', high: 'High' };
async function measure() {
  if (auto || mock) return; const { measure, Watch } = await import('./forge3d/auto.js'); auto = await measure(); choices.why = auto.why;
  watch = new Watch({ level: auto.level, change: to => { auto = { ...auto, level: to }; choices.why = 'The last level was too slow here.'; level(); }, suggest: to => { state.note = `${LEVEL[choices.level]} is slow on this computer.`; progress.offer(state.note, () => { progress.clear(); prefs.set({ quality: to }); }, `Use ${LEVEL[to]}`); } }); level();
  let last = 0; setInterval(() => { const v = viewer, now = performance.now(), fps = v?.stats?.fps, moving = v && !document.hidden && !state.busy && v.playing !== 'rest'; if (moving && fps > 0 && last) { const ms = 1000 / fps; for (let t = now - last; t > 0; t -= ms) watch.frame(ms); } last = moving ? now : 0; }, 500);
}
// The promise may come before the finer creature does, so its rebuilding is waited for too.
async function level() { const { quality } = prefs.get(), name = quality !== 'auto' ? quality : auto?.level || 'light', mine = leveling = {}; if (name === 'high' && viewer && !mock && !card3d()) { leveling = null; fell({ level: 'medium', text: 'This browser has no 3D graphics, so High is not possible here. Medium is on instead.' }); return; } if (watch) { watch.chosen = quality !== 'auto'; watch.reset(name); } if (!viewer?.quality) { choices.running(name); return; } const slow = setTimeout(() => { if (leveling === mine) choices.waiting(name); }, 250); try { await viewer.quality(name); for (let n = 0; n < 600 && leveling === mine && viewer.refining; n++) await new Promise(ok => setTimeout(ok, 200)); } catch (e) { console.warn(e); } clearTimeout(slow); if (leveling === mine) choices.running(leveling.fell || name); }
let leveling = null, has3d;
// Asked once, before anything for High is loaded.
function card3d() { return has3d ??= !!document.createElement('canvas').getContext('webgl2'); }
// High could not run here. The creature stands in Medium, the page says so once, and the choice shows what is really on.
function fell({ level: to, text }) { if (leveling) leveling.fell = to; choices.running(to); if (prefs.get().quality === 'auto') { auto = { ...auto, level: to }; choices.why = text || ''; choices.draw(); return; } prefs.set({ quality: to }); if (!state.busy) say(text || 'High did not start on this computer. Medium is on instead.'); }
const act = m => { move = m; viewer.play?.(m, { style: choices.style }); };
// What Jev decided, growing out of your words. While a creature is made it is live; afterwards the whole of it can be read at any time.
const tree = mountTree($('tree'), { onLand: () => { if (state.busy) sound.play('landed'); }, onPick: id => { if (document.body.dataset.tree === 'on') explain({ row: id }); } }), bar = $('tree-bar'), chosen_own = mountOwn($('tree-own'));
let before = null, chosen = 0;          // what it was doing before the tree was opened, and which version's answers are being fetched
// The tree opened to read. The creature stays exactly as it is behind it, and goes on with what it did when you come back.
function open_tree() { panel.close(); behind.close(); $('timeline').toggleAttribute('data-open', false); before = move; quiet(); if (before === 'walk') viewer?.play?.('rest'); document.body.dataset.tree = 'on'; bar.hidden = false; $('tree-versions').hidden = true; }
const page_tree = () => { const y = Math.round(bar.getBoundingClientRect().bottom) + 8; return { left: 0, right: 0, top: y, bottom: 0 }; };
async function read(version = null) {
  if (!state.model || state.busy) return; open_tree(); $('judged').textContent = ''; $('tree-close').focus({ preventScroll: true }); const all = await library.versions().catch(() => []); if (document.body.dataset.tree !== 'on') return;      // it opens at once; Back works from the first moment
  const judged = v => v && !byHand(v), up = v => all.find(x => x.id === v?.parent);
  let at = all.find(v => v.id === version); if (!at) for (at = all.find(v => v.now); at && !judged(at) && up(at);) at = up(at);        // what you chose by hand has no decisions of its own
  $('tree-versions').hidden = all.length < 2; $('tree-versions').replaceChildren(...all.map((v, i) => { const b = Object.assign(document.createElement('button'), { type: 'button', textContent: version_title(v, i) }); b.dataset.id = v.id; b.addEventListener('click', () => tell_tree(v, all)); return b; })); tell_tree(at || null, all);
}
async function tell_tree(v, all = []) {
  const mine = ++chosen, c = !v || v.now || !v.from ? { prompt: state.prompt, words: v?.words || '', tree: state.tree, change: state.change, decisions: state.decisions } : await library.load(v.from, v.id).catch(() => null); if (mine !== chosen || document.body.dataset.tree !== 'on') return;
  for (const b of $('tree-versions').children) { const on = b.dataset.id === v?.id; b.setAttribute('aria-pressed', String(on)); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  const own = v?.parent, rows = own ? (c?.change?.rows?.length ? [{ items: c.change.rows.flatMap(r => r.items || [r]) }] : []) : c?.tree?.length ? c.tree : fromDecisions(c?.decisions || []).length ? [{ items: fromDecisions(c.decisions) }] : [], n = flat(rows).filter(r => r.source === 'jev').length;
  $('judged').textContent = n ? `${n} ${n === 1 ? 'decision' : 'decisions'} by Jev` : ''; $('tree-all').hidden = !(v ? v.now : true) || !flat(rows).length;
  tree.show(rows, { words: own ? v.words || 'A change by hand' : c?.prompt || state.prompt, free: page_tree() });
  if (tree.shown.length) return chosen_own.hide(); const up = x => all.find(y => y.id === x?.parent); let from = up(v); while (from && byHand(from)) from = up(from); chosen_own.show(v, up(v), from && (() => tell_tree(from, all)));
}
function regrow() { open_tree(); $('tree-all').hidden = true; tree.replay(state.tree?.length ? state.tree.flatMap(s => s.items) : fromDecisions(state.decisions), { words: state.prompt, free: page_tree() }); $('tree-close').focus({ preventScroll: true }); }
// Back to the creature. If it was finished while you were still reading, it is shown now.
function shut(quick = false) {
  const how = document.body.dataset.tree; if (!how) return; delete document.body.dataset.tree; bar.hidden = true; chosen_own.hide(); chosen++;
  if (how === 'ready') { progress.clear(); progress.says(''); if (quick) tree.stop(); else { tree.finish(); sound.play('reveal'); hint(); } room.measure(); return; }
  tree.stop(); if (!quick && !state.busy && viewer && before && before !== 'rest') act(before); before = null; sync(); room.measure(); if (!quick) $('why').focus({ preventScroll: true });
}
const hint = () => { if (!tapped()) say(key ? 'Tap any part to change it.' : 'Tap any part to see why it looks that way.'); };
$('tree-close').addEventListener('click', () => shut()); $('tree-all').addEventListener('click', () => explain());
// The page has another size: the keyboard went, or the phone was turned. The tree takes its new place at once.
let sizing = 0; const resized = () => { cancelAnimationFrame(sizing); sizing = requestAnimationFrame(() => { room.measure(); tree.fit(document.body.dataset.tree === 'on' ? page_tree() : hall()); if (document.body.dataset.view !== 'empty') named(); }); }; addEventListener('resize', resized); window.visualViewport?.addEventListener('resize', resized); new ResizeObserver(resized).observe($('progress'));
keyboard(up => { if (!up && state.model) ask.grow(false); resized(); });
// The card says who this is. Everything else about it is one button away.
const named = () => fit($('name'), 0, stacked() ? 42 : sideways() ? 60 : innerWidth < 900 ? 84 : 190, handheld() ? 19 : 26);
function details(open) { $('tag').toggleAttribute('data-open', open); const b = $('more'); b.setAttribute('aria-expanded', String(open)); b.title = open ? 'Hide details' : 'Show details'; b.setAttribute('aria-label', b.title); named(); room.measure(); }
for (const id of ['more', 'said']) $(id).addEventListener('click', () => details(!$('tag').hasAttribute('data-open')));
// On a phone the controls make room while it walks, dances or is turned. A tap brings them back.
function calm(on) { on = on && handheld() && !!state.model; if (document.body.hasAttribute('data-calm') === on) return; document.body.toggleAttribute('data-calm', on); if (on) { ask.grow(false); details(false); strip(false); } room.measure(); }
let finger = null, wake = false; $('creature').addEventListener('pointerdown', e => { finger = { x: e.clientX, y: e.clientY }; wake = document.body.hasAttribute('data-calm'); if ($('tag').hasAttribute('data-open') && handheld()) details(false); });
addEventListener('pointermove', e => { if (finger && Math.hypot(e.clientX - finger.x, e.clientY - finger.y) > 12) { finger = null; wake = false; if (!state.busy && !panel.shown && !behind.shown) calm(true); } }); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { if (finger && wake && e === 'pointerup') calm(false); finger = null; });
$('controls').addEventListener('click', () => calm(false));
// Its versions: a strip of their own on a phone, opened by one button.
function strip(open) { $('timeline').toggleAttribute('data-open', open); $('versions').setAttribute('aria-expanded', String(open)); room.measure(); }
$('versions').addEventListener('click', () => strip(!$('timeline').hasAttribute('data-open')));
// What lies over the creature. Escape and the phone's back gesture close the one on top.
const layers = mountLayers([
  { open: () => $('tag').hasAttribute('data-open') && !$('more').hidden, close: () => details(false) },
  { open: () => handheld() && $('timeline').hasAttribute('data-open') && !$('timeline').hidden, close: () => strip(false) },
  { open: () => handheld() && !!state.model && !state.busy && document.body.hasAttribute('data-typing'), close: () => { ask.grow(false); ask.field.blur(); } },
  { open: () => !$('menu').hidden, close: () => { menu.show(false); menu.button.focus(); } },
  { open: () => panel.shown, close: () => panel.close() },
  { open: () => behind.shown, close: () => behind.close() },
  { open: () => behind.shown && $('how').dataset.view === 'raw', close: () => $('how').querySelector('.back')?.click() },
  { open: () => !!document.body.dataset.tree, close: () => shut() },
  { open: () => !!document.querySelector('.tl-ways:not([hidden])'), close: () => document.querySelector('.tl-back')?.click() },
]);
$('part-panel').querySelector('.pp-bare[aria-label="Close"]')?.setAttribute('aria-label', 'Back');
const settings = new Settings({ known: (has, left) => { key = has; ask.key(has, left); }, saved: () => { settings.dialog.close(); retry?.(); },
  hosted: async data => (await import('./ui/hosted.js')).start(data, { progress, gallery: () => drawer.show('ready'), words: text => ask.write(text, 'new') }) });
if (mock === '1') (await import('./ui/mock/server.js')).install();

const habitat = () => state.phenotype?.habitat || null, manner = () => [state.phenotype?.manner?.words || ''].flat().join(' and ');
const title = () => state.phenotype?.name || state.given || short(state.prompt), short = t => { t = String(t || '').trim().replace(/^(an?|the)\s+/i, ''); return t ? (t = t[0].toUpperCase() + t.slice(1)).length > 34 ? t.slice(0, 33).replace(/\s\S*$/, '') + '…' : t : 'Unnamed'; };
function sync() {
  const has = !!state.model, still = has && !state.busy; for (const id of ['card', 'download']) { $(id).hidden = !has; $(id).disabled = !still; } for (const id of ['picture', 'save', 'catalogue-save']) $(id).disabled = !still; $('undo').hidden = !undo.length; $('undo').disabled = state.busy;
  $('moves').hidden = !has || !viewer?.play; for (const b of steps()) { b.setAttribute('aria-pressed', String(b.dataset.move === move)); b.disabled = !still; } $('versions').disabled = $('download-too').disabled = !still; menu.places(habitat(), still && !!viewer?.place);
  const old = has && document.body.dataset.view !== 'busy'; $('more').hidden = !old; $('facts').hidden = $('said').hidden = !old; $('why').hidden = !(old && rows().length); $('why').disabled = !still; $('versus').hidden = !(old && state.genome?.judged); $('versus').disabled = !still; const called = $('name').textContent; $('name').textContent = old ? title() : state.busy ? coming || 'Something is coming' : 'Creature Forge'; if (called !== $('name').textContent) named(); $('dances').hidden = !(old && move === 'dance'); $('manner').textContent = old ? manner() : ''; const all = state.facts?.cost, line = state.paid ? paidLine(state.paid, all) : ''; $('cost').textContent = old ? costLine(state.paid, all) : ''; $('cost').hidden = !$('cost').textContent; $('cost').title = $('paid').textContent = line; $('paid').hidden = true; $('said').textContent = old ? state.prompt : ''; $('asked').hidden = !(old && state.prompt); $('prompt').textContent = $('prompt').title = old ? state.prompt : ''; document.title = old ? `${title()} · Creature Forge` : 'Creature Forge'; $('creature').setAttribute('aria-label', `${old ? `${title()}: ${state.prompt}` : 'Your creature'}. Drag to turn it, scroll or pinch to zoom, tap a part to change it.`);
  if (dev) report();
}
// The last finished creature, exactly as it was. It is still in memory, so it returns at once.
function back() { tree.stop(); arrive(false); restore(); document.body.toggleAttribute('data-asking', false); progress.says(''); room.tint(null); const gone = document.body.dataset.view === 'busy'; state.busy = false; state.stage = ''; viewer?.glow?.(null); if (state.model) { if (gone) { viewer.show(state.model); act(move); if (habitat()) viewer.place?.(habitat()); } view('ready'); } else { view('empty'); if (viewer) empty(); } sync(); }

// The one live line: the newest answer in Jev's own question and choice, and for a change the part that is being built.
function decided({ items = [] }) { const row = items.filter(i => i.options?.length && !/^(tint|worn)_/.test(i.id)).map(node).filter(n => n.win && !n.wait).sort((a, b) => worth(b) - worth(a))[0]; return row ? `Jev: ${row.ask} ${row.win}` : ''; }      // in the words of the tree, never the raw question
// A kept creature that was opened: its small picture, name and sentence stand at once, and the tree it was made with grows again while the body is built.
// Nothing waits for the tree: the moment the body is there, everything flows into it.
let growing = 0;
// A change that is stopped or replaced on its way: the creature that is kept stands there again at once, whole, and nothing of the other one is left.
function restore() {
  if (!turning) return; turning = false; if (!viewer || !state.model) return; viewer.glow?.(null);
  if (viewer.high?.on && viewer.waiting && viewer.model === state.model) viewer.update(state.model); else { viewer.show(state.model); viewer.draw?.(); }
  if (habitat()) viewer.place?.(habitat());
}
function arrive(c) {
  const box = $('coming'); clearTimeout(growing); if (!c) { if (c === false) box.hidden = true; else if (!box.hidden) { box.dataset.gone = ''; growing = setTimeout(() => { box.hidden = true; }, 200); } return; }
  delete box.dataset.gone; $('coming-name').textContent = c.name || short(c.prompt); $('coming-words').textContent = c.prompt || ''; const src = c.picture || c.thumb || '', p = Object.assign(new Image(), { id: 'coming-picture', alt: '', hidden: !src }); p.onerror = () => { p.hidden = true; }; $('coming-picture').replaceWith(p); if (src) p.src = src; box.hidden = false;
}
function hall() { const box = $('coming'), low = box.hidden || 'gone' in box.dataset ? 0 : box.getBoundingClientRect().bottom + 10; return { ...room.hall, top: Math.max(room.hall.top, low) }; }
function regrowing(c, live) { const last = (c.change?.rows || []).flatMap(r => r.items || [r]).filter(r => r?.id), had = new Set(last.map(r => r.id)), rounds = [{ items: last }, ...(c.tree?.length ? c.tree : [{ items: fromDecisions(c.decisions || []) }]).map(l => ({ ...l, items: (l.items || []).filter(r => !had.has(r.id)) }))].flatMap(({ items = [], ...level }) => Array.from({ length: Math.ceil(items.length / 6) }, (_, i) => ({ ...level, items: items.slice(i * 6, i * 6 + 6) }))), go = () => { if (!live() || !rounds.length || document.body.dataset.view !== 'busy') return; tree.add({ type: 'decisions', ...rounds.shift() }); growing = setTimeout(go, 380); }; go(); }
// Every way to get a creature runs through here. `work` returns { genome, decisions, phenotype, prompt, note }.
// Without `parts` it is another creature and the plate empties; with them this one changes, there, where it stands.
async function run(work, { at = performance.now(), first = 0, words = '', parts = null, seat = null, mode = 'edit', who = '', coming: kept = null, said = words, kind: how = parts ? 'edit' : words ? 'new' : 'open' } = {}) {
  job?.stop.abort(); quiet(); shut(); site.clear?.(); const mine = job = { stop: new AbortController() }, { signal } = mine.stop, live = () => job === mine, t = {}, mark = name => { t[name] = Math.round(performance.now() - at); }, same = !!parts && !!state.model, asks = how === 'new' || how === 'edit'; let grown = false, reading = false;
  const stage = i => { if (live()) { progress.stage(i); state.stage = $('progress-words').textContent; if (dev) report(); } }; if (document.body.dataset.view === 'busy' && same && viewer) viewer.show(state.model); restore();
  retry = null; Object.assign(state, { busy: true, error: '', note: '', timings: t }); calm(false); strip(false); document.body.toggleAttribute('data-asking', asks); progress.says(asks ? same ? `“${words}”` : words : ''); view(same ? 'changing' : 'busy'); if (how !== 'panel') panel.close(); if (how !== 'whatif') behind.close(); menu.show(false); coming = who; arrive(same ? false : kept || false); maker().then(m => m.warm?.()).catch(() => {}); screen().catch(() => {}); tree.stop(); room.tint(null); if (!same) sound.play('forming', { seconds: who ? 3 : 7 }); if (same) viewer?.glow?.(parts); else viewer?.leave(); progress.stage(first, true, same ? asks ? CHANGE : HAND : who ? AGAIN : null); state.stage = $('progress-words').textContent; sync(); if (asks) { room.measure(); tree.start(words, { change: same, free: same ? room.covered : room.hall }); } else if (kept && !same) { room.measure(); tree.start(kept.prompt || '', { free: hall() }); } painted().then(() => mark('left'));
  let answered = null;                                                                          // what Jev said stays, whatever happens to the body: trying again costs nothing
  try {
    const heard = [], got = answered = await work(signal, { onChoosing: () => stage(1), onLanded: d => { if (!live()) return; heard.push({ text: d.text, sure: d.sure }); }, onKept: c => { if (live() && !same) regrowing(c, live); }, onDecisions: e => { if (!live()) return; grown = true; tree.add(e); progress.tell(decided(e)); } }); if (!live()) return; mark('answers');
    // Paid, although nothing changed: it belongs to this creature.
    if (same && (got.none || looks(got.phenotype) === looks(state.phenotype) && !got.even)) { state.paid = paid('try', got.totals); if (got.totals) { state.facts = spent(state.facts, got, t.answers); if (state.seat) state.seat.facts = state.facts; library.spent(state.facts); } }
    if (got.none) { job = null; back(); say(got.none); return; }
    if (!got.phenotype?.plan) { job = null; back(); say('That body cannot be made yet. Try another animal.'); return; }
    const told = { explain: got.explain || got.phenotype.explain || null, alternatives: got.alternatives || [], decisions: got.decisions || [], landed: got.landed || (heard.length ? heard : same ? state.landed : []) }, moved = same && got.phenotype.habitat !== state.phenotype.habitat;
    if (same && looks(got.phenotype) === looks(state.phenotype) && !got.even) { job = null; back(); say(got.note || got.same || 'Those words changed nothing here. Try saying it another way.', anew(got, words)); return; }
    if (asks && !grown && !same) tree.add({ type: 'decisions', items: fromDecisions(told.decisions) }); tree.forming(.3);      // a server that did not send them one by one
    if (same && got.changes?.length) { parts = [...new Set(got.changes.map(c => c.part).filter(Boolean))].flatMap(p => p === 'coat' || p === 'all' ? about('') : [p]); viewer?.glow?.(parts); }
    if (!same) room.tint(got.phenotype); let m = state.model; const redraw = !same || body(got.phenotype) !== body(state.phenotype);
    if (redraw) m = await maker().then(b => b.make(got.phenotype, { signal, onStage: s => { if (!live()) return; mark(s); stage(s === 'skin' ? 3 : 2); tree.forming(s === 'skin' ? .85 : .6); } })).catch(plain(state.model ? 'That creature could not be built. The one before it is still here.' : 'That creature could not be built.')); if (!live()) return;
    const v = await screen().catch(plain('The 3D view could not start.')); if (!live()) return; if (!same) { ask.creature(true); undo.length = 0; if (!words) ask.shows(got.prompt); }      // the input settles first, so the picture is drawn once at its final size
    // A change is finished when the new body is the one on screen, not when it is on its way: until then the old one stays, lit, and the work is shown.
    if (redraw) { turning = same; await grow(v, m, same, parts); if (same) { stage(3); await v.arrived?.(signal); } if (!live()) return; turning = false; } if (same) { ask.creature(true); if (seat) ask.shows(got.prompt); } choices.creature(got.phenotype); sound.creature(got.phenotype); if (redraw) room.paint(m, got.phenotype); reading = !same && !kept && tree.reading; if (same) sound.play('edit', { kind: kind(got.changes, words) }); else if (!reading) sound.play('reveal'); if (reading) { document.body.dataset.tree = 'ready'; tree.forming(1); } else tree.finish(); sound.place(prefs.get().background === 'off' ? null : got.phenotype.habitat); if (!live()) return; if (same) undo.push(keep()); if (undo.length > 6) undo.shift(); v.glow?.(null); if (got.phenotype.habitat && (moved || !same)) v.place?.(got.phenotype.habitat);
    Object.assign(state, NONE, { busy: false, stage: '', prompt: got.prompt, genome: got.genome, phenotype: got.phenotype, model: m, ...told, tree: how === 'edit' ? state.tree : got.tree || (same ? state.tree : []), change: how === 'edit' || how === 'panel' ? changed(got, how === 'edit' ? words : '') : got.change || null, facts: spent(same && how !== 'open' ? state.facts : got.facts, got, t.answers), paid: paid(how, got.totals), raw: how === 'edit' ? [...(state.raw || []), ...(got.raw || [])] : got.raw || (same && how !== 'open' ? state.raw : null), ready: !!got.ready && !same, given: got.given || (same ? state.given : ''), id: seat?.id || (same && state.id) || fresh_id(), seat: seat || state.seat }); job = null; mark('shown'); document.body.toggleAttribute('data-asking', false); arrive(); view('ready'); progress.clear(); if (reading) progress.ready('Your creature is ready', () => shut(), 'Show it'); else progress.says(''); if (reading) { /* what there is to say is said when it is looked at */ } else if (anew(got, words)) say(got.note || 'That reads like a whole new creature.', words); else if (got.note) say(got.note); else if (!same) hint(); if (!same) act(move);
    sync(); room.measure(); if (!auto) setTimeout(() => measure().catch(e => console.warn(e)), 1500); ask.dare(state.phenotype); await painted(); mark('total'); if (dev) report(); if (state.model === m) onCreature(how, { words: ['panel', 'swap', 'whatif'].includes(how) ? '' : words, note: got.note, changes: got.changes }); if (ask.left) settings.check();
  } catch (e) {
    if (!live()) return; job = null; back(); if (dev || mock) console.info(e);
    const again = () => run(answered && !kept ? async () => answered : work, { first, words, parts, seat, mode, who, coming: kept, said, kind: how }); if (e.key) ask.key(key = false);
    const refused = site.show?.(e, again); if (refused) { retry = again; state.error = refused; return; }
    sound.play('error'); retry = again; state.error = e.message || 'Something went wrong.'; if (e.key) progress.error(state.error, () => settings.open(), 'Add a key'); else progress.error(state.error, again);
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
// Whenever a creature appears or changes. Whoever wants to know listens to creatures.on (ui/creature.js); the library keeps every version.
function onCreature(kind, { words = '', note = '', changes = [] } = {}) { const { id, prompt, genome, decisions, phenotype, landed, tree, change, facts } = state; creatures.tell({ kind: { panel: 'part', whatif: 'swap' }[kind] || kind, id, prompt, tree, change, facts, words, note: note || '', changes: changes || [], genome, decisions, phenotype, landed, name: title() }); }
const small = () => viewer.picture({ width: 480, height: 480 });
creatures.on(e => {
  if (e.kind === 'plain') return; if (e.kind === 'open' || e.kind === 'undo') { library.at(state.seat); return; }
  const { id, version } = library.record({ ...e, picture: small }); state.seat = { id, version, ready: false, prompt: e.prompt, name: e.name, genome: e.genome, decisions: e.decisions, landed: e.landed, tree: e.tree, change: e.change, facts: e.facts, phenotype: e.phenotype }; if (state.id === e.id) state.id = id; state.ready = false;
});
function say(text, another) { state.note = text; progress.note(text, another ? () => submit(another, 'new') : null, 'Make it as a new creature'); clearTimeout(saying); if (!another && handheld()) saying = setTimeout(() => { if (state.note === text && progress.box.dataset.kind === 'note') { state.note = ''; progress.clear(); } }, 3500 + text.length * 45); }      // on a phone a hint leaves by itself: the place belongs to the creature
let saying = 0;
const anew = (got, words) => got.fresh > .6 ? words : '';                  // typed into "Change it", but it reads as a whole other creature

function submit(text, mode = ask.mode, at = performance.now(), part = mode === 'edit' ? ask.part : null) {
  text = String(text || '').trim(); if (text.length < 2) { ask.field.focus(); return Promise.resolve(); } if (!state.genome) mode = 'new'; const most = longest(mode), what = JSON.stringify([mode, text, part]); if (text.length > most) { say(`That is too long: ${text.length} letters. Please keep it under ${most}.`); return Promise.resolve(); }
  if (!gate.enter(what)) return Promise.resolve(); ask.sent(text, mode); ask.about(null); sound.play('submit'); const over = () => gate.leave(what);
  if (matchMedia('(pointer: coarse)').matches) ask.field.blur();                          // on a phone the keyboard would cover the creature
  if (mode === 'edit' && state.genome) {
    const { prompt, genome, decisions } = state;
    return run(async (signal, tell) => { const e = await answers('/api/edit', { prompt: prompt || 'creature', instruction: text, genome, history: decisions, ...(part ? { part } : {}) }, { signal, ...tell }); return e.type === 'rejected' ? { none: e.note || 'Those words do not say what to change. Try naming a part.', totals: e.totals, receipt: e.receipt } : { ...e, prompt }; }, { at, words: text, parts: part ? [part] : about(text), kind: 'edit' }).finally(over);
  }
  return run(async (signal, tell) => { const e = await answers('/api/generate', { prompt: text }, { signal, ...tell }); return e.type === 'rejected' ? { none: e.note || 'That does not sound like a creature. Try an animal, or something that lives.' } : { ...e, prompt: text }; }, { at, words: text }).finally(over);
}
// Jev's second choice, taken without asking again.
function swap(e, part) { panel.close(); const { prompt, genome, decisions } = state; run(async signal => ({ prompt, changes: [{ part }], ...await second({ genome, history: decisions, gene: e.gene, value: e.runner.value }, signal) }), { first: 1, parts: [part], words: e.runner.label, kind: 'swap' }); }
// A creature that was made before: ready-made, one of yours, or another version of the one that stands here. No question to Jev, so it works without a key.
// A ready-made one is frozen: its design comes with it, so it looks the same whatever this version of the app would make of its answers.
// c: what the library gives. A version of the same creature grows out of the one on screen; another creature takes its place.
function open(c, load = null) {
  const near = !!state.model && !c.ready && !!c.version && c.id === state.seat?.id;
  return run(async (signal, tell) => { if (load && !c.genome) Object.assign(c, await load()); tell.onKept(c); const r = c.ready && c.phenotype?.plan ? { genome: c.genome, phenotype: c.phenotype, alternatives: c.alternatives, explain: c.explain } : await phenotype({ genome: c.genome, history: c.decisions || [] }, signal).catch(e => { if (c.phenotype && e.name !== 'AbortError') return { genome: c.genome, phenotype: c.phenotype }; if (e.status === 422) e.message = 'That creature is broken or too old to open.'; throw e; }); return { decisions: c.decisions, landed: c.landed, tree: c.tree, change: c.change, facts: c.facts, ...r, prompt: c.prompt, given: c.name, ready: !!c.ready, even: true }; }, { first: 1, seat: c, parts: near ? about('') : null, kind: 'open', mode: c.ready ? 'new' : 'edit', who: c.name || short(c.prompt), coming: c, said: c.prompt });
}

// Another place at once; the body stays as it is.
async function place(where) {
  if (!state.model || state.busy) return; viewer.place?.(where); sound.place(where); if (prefs.get().background !== 'full') prefs.set({ background: 'full' }); state.phenotype = { ...state.phenotype, habitat: where }; state.paid = paid('hand'); sync(); const { genome, decisions, id } = state;
  try { const r = await phenotype({ genome, history: decisions, habitat: where }); if (state.id !== id || state.busy || state.genome !== genome) return; Object.assign(state, { genome: r.genome || genome, decisions: r.decisions || decisions }); onCreature('place'); } catch (e) { if (dev || mock) console.info(e); }
}
$('moves').addEventListener('click', e => { const b = e.target.closest('[data-move]'); if (!b) return; act(b.dataset.move); sync(); calm(b.dataset.move !== 'rest'); });

// Said once, until you have tapped something.
const TAPPED = 'creature-forge-tapped', tapped = () => { try { return !!localStorage.getItem(TAPPED); } catch { return true; } };
function touch(part, worn = false) {
  if (!part || !state.model) { panel.close(); return; } if (state.busy || document.body.dataset.tree) return; if (wake) { wake = false; calm(false); return; }
  if (!tapped()) { try { localStorage.setItem(TAPPED, '1'); } catch { /* said again next time */ } } if (progress.box.dataset.kind === 'note') { state.note = ''; progress.clear(); } sound.play('tap'); viewer.glow?.([part]); behind.close(); const own = forPart(flat(rows()), part), n = own.length;
  panel.open({ part, tab: worn ? 'worn' : 'shape', creature: state, why: { ...because(part, own), more: n ? { label: n === 1 ? 'See the decision behind it' : `See the ${n} decisions behind it`, take: () => explain({ part }) } : null } });
}
function goBack() { if (state.busy || !undo.length) return; quiet(); retry = null; const last = undo.pop(), was = { model: state.model, place: habitat() }; Object.assign(state, last, { error: '', note: '' }); if (state.paid) state.paid = { how: 'hand', cost: 0 }; progress.clear(); if (panel.shown) panel.refresh(state); if (behind.shown) behind.refresh(story()); sound.play('undo'); choices.creature(state.phenotype); if (was.model !== state.model) { const m = state.model, here = () => state.model === m && !state.busy; Promise.resolve(grow(viewer, m, true, null)).then(async () => { if (!viewer?.waiting) return; if (here()) progress.note('Putting the body before it back…'); await viewer.arrived?.(); if (here()) progress.clear(); }); room.paint(state.model, state.phenotype); } if (was.place !== habitat()) viewer.place?.(habitat()); view('ready'); sync(); ask.dare(state.phenotype); onCreature('undo'); }
document.addEventListener('keydown', e => {
  if (e.defaultPrevented) return;
  if (e.key === 'Escape' && !e.target.closest?.('dialog[open]')) { if (layers.back()) e.preventDefault(); else if (state.busy && !document.querySelector('dialog[open]')) $('stop').click(); }
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !(e.target === ask.field ? ask.typing : e.target.matches?.('input, textarea')) && !document.querySelector('dialog[open]')) { e.preventDefault(); goBack(); }
});
$('creature').addEventListener('keydown', e => { if (viewer?.key?.(e)) e.preventDefault(); else if (e.key === '0') viewer?.reset(); });
$('words').addEventListener('input', () => { if (!state.busy && progress.box.dataset.kind) { state.note = ''; progress.clear(); } });
$('undo').addEventListener('click', goBack); $('why').addEventListener('click', () => read()); $('credits').addEventListener('click', showCredits); $('settings')?.addEventListener('click', () => settings.open());
$('creatures').addEventListener('click', () => drawer.show());
// The exact words it was made from, ready to use elsewhere.
async function copy() { const text = state.prompt; try { await navigator.clipboard.writeText(text); } catch { const t = Object.assign(document.createElement('textarea'), { value: text }); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); } $('copy-icon').setAttribute('href', '#i-done'); $('copy').setAttribute('aria-label', 'Copied'); setTimeout(() => { $('copy-icon').setAttribute('href', '#i-copy'); $('copy').setAttribute('aria-label', 'Copy these words'); }, 1600); }
$('copy').addEventListener('click', copy);
$('surprise').addEventListener('click', e => { if (e.detail > 1) return; const words = surprise(); ask.write(words, 'new'); submit(words, 'new', e.timeStamp); }); $('card-dialog').addEventListener('close', () => $('card').focus());

// Saving things. A failure is told in the same place as every other one.
async function keepFile(button, work) { const label = button.querySelector('span') || button, words = label.textContent; button.disabled = true; if (button.id === 'download') label.textContent = 'Saving…'; try { await painted(); await work(); if (button.id !== 'card') sound.play('save'); } catch (e) { if (dev || mock) console.info(e); progress.error('That could not be saved.', () => { progress.clear(); keepFile(button, work); }); } finally { label.textContent = words; sync(); } }
$('download').addEventListener('click', () => keepFile($('download'), async () => (await import(from + 'glb.js')).download(state.model, state.phenotype, title())));
$('download-too').addEventListener('click', () => $('download').click());
$('picture').addEventListener('click', () => keepFile($('picture'), async () => { const [{ signed }, authors, picture] = await Promise.all([import('./ui/card.js'), makers(), viewer.picture({ raw: true })]); save(fileName(title()) + '.png', await signed(picture, { authors })); }));
$('save').addEventListener('click', () => keepFile($('save'), async () => save(fileName(title()) + '.recipe.json', pack({ ...state, name: title(), picture: await thumb(small).catch(() => '') }))));
// Whose sculptures are in this creature: its licence asks for their names on every card and picture. Without the list nothing is saved.
const makers = async () => { const { authors, creditsFor, loadCredits } = await import('./forge3d/export/credits.js'); return authors(creditsFor(state.phenotype || {}, await loadCredits(), state.model?.used)); };
// The last change in words: what was typed, or what was tapped.
const last = () => state.change?.words || (state.change?.changes || []).map(c => c.text).filter(Boolean).slice(0, 3).join(' ');
let made = null;
$('card').addEventListener('click', () => keepFile($('card'), async () => {
  const [{ card }, authors] = await Promise.all([import('./ui/card.js'), makers(), viewer.present?.()]), go = viewer.hold(), blob = await card({ draw: (width, height) => viewer.picture({ width, height, raw: true }), name: title(), prompt: state.prompt, edit: last(), manner: manner(), ratings: state.phenotype.ratings, said: said(), cost: state.facts?.cost > 0 ? `Jev cost ${money(state.facts.cost)}` : '', authors }).finally(go), img = $('card-picture'); if (img.src) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(blob); img.alt = `Card of ${title()}: ${state.prompt}`;
  made = new File([blob], fileName(title()) + '-card.png', { type: 'image/png' }); $('card-share').hidden = !navigator.canShare?.({ files: [made] }); $('card-dialog').showModal(); $('card-save').focus();
}));
$('card-save').addEventListener('click', () => save(made.name, made)); $('card-share').addEventListener('click', () => navigator.share({ files: [made], title: title() }).catch(e => { if (e.name !== 'AbortError') save(made.name, made); }));
$('catalogue-save').addEventListener('click', () => keepFile($('catalogue-save'), () => library.forCatalogue({ prompt: state.prompt, name: title(), genome: state.genome, decisions: state.decisions, landed: state.landed, tree: state.tree, change: state.change, facts: state.facts, picture: small })));

// Developer only (?dev=1): real timings, and the creature drawn with a neutral default in place of each of Jev's answers.
function report() {
  const t = state.timings, s = viewer?.stats || {}, f = v => v === undefined ? '–' : typeof v === 'number' ? Math.round(v * 10) / 10 : v, gap = (a, b) => t[a] === undefined || t[b] === undefined ? '–' : t[a] - t[b];
  $('dev').querySelector('pre').textContent = `left    ${f(t.left)} ms\nanswers ${f(t.answers)} ms\nbuild   ${gap('skin', 'answers')} ms\nbake    ${gap('shown', 'skin')} ms\ntotal   ${f(t.total)} ms\nframe   ${f(s.frame ?? s.ms)} ms\nfps     ${f(s.fps)}`;
}
if (dev) {
  const b = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Neutral answers' }); $('dev').append(document.createElement('pre'), b); $('dev').hidden = false; setInterval(report, 1000);
  b.addEventListener('click', () => { if (state.genome) { const { prompt, genome, decisions } = state; run(async signal => ({ prompt, genome, decisions, ...await phenotype({ genome, history: decisions, without_jev: true }, signal) }), { first: 1, kind: 'plain', seat: state.seat }); } });
}

session.on(now => { $('spend').textContent = sessionLine(now); });
window.CreatureForge = { state, room, prefs, sound, submit, undo, creatures, library, get viewer() { return viewer; } };
sync(); site.ready = settings.check();
library.mountTimeline($('timeline'), { onOpen: c => { strip(false); open(c); }, onWhy: id => { strip(false); read(id); }, onDraw: n => { $('versions').hidden = n < 2; $('versions').lastElementChild.textContent = n; } }); const drawer = library.mountLibrary($('library'), { onOpen: open, onShow: () => { panel.close(); behind.close(); quiet(); sound.play('menu', { open: true }); requestAnimationFrame(() => room.measure()); }, onClose: () => room.measure() });
library.start({ onTrouble: say }); library.catalogue().then(list => { shelve(list, c => open({ ...c }, () => library.loadReady(c))); room.measure(); });
// The place is there from the start: a landscape without anyone in it. No body, no builder and no body part is loaded for it.
painted().then(() => screen()).then(empty).catch(e => console.warn(e));
function empty() { if (!state.model && !state.busy) { viewer.clear?.(new URLSearchParams(location.search).get('place') || undefined); $('stage').classList.add('placed'); room.measure(); } }
// The scene is empty and waits for your words. On a touch screen the keyboard would cover it, so there the first tap is yours.
if (!matchMedia('(pointer: coarse)').matches) ask.field.focus({ preventScroll: true });
// One of Jev's own lines about it, for the card: the last one that is neither its name nor its place.
function said() { return state.landed.filter(e => !/^(Jev names|It lives)/.test(e.text)).at(-1)?.text || ''; }
