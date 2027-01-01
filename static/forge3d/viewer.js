// Shows one creature and lets it live: it breathes, walks, dances, looks at the cursor and changes shape in full view.
// soft.js draws it with plain arithmetic, so it needs no graphics card and no WebGL. Draws only while something moves:
// a little coarser then, and one sharp, still picture as soon as everything has come to rest.
import { Soft } from './soft.js';
import { known, prepare } from './habitat.js';
import { LEVELS, current, drawn, use } from './quality.js';
import { Actor, Change, partOf } from './actor.js';
import { feather, mix } from './morph.js';
import { tread, trodden } from './floor.js';
import { Motion, mannerOf } from './motion.js';
import { inherit } from './dance.js';
import { placeAt, toOwn } from './path.js';
import { Follow, HOME, TAN, area, axes, corners, frame, hull, need, outside, posed, shells, within } from './frame.js';
const nap = ms => new Promise(r => setTimeout(r, ms)), PLAIN = { high: [.16, .15, .13], low: [.34, .31, .27], ground: [.38, .34, .28] };          // for the blink of an eye before the first scenery is there
const V3 = (a, k) => a.map(v => v * k), add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => V3(a, 1 / (Math.hypot(...a) || 1)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Where a part would grow that the creature does not have yet: that is what glows while it is being made.
const HOST = { horns: 'head', ears: 'head', tusks: 'head', trunk: 'head', beak: 'head', mane: 'neck', wings: 'back', fin: 'back', shell: 'back', arms: 'body', tail: 'body' };
const ROUND = 1 / placeAt(1, 1).yaw, BACK = 1.45;      // how much further away the camera stands for a walk
const still = p => ({ x: p.x, z: p.z, x1: p.x, z1: p.z, wish: 0, loose: 0, free: 1, steady: true });      // the camera, looking straight at the creature
const doing = m => m.gear && { walk: m.w.walk, dance: m.w.dance, run: m.running };          // what a machine shows on its screen depends on it
const IDLE = 16;      // seconds of breathing after the last touch; a walk or a dance goes on until somebody ends it (a hidden tab rests)

// One triangle into a sheet of pixels, row by row; a sliver still leaves its nearest pixels.
function stamp(bits, W, H, a, b, c, px) {
  const ax = a[0] / px, ay = a[1] / px, bx = b[0] / px, by = b[1] / px, cx = c[0] / px, cy = c[1] / px, y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
  for (let y = y0; y <= y1; y++) { let lo = 1e9, hi = -1e9; const v = Math.min(Math.max(y + .5, Math.min(ay, by, cy)), Math.max(ay, by, cy)), cut = (px, py, qx, qy) => { if (py > v === qy > v && py !== v && qy !== v) return; const x = py === qy ? px : px + (qx - px) * (v - py) / (qy - py); if (x < lo) lo = x; if (x > hi) hi = x; }; cut(ax, ay, bx, by); cut(bx, by, cx, cy); cut(cx, cy, ax, ay); const x1 = Math.min(W - 1, Math.floor(hi)); for (let x = Math.max(0, Math.floor(lo)), o = y * W; x <= x1; x++) bits[o + x] = 0xff000000; }
}
const png = own => new Promise((yes, no) => own.toBlob(b => b ? yes(b) : no(new Error('The picture could not be saved.')), 'image/png'));
export class Viewer {
  constructor(canvas, { onPart = null } = {}) {
    this.canvas = canvas; this.onPart = onPart; this.view = { ...HOME, shift: [0, 0, 0] }; this.stats = { fps: 0, ms: 0, sharp: 0, scale: 1 }; this.level = null; this.costs = new Map(); this.ears = new Map(); this.back = 'full'; this.follow = new Follow(); this.goal = null; this.off = []; this.times = []; this.air = PLAIN; this.job = 0; this.playing = 'rest'; this.turnedAt = -1e9; this.touchedAt = 0; this.last = 0; this.calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.ctx = canvas.getContext('2d'); if (!this.ctx) throw new Error('This browser cannot draw pictures. Please try another one.');
    this.enter(); this.actor = new Actor(new Soft()); this.other = new Actor(new Soft()); this.listen(); this.draw(); this.stand('studio');
  }
  get model() { return this.actor.model; }
  get motion() { return this.actor.motion; }
  // --- What the page may listen to: step, move, poke, grown ----------------------------------------------------------
  on(event, fn) { const l = this.ears.get(event) || []; this.ears.set(event, [...l, fn]); return () => this.ears.set(event, this.ears.get(event).filter(f => f !== fn)); }
  tell(event, detail = {}) { for (const f of this.ears.get(event) || []) try { f(detail); } catch (e) { console.error(e); } }
  hear() { for (const a of [this.actor, this.other]) if (a.motion) a.motion.hear = (event, detail = {}) => { if (a !== this.actor) return; this.tell(event, event === 'step' ? { ...detail, at: performance.now() + (detail.in || 0), ground: this.back === 'full' ? this.habitat : 'studio' } : detail); }; }
  // The dance tells of itself, with its score; rest and walk are told here.
  begin(motion) { const now = () => performance.now(); motion?.play(this.playing, { style: this.style, now }); if (this.playing !== 'dance' && motion === this.motion) this.tell('move', { playing: this.playing }); }
  // --- What the page calls ----------------------------------------------------------------------------------------
  // A brand new creature.
  show(model) { this.settle(); this.glowing = null; sighted(this.actor.load(model)); this.hear(); this.begin(this.motion); this.enter(); this.grounded(); this.stand(model.habitat ?? this.habitat); this.goal = this.glide = null; this.view = { ...HOME, shift: [0, 0, 0] }; this.follow.clear(); this.fit(); this.touch(); if (this.calm) this.motion.settle = true; this.wake(); this.tell('grown'); this.waiting = this.worn = null; if (this.high) this.cover(false); this.refine(); }
  // An edit: the creature stays, colours cross over and a new shape grows out of the old one.
  update(model) {
    if (this.high?.on && this.model && (model !== this.model || this.waiting)) return this.exchange(model);
    if (!this.model) return this.show(model); this.settle(); if (model === this.model) this.glow(null); if (model === this.model) { this.touch(); this.wake(); return; } const next = sighted(this.other.load(model)); this.hear(); const old = this.actor, a = old.motion, b = next.motion; for (const k of ['t', 'phase', 'travel', 'beat', 'air', 'mode', 'settle', 'blinkAt', 'flickAt', 'wavelet', 'last', 'speed', 'wary', 'poise', 'soar', 'sail', 'flaps']) b[k] = a[k]; Object.assign(b.w, a.w); Object.assign(b.look, a.look); b.glance = a.glance; if (a.legs.length === b.legs.length) b.legs.forEach((g, i) => { const o = a.legs[i]; g.x = g.home[0] + o.x - o.home[0]; g.z = g.home[2] + o.z - o.home[2]; g.down = o.down; g.from = o.from && [g.home[0] + o.from[0] - o.home[0], g.home[2] + o.from[1] - o.home[2]]; g.step = o.step && { a: o.step.a, from: [g.x, g.z] }; });
    next.pose(0); next.soft.world = old.soft.world; this.change = new Change(old, next); this.match(this.change); this.glide = null; this.change.cam = [this.framing(), this.fit(next)]; this.frameFrom(this.change.cam[0]); this.stand(model.habitat ?? this.habitat); this.touch(); this.wake(); this.refine();
  }
  // The corners of both shapes are matched in a worker while the old creature goes on living; without one, between two pictures.
  match(c) {
    if (!c.plan.length) { c.ready = true; return; } const here = () => { c.steps = c.prepare(); }; try { this.matcher ||= new Worker(new URL('./morph.worker.js', import.meta.url), { type: 'module' }); } catch { return here(); }
    this.matcher.onerror = () => { this.matcher = null; if (!c.ready) here(); }; const id = this.asked = (this.asked || 0) + 1; this.matcher.onmessage = ({ data }) => { if (data.id !== id || this.change !== c || c.ready) return; data.error ? here() : c.take(data.found); }; this.matcher.postMessage({ id, job: c.job() });      // an answer to an earlier question is not taken for this one
  }
  // A soft light on these parts while the answer to an edit is awaited.
  glow(parts) { if (!this.model) return; if (!parts || !parts.length) { if (!this.glowing) return; this.high?.glow(null); this.actor.dim(); this.glowing = null; this.touch(); this.wake(); return; } this.settle(); this.actor.light([].concat(parts)); if (!this.actor.lit?.length) this.actor.light([].concat(parts).map(p => HOST[p] || p)); this.glowing = { from: performance.now(), parts: [].concat(parts) }; this.touch(); this.wake(); }
  play(mode, { style } = {}) { const was = this.playing; this.playing = ['walk', 'dance'].includes(mode) ? mode : 'rest'; this.style = style; this.begin(this.motion); if (this.change) this.begin(this.other.motion); if (was === 'walk' && this.playing !== 'walk') this.front(); this.touch(); this.wake(); }
  // How finely everything is made and drawn. The creature is built again from the same description, never judged again. The old picture
  // lives on until the new one is ready, then they change places. Resolves when it is on screen. A newer choice drops the one that is
  // still being made: its promise is rejected with { cancelled: true }. onquality hears of all of it.
  quality(level) { if (!LEVELS[level]) return Promise.resolve(current()); if (this.choice?.level === level) return this.choice.done; const had = !!this.choice; this.drop(); if (current() === level && this.settled) { if (had) this.say(level, 'ready'); return Promise.resolve(level); } return this.seek(level); }
  say(level, state, why) { try { this.onquality?.({ level, state, why, now: current() }); } catch (e) { console.error(e); } }
  seek(level) { const c = this.choice = { level, stop: new AbortController() }; c.done = new Promise((yes, no) => Object.assign(c, { yes, no })); c.done.catch(() => {}); this.say(level, 'loading'); this.move(c).catch(e => this.failed(c, e)); return c.done; }
  drop() { const c = this.choice; if (!c) return; this.choice = null; c.stop.abort(); c.no({ cancelled: true }); if (this.high && LEVELS[current()].renderer !== 'webgl') this.ground(); }
  get refining() { return this.choice?.level || null; }
  // Is the creature on stage seen in the chosen quality? In High the graphics card shows it while its light twin moves underneath.
  get settled() { const m = this.newest(); return !m?.phenotype || (LEVELS[current()].renderer === 'webgl' ? !!this.high?.on && this.worn === m : (m.level || 'light') === current()); }
  // Another creature came: it is wanted in the chosen quality too, and whatever is being made for the one before is dropped.
  refine() { const c = this.choice; if (c) { if (c.of !== this.newest()) c.stop.abort(); } else if (!this.settled) this.seek(current()); }
  async built(ph, level, c) { const { make, busy } = await import('./maker.js'), signal = c.stop.signal; while (busy()) { await nap(100); if (signal.aborted) throw new DOMException('Stopped', 'AbortError'); } return make(ph, { level, signal }); }
  async move(c) {
    const { level } = c, gone = () => this.choice !== c, card = LEVELS[level].renderer === 'webgl';
    for (;;) {
      const m = c.of = this.newest(); if (c.stop.signal.aborted) c.stop = new AbortController(); let fine = m; if (!m || !m.phenotype && !(card && m.skin.deep)) { this.bare(level); break; }
      try { if (card ? !m.skin.deep : (m.level || 'light') !== level) fine = await this.built(m.phenotype, level, c); } catch (e) { if (gone()) return; if (e.name !== 'AbortError') throw e; await nap(50); continue; }
      // Stopped, or another one is wanted by now: what was built for the one before is not put in.
      const { signal } = c.stop, stale = () => gone() || signal.aborted || this.newest() !== m; if (gone()) return; if (stale()) continue;
      if (card) { const h = await this.card(gone); if (gone()) return; if (stale()) continue; const there = await h.load(fine, fine.phenotype, stale); if (gone()) return; if (!there) continue; }
      while (this.change) { await nap(50); if (gone()) return; } if (stale()) continue; if (card) this.drape(m, fine); else { this.scenery(level); await nap(0); if (this.high?.on && !gone() && !this.change) await this.rehearse(fine, gone); if (gone()) return; if (this.newest() !== m || this.change) continue; this.swap(fine, level); } const now = this.newest(); if (now === m || now === fine) break;
    }
    if (gone()) return; this.choice = null; this.say(level, 'ready'); c.yes(level); this.spare();
  }
  // The plants of the coming quality are set out before the picture changes, not in the first picture of it.
  scenery(level) { const was = current(); use(level); if (this.back === 'full') prepare(this.habitat); use(was); }
  // After a while in High the processor has forgotten how to draw: its first picture takes many times longer. So the new creature is drawn
  // once behind the scene, in short slices, while High is still on screen.
  async rehearse(model, gone) { const s = this.other.soft, W = Math.round((this.canvas.clientWidth || 1) * .75), H = Math.round((this.canvas.clientHeight || 1) * .75); s.load(model); s.size(W, H); for (const _ of s.frame(this.lens(W, H), 12)) { await nap(0); if (gone() || this.change) break; } if (!this.change) s.drop(); await nap(0); }
  // No creature on stage: only the numbers change.
  bare(level) { use(level); this.fresh(); if (LEVELS[level].renderer !== 'webgl') this.ground(); this.model ? this.wake() : this.draw(); }
  fresh() { this.costs.clear(); this.level = null; this.times.length = 0; this.fine = 0; this.job++; }
  // From one processor picture to another: the last picture lies over the new one and fades.
  swap(model, level) { const card = this.high?.on, still = card || this.back !== 'full' ? null : this.seen(); use(level); this.fresh(); if (model !== this.model) { const same = this.model?.phenotype === model.phenotype; this.adopt(model); if (!same) this.fit(); } this.waiting = null; if (this.high) this.ground(); this.draw(...this.choose(40, .75)); if (still) this.cross(still, this.canvas); this.touch(); this.wake(); }
  // Light is made ahead of time while nobody waits for anything, so stepping down comes at once.
  spare() { clearTimeout(this.sparing); if (current() === 'light') return; this.sparing = setTimeout(async () => { const m = this.model; if (!m?.phenotype || m.level === 'light' || current() === 'light') return; const { make, busy } = await import('./maker.js'); if (busy() || this.choice || document.hidden) return this.spare(); make(m.phenotype, { level: 'light', spare: true }).catch(() => {}); }, 1200); }
  // Whatever goes wrong leaves a picture on screen, and one plain sentence for the page.
  failed(c, e) { if (this.choice !== c) return; console.warn(e); this.fallen(/^(High|This)/.test(e.message) ? e.message : c.level === 'high' ? 'High did not start on this computer.' : 'The finer picture could not be made.', c); }
  fallen(text, c = this.choice) {
    const was = current(), card = LEVELS[was].renderer === 'webgl', asked = c?.level || was; if (!card && !c) return; this.choice = null; c?.stop.abort(); if (card) use('light'); this.fresh(); this.ground(); const now = current(), why = text + (card || now === 'light' ? ' Light is on now.' : ' Medium stays on.'); if (this.model) { this.actor.pose(0); this.touch(); this.wake(); } else this.draw(); this.say(asked, 'failed', why); this.tell('quality', { level: now, text: why }); c?.yes(now); if (card) this.refine();
  }
  // --- High ---------------------------------------------------------------------------------------------------------------
  // The graphics card draws on its own canvas over this one, and only once everything is ready; until then the old picture stays.
  async card(gone) {
    if (!this.high) { const { High } = await import('./high/index.js'); if (gone()) return null; const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;pointer-events:none;opacity:0;transition:opacity .45s;'; this.canvas.after(c); try { const h = this.high = new High(c, { lost: text => { if (this.high === h) this.fallen(text); } }); } catch (e) { c.remove(); throw e; } this.high.on = false; this.lay(); }
    const h = this.high; h.mode = this.back; h.habitat = this.habitat; return h;
  }
  // The graphics card's creature is laid over its light twin, which has the same bones and goes on moving underneath.
  drape(m, fine) {
    const h = this.high; if (!h.checked) { h.checked = true; h.size_((this.canvas.clientWidth || 1) * this.grain(), (this.canvas.clientHeight || 1) * this.grain()); if (!h.check(this.lens(h.canvas.width, h.canvas.height))) throw new Error('High stayed black on this computer.'); } if (this.waiting === m) this.waiting = null; const twin = fine.bones.length === m.bones.length ? m : fine;
    if (this.glowing && !this.waiting) this.glow(null);
    if (this.model !== twin) { const from = this.framing(), new_ = this.model?.phenotype !== m.phenotype; this.adopt(twin); if (new_) { this.fit(); if (h.on) { this.glide = { from, to: this.framing(), at: performance.now() }; this.frameFrom(from); } } } if (h.on && h.old) this.cross(h.old); h.old = null; use('high'); this.fresh(); h.on = true; this.worn = twin; this.touch(); this.draw(); this.cover(true); this.wake();
  }
  // The finer model takes the place of the one on stage without a visible change: the same pose, the same moment.
  adopt(model) { this.settle(); const was = this.actor, same = was.model?.phenotype === model.phenotype && was.model.bones.length === model.bones.length, next = this.other.load(model, same ? was.motion : null); if (same) next.sight = was.sight; else { sighted(next); this.carry(was.motion, next.motion); } [this.actor, this.other] = [next, this.actor]; this.other.drop(); this.hear(); this.grounded(); this.widest = null; }
  carry(a, b) { if (!a) return; for (const k of ['t', 'phase', 'travel', 'beat', 'air', 'mode', 'settle', 'blinkAt', 'flickAt', 'wavelet', 'last', 'speed', 'wary', 'poise', 'soar', 'sail', 'flaps']) if (k in a) b[k] = a[k]; Object.assign(b.w, a.w); Object.assign(b.look, a.look); b.glance = a.glance; inherit(a, b); }          // a dance goes on in the new body, from the same beat
  // An edit in High: the new creature is made ready behind the old one, then the two cross over.
  exchange(model) { this.waiting = model === this.model ? null : model; this.stand(model.habitat ?? this.habitat); this.touch(); this.wake(); this.refine(); }
  // The picture as it stands, kept for a cross-over.
  seen() { const o = this.canvas, c = document.createElement('canvas'); c.width = o.width; c.height = o.height; c.getContext('2d').drawImage(o, 0, 0); return c; }
  cross(still, o = this.high.canvas) { const c = this.canvas; still.setAttribute('aria-hidden', 'true'); still.style.cssText = `position:absolute;pointer-events:none;left:${c.offsetLeft}px;top:${c.offsetTop}px;width:${c.clientWidth}px;height:${c.clientHeight}px;opacity:1;transition:opacity .6s;`; o.after(still); requestAnimationFrame(() => requestAnimationFrame(() => { still.style.opacity = 0; })); setTimeout(() => still.remove(), 900); }
  cover(on) { const h = this.high; if (!h) return; h.on = on; h.canvas.style.opacity = on ? 1 : 0; clearTimeout(this.veiled); if (on) this.veiled = setTimeout(() => { if (this.high?.on) this.canvas.style.opacity = 0; }, 500); else this.canvas.style.opacity = ''; }
  lay() { const c = this.canvas, h = this.high?.canvas; if (!h) return; Object.assign(h.style, { left: c.offsetLeft + 'px', top: c.offsetTop + 'px', width: c.clientWidth + 'px', height: c.clientHeight + 'px' }); }
  ground() { const late = this.waiting; this.waiting = this.worn = null; if (late) queueMicrotask(() => this.update(late)); const h = this.high; this.canvas.style.opacity = ''; clearTimeout(this.veiled); if (!h) return; this.high = null; h.on = false; h.canvas.style.opacity = 0; if (this.model) { this.actor.pose(0); shadowOf(this.actor, this.floor, this.spot); } setTimeout(() => { h.canvas.remove(); h.dispose(); }, 480); }
  // How finely the card draws: as fine as the screen, and one step coarser when the pictures come too slowly.
  grain() { const list = LEVELS.high.scales.filter(k => k <= this.dpr() + .01), top = list.length ? list : [1]; const n = this.times.length; if (n > 12 && performance.now() - (this.grainAt || 0) > 1500) { const ms = this.times.reduce((a, b) => a + b) / n; if (ms > 30 && this.fine < top.length + 1) { this.fine++; this.grainAt = performance.now(); this.times.length = 0; } } return [...top, .8, .64][Math.min(this.fine || 0, top.length + 1)]; }
  drawHigh(k = this.grain()) { const h = this.high, c = this.canvas, m = this.motion, W = (c.clientWidth || 1) * k, H = (c.clientHeight || 1) * k, t = performance.now(); h.size_(W, H); h.pose(m.M, { look: m.look, lids: m.lids, doing: doing(m), travel: m.travel, place: this.spot, span: this.span, tread: tread(m) }); h.frame(this.lens(h.canvas.width, h.canvas.height), t / 1000); this.stats.ms = performance.now() - t; this.stats.scale = k; this.stats.over = 1; this.stats.calls = h.stats.calls; this.stats.triangles = h.stats.triangles; }
  newest() { return this.waiting || (this.change ? this.other.model : this.model); }
  // full: the living place. simple: a clean studio. off: the creature alone; a saved picture is then see-through.
  background(mode) { this.back = mode === 'simple' || mode === 'off' ? mode : 'full'; for (const a of [this.actor, this.other]) a.soft.background(this.back); this.stand(this.habitat); this.job++; if (this.high) { this.high.background(this.back).then(() => { this.touch(); this.wake(); }); } if (this.model) { this.touch(); this.wake(); } else this.draw(); }
  // How much of the picture the controls cover at each edge, in pixels of the page. The whole creature, feet and all, is kept in the rest.
  free({ left = 0, top = 0, right = 0, bottom = 0 } = {}) { const c = { left, top, right, bottom }; if (JSON.stringify(c) === JSON.stringify(this.covered)) return; this.covered = c; this.refit(true); }
  // The controls or the size of the page changed: the first view is worked out again, and the picture glides there.
  refit(slow = false) { if (!this.model) { if (!this.ticket) this.draw(); return; } const from = this.framing(), c = this.change; if (c) c.cam = [this.fit(this.actor), this.fit(this.other)]; else this.fit(); if (slow && !c && this.drawn && !this.calm) { this.glide = { from, to: this.framing(), at: performance.now() }; this.frameFrom(from); } this.touch(); this.wake(); }
  // Nobody here yet: only a calm place with its ground. show() brings a creature in.
  clear(place = 'forest') { this.leave(); this.ground(); this.goal = this.glide = this.floor = null; this.enter(); this.view = { ...HOME, shift: [0, 0, 0] }; this.follow.clear(); this.base = null; this.stand(place); this.draw(); }
  // The creature's own colours for the page: the brightest and most typical first, as shares of red, green and blue on screen.
  palette() { return this.model ? this.model.palette ||= coloursOf(this.model) : []; }
  // Another place to stand in. The creature is not built again.
  place(habitat) { this.stand(habitat); if (this.model) { this.touch(); this.wake(); } else this.draw(); }
  // The scenery is made in small slices; until it is there the old place stays.
  stand(habitat) { const h = this.habitat = known(habitat) ? habitat : 'studio', light = () => { for (const a of [this.actor, this.other]) a.soft.place(h); }; light(); if (this.high && this.high.habitat !== h) this.high.place(h).then(() => { this.touch(); this.wake(); }); this.actor.soft.place(h).then(() => { if (this.habitat !== h || this.air === h) return; light(); this.air = h; this.job++; this.model ? this.wake() : this.draw(); }); }
  leave() { this.cover(false); this.waiting = this.worn = this.glide = null; this.settle(); this.actor.drop(); this.other.drop(); this.glowing = null; this.stop(); this.draw(); }
  reset() { const yaw = HOME.yaw + this.spot.yaw; this.byHand = false; this.view.yaw -= Math.round((this.view.yaw - yaw) / 6.283185) * 6.283185; this.fling = null; this.goal = { ...HOME, yaw, shift: [0, 0, 0], slow: true }; if (this.calm) this.arrive(1); this.still(); }
  // A picture to keep, drawn beside the screen: as it is seen now, or framed for another size. Without a background it is see-through.
  // raw: the drawing itself instead of a file.
  // The creature as it is now: a change that is still growing is finished, and in High the new body is waited for.
  // Resolves when the newest body is the one on screen: the old shape has become the new one, and in High the finished picture has taken its place.
  async arrived(signal) {
    const end = performance.now() + 120000;
    while (this.waiting || this.change) { signal?.throwIfAborted(); if (document.hidden && this.change) { this.settle(); this.actor.pose(0); this.grounded(); } if (performance.now() > end) throw new Error('The new body took too long to appear.'); await nap(40); }
    signal?.throwIfAborted(); if (document.hidden) this.draw();
  }
  async present() { this.settle(); const end = performance.now() + 20000; while (this.high?.on && this.worn !== this.newest() && this.choice && performance.now() < end) await Promise.race([this.choice.done.catch(() => {}), nap(1000)]); this.settle(); }
  async picture({ width, height, raw = false } = {}) { await this.present(); const go = this.hold(); try { const own = this.pictured(width, height); return raw ? own : await png(own); } finally { go(); } }
  // Browsers turn a drawing into a file only while the page does nothing else. A creature that goes on moving kept them waiting for seconds.
  hold() { this.holds = (this.holds || 0) + 1; this.stop(); let once = false; return () => { if (once) return; once = true; if (!--this.holds && this.model) this.wake(); }; }
  pictured(width, height) {
    const c = this.canvas, own = document.createElement('canvas'), keep = this.framing(), view = this.view, sway = this.follow, op = this.op, kept = this.kept; if (!width) { const k = this.dpr(); own.width = Math.max(1, Math.round(c.clientWidth * k)); own.height = Math.max(1, Math.round(c.clientHeight * k)); } else { own.width = width; own.height = height ||= width; this.view = { ...HOME, yaw: HOME.yaw + this.spot.yaw, shift: [0, 0, 0] }; this.follow = new Follow(); this.op = still(this.spot); this.kept = 0; const a = this.actor.sight; this.base = frame(posed(a, this.motion.M), HOME, area(width, height), .88); }
    if (this.high?.on) return this.portrait(own, () => { this.frameFrom(keep); this.view = view; this.follow = sway; this.op = op; this.kept = kept; });
    const all = [this.actor.soft, this.other.soft]; for (const s of all) s.solid = true; try { this.paint(2, own.getContext('2d')); } finally { for (const s of all) s.solid = false; this.frameFrom(keep); this.view = view; this.follow = sway; this.op = op; this.kept = kept; }
    return own;
  }
  // The same picture from the graphics card; in Simple a plain studio stands behind it, in Off nothing does.
  portrait(own, after) { const m = this.motion, h = this.high, ctx = own.getContext('2d'), cam = this.lens(own.width, own.height); try { h.pose(m.M, { look: m.look, lids: m.lids, doing: doing(m), travel: m.travel, place: this.spot, span: this.span, tread: tread(m) }); if (this.back === 'simple') { const s = this.actor.soft; s.backdrop(s.back, { ...cam, lift: cam.lift || 0 }, PLAIN, { ...this.floor, data: new Float32Array(this.floor.data.length) }); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(s.back, 0, 0, own.width, own.height); } ctx.drawImage(h.picture({ width: own.width, height: own.height, transparent: this.back !== 'full', cam, time: performance.now() / 1000 }), 0, 0); } finally { after(); } return own; }
  // Where the ground meets the feet: 0 at the top of the picture, 1 at the bottom.
  horizon() { const c = this.camera(), H = this.canvas.clientHeight || 1, f = this.floor, p = sub([f?.x ?? 0, f?.y ?? 0, f?.z ?? 0], c.eye), w = -dot(p, c.Z); return w < .01 ? 1 : clamp(.5 - c.lift / 2 - dot(p, c.Y) / w / TAN / 2, 0, 1); }
  dispose() { this.off.forEach(f => f()); this.stop(); this.drop(); clearTimeout(this.sparing); this.high?.dispose(); this.high?.canvas.remove(); this.high = null; this.matcher?.terminate(); this.actor.drop(); this.other.drop(); }
  stop() { this.job++; clearTimeout(this.rest); cancelAnimationFrame(this.ticket); this.ticket = 0; }
  // --- Camera -----------------------------------------------------------------------------------------------------
  // The free part of the picture: what the controls leave.
  room() { const c = this.canvas, W = c.clientWidth || 1, H = c.clientHeight || 1; return area(W, H, this.covered || { top: .04 * H, bottom: .12 * H }); }
  // The first view of a creature, from how far it really reaches as it stands.
  fit(actor = this.actor) { if (actor.sight) { this.base = frame(actor.sight.rest, HOME, this.room()); this.widest = null; } return this.framing(); }
  framing() { const b = this.base; return b ? { centre: [...b.centre], dist: b.dist, at: [...b.at], size: [...b.size] } : { centre: [0, .6, 0], dist: 4.6, at: [0, -.03], size: [.5, .5, .5] }; }
  frameFrom(a, b = a, k = 0) { const m = (p, q) => p.map((v, i) => v + (q[i] - v) * k); this.base = { centre: m(a.centre, b.centre), dist: a.dist + (b.dist - a.dist) * k, at: m(a.at, b.at), size: m(a.size, b.size) }; this.widest = null; }
  // One turns round the point one looks at, and that stays where it is on screen: the middle of the body, or the place on it that one
  // came closer to. From the side a long creature needs more room than in the first view, so the camera steps back as it turns;
  // nothing is ever cut off unless somebody comes closer by hand. It never stands inside the body.
  // It stands in the world, and what it sees is told in the creature's own space, where the body is posed and drawn.
  camera() {
    const { zoom, shift } = this.view, at = this.spotted(), f = this.follow, { X, Y, Z } = this.seenFrom(), to = add(this.aim(), shift), V = add(Z, V3(X, -(at[0] + f.x))), d = this.far() * f.k / zoom + (this.kept || 0); return { X, Y, Z, to, V, eye: add(to, V3(V, d)), d, lift: (at[1] + f.y) / TAN };
  }
  // Only somebody who came closer can get into the body: then the camera stands back, quickly, and comes closer again at its leisure.
  // The parts are taken as they stand at rest, with a little air for their breathing.
  keepOut(dt) {
    const s = this.actor.sight, b = this.base, was = this.kept || 0; let need = 0; if (s?.part && b && this.view.zoom > 1.2) { const { to, V, d } = this.camera(); need = outside(s.shells ||= shells(s), to, V, d - was, .025 * Math.hypot(...b.size)) - (d - was); }
    this.kept = this.calm || Math.abs(need - was) < 1e-4 ? need : was + (need - was) * (1 - Math.exp(-dt * (need > was ? 18 : 5))); this.leaving = this.kept !== need;
  }
  // Where in the picture the middle of the body belongs. For a walk that is the middle of the free part, with the same room on both sides.
  spotted() { const b = this.base || this.framing(), k = this.op.loose; if (!k) return b.at; const A = this.room(); return [b.at[0] + ((A.l + A.r) / 2 - b.at[0]) * k, b.at[1]]; }
  seenFrom() { return axes({ yaw: this.view.yaw - this.spot.yaw, pitch: this.view.pitch }); }
  // The point it looks at: the middle of the body, or where that was a moment ago while the creature walks ahead.
  aim() { const p = this.spot, { x, z } = this.op, b = this.base || this.framing(); return x === p.x && z === p.z ? b.centre : sub(b.centre, toOwn(p, [p.x - x, 0, p.z - z], 0)); }
  // How far away it stands. For a walk it steps back once, far enough for every side the creature will show and for the way it goes across the picture.
  far() {
    const b = this.base || this.framing(), s = this.actor.sight, { pitch } = this.view, yaw = this.view.yaw - this.spot.yaw, of = yaw + pitch * 97, { loose } = this.op; if (!s) return b.dist; let w = this.widest; const A = this.room(), least = (yaw, at = b.at) => need(s.rest, b.centre, axes({ yaw, pitch }), at, A);
    if (w?.of !== of) w = this.widest = { of, pitch, d: Math.abs(yaw - HOME.yaw) < 1e-9 && pitch === HOME.pitch ? 0 : least(yaw), all: w?.pitch === pitch ? w.all : 0 }; const d = Math.max(b.dist, w.d); if (!loose) return d; w.all ||= Math.max(b.dist, ...Array.from({ length: 12 }, (_, i) => least(i * Math.PI / 6, [(A.l + A.r) / 2, b.at[1]]))); return d + (Math.min(w.all * (A.r - A.l > A.t - A.b ? BACK : 1.3), b.dist * 2) - d) * loose;
  }
  // --- The way through the world --------------------------------------------------------------------------------------
  // A new creature begins where every round begins. An edited one goes on from where it is, in a world of the same size.
  enter() { this.walked = 0; this.pacer = null; this.spot = placeAt(0, 1); this.op = still(this.spot); this.span = 1; this.byHand = false; this.fling = this.eyed = null; this.kept = 0; this.leaving = false; }
  grounded() { this.floor = shadowOf(this.actor, null, this.spot); if (!this.walked) this.span = this.floor.reach / 1.1; }
  // How far it has come is counted here, so another body with another step does not jump to another place.
  stride() { const m = this.motion; if (!m) return; if (this.pacer === m) this.walked += m.travel - this.paced; this.pacer = m; this.paced = m.travel; this.spot = placeAt(this.walked, this.span); }
  // The camera is a calm person with a tripod. While the creature walks its round they look somewhere between it and the middle of the round,
  // and turn after it late and softly, so it crosses the picture. As soon as it stops they come to rest on it.
  operate(dt) {
    const o = this.op, p = this.spot, R = ROUND * this.span, b = this.base, walk = this.playing === 'walk' ? 1 : 0, slow = 1 - Math.exp(-dt * 2.4), q = 1 - Math.exp(-dt * (this.byHand ? 16 : 5)); if (!b || o.steady && !walk && o.x === p.x && o.z === p.z) return;
    o.free += ((this.byHand ? 0 : 1) - o.free) * q; o.wish += (walk - o.wish) * slow; o.loose += (o.wish - o.loose) * slow; const A = this.room(), wide = (A.r - A.l) / 2 * this.far() - .75 * Math.hypot(b.size[0], b.size[2]), share = clamp(wide / R, .14, .62) * o.loose / Math.max(1, this.view.zoom), x = p.x - share * (p.x - R) * o.free, z = p.z - share * p.z * o.free;
    o.x1 += (x - o.x1) * q; o.z1 += (z - o.z1) * q; o.x += (o.x1 - o.x) * q; o.z += (o.z1 - o.z) * q; const ahead = Math.hypot(p.x - o.x, p.z - o.z), most = Math.max(.12 * this.span, wide * 1.1 / Math.max(1, this.view.zoom)); if (ahead > most) { const k = 1 - most / ahead; for (const [a, v] of [['x', p.x], ['x1', p.x], ['z', p.z], ['z1', p.z]]) o[a] += (v - o[a]) * k; }          // a fast one never gets out of sight
    o.steady = !walk && o.loose < .001 && Math.hypot(o.x - p.x, o.z - p.z) < 4e-4 * this.span; if (o.steady) this.op = still(p);
  }
  // After a walk it may stand there with its back to us: the camera goes round to its face, unless somebody chose their own side.
  front() { if (this.byHand || this.goal) return; const to = HOME.yaw + this.spot.yaw, off = Math.atan2(Math.sin(to - this.view.yaw), Math.cos(to - this.view.yaw)); if (Math.abs(off) > .5) this.goal = { ...this.view, shift: [...this.view.shift], yaw: this.view.yaw + off, slow: true, stroll: 0, from: this.view.yaw }; if (this.calm) this.arrive(1); }
  // Closer or further. Coming closer on the creature, one comes closer to that place on it: it moves to the middle of the picture as it
  // grows, and from then on one turns round it. Beside the creature one simply comes closer. Going back, the look goes back the same way
  // to the middle of the body. One movement of the hand is one place: it is looked for once.
  zoom(k, cx, cy) {
    if (!this.model) return; this.fling = null; if (!this.goal) this.view.zoom = Math.min(this.view.zoom, this.far() * this.follow.k / this.camera().d);          // kept out of the body, it goes on from where it really stands
    const g = this.goal || this.view, from = g.zoom, to = clamp(from * k, .6, 8), now = performance.now(), share = z => Math.max(0, 1 - 1 / z / z); let shift = [...g.shift];
    if (to > from) { const e = this.eyed, P = cx === undefined ? null : now - e?.at < 300 && Math.hypot(cx - e.x, cy - e.y) < 12 ? e.P : this.under(cx, cy); this.eyed = { at: now, x: cx, y: cy, P }; if (P) shift = add(P, V3(sub(shift, P), (from / to) ** 2)); } else if (from > 1) shift = V3(shift, share(to) / share(from));
    this.goal = this.above({ yaw: g.yaw, pitch: g.pitch, zoom: to, shift }); if (this.calm) this.arrive(1); this.still();
  }
  // The place on the creature under this point of the screen, told from the middle of its body: half way through what is met first,
  // so that one can go round a head or a leg. Nothing when there is only air.
  under(cx, cy) {
    const b = this.base, met = []; if (!b) return null; if (this.high?.on) this.actor.pose(0); const { D, eye } = this.ray(cx, cy); for (const m of this.actor.meshes) if (m.kind !== 'hair') pierce(m.e.pos, m.e.tri, eye, D, (t, way) => met.push([t, way])); if (!met.length) return null;
    met.sort((p, q) => p[0] - q[0]); let open = 0, out = met.at(-1)[0]; for (const [t, way] of met) { open += way; if (!open) { out = t; break; } } return sub(add(eye, V3(D, met[0][0] + Math.min((out - met[0][0]) / 2, b.size[0], b.size[2]))), b.centre);
  }
  // How far one may look away from the middle of the body: as far as the creature reaches, so it cannot get lost.
  held(q, k = 1) { const b = this.base, P = this.actor.sight?.rest; if (!b || !P) return q; let o = this.outline; if (o?.P !== P || o.c.some((v, i) => Math.abs(v - b.centre[i]) > 1e-6)) o = this.outline = { P, c: [...b.centre], h: hull(P, b.centre, .05 * Math.hypot(...b.size)) }; return within(q, o.h, k); }
  // The camera stays above the ground: the lower the point it looks at, the less it may look up from below.
  low(v = this.view) { const f = this.floor, b = this.base; return this.back === 'off' || !f || !b ? -1.2 : -Math.asin(clamp((b.centre[1] + v.shift[1] - f.y) * .92 / (b.dist / Math.min(1, v.zoom)), .02, 1)); }
  above(v) { v.pitch = Math.max(v.pitch, this.low(v)); return v; }
  // By hand the look goes over the creature, and the point under the finger stays under it.
  pan(dx, dy) { this.fling = null; const { X, Y, d } = this.camera(), k = 2 * TAN * d / (this.canvas.clientHeight || 1), v = this.goal || this.view; v.shift = this.held(add(v.shift, add(V3(X, -dx * k), V3(Y, dy * k)))); this.above(v); this.still(); }
  // One turns round what one looks at. A look that was pushed off the creature by hand comes back to it on the way: at its first size to
  // the middle of the body, closer up to the nearest place that coming closer could have led to.
  turn(dx, dy) {
    const v = this.view, g = this.goal, at = clamp((g?.slow ? v : g || v).pitch + dy, this.low(g && !g.slow ? g : v), 1.45); this.byHand = true; v.yaw += dx; v.pitch = at; if (g?.slow) this.goal = null; else if (g) { g.yaw = v.yaw; g.pitch = at; }
    const w = this.goal || v, home = this.held(w.shift, 1 - 1 / w.zoom / w.zoom); if (home !== w.shift) { if (this.goal) this.goal.shift = home; else this.goal = { ...v, shift: home }; if (this.calm) this.arrive(1); } this.still();
  }
  // Let go while turning, and it turns on a little, like a globe. A hand that stops first leaves it where it is.
  spin(fast) { if (this.calm || !this.model || Math.abs(fast) < 1.2) return; this.fling = clamp(fast, -5, 5); this.still(); }
  // One step of the camera on its way to where it was sent.
  arrive(q) { const v = this.view, g = this.goal; if (!g) return; const a = 1 / v.zoom, b = 1 / g.zoom, near = Math.abs(a - b) < .002 * b && Math.hypot(...v.shift.map((s, i) => s - g.shift[i])) < .001 && Math.abs(v.yaw - g.yaw) + Math.abs(v.pitch - g.pitch) < .002; if (q >= 1 || near) { Object.assign(v, { yaw: g.yaw, pitch: g.pitch, zoom: g.zoom, shift: [...g.shift] }); this.goal = null; return; } v.zoom = 1 / (a + (b - a) * q); v.shift = v.shift.map((s, i) => s + (g.shift[i] - s) * q); v.yaw += (g.yaw - v.yaw) * q; v.pitch += (g.pitch - v.pitch) * q; }
  // Every picture: the camera moves on, and while the creature walks or dances it keeps all of it in view.
  travel(dt) {
    const go = this.goal; if (go?.stroll >= 0) { const q = go.stroll = Math.min(1, go.stroll + dt / 3); this.view.yaw = go.from + (go.yaw - go.from) * q * q * (3 - 2 * q); if (q >= 1) this.arrive(1); } else if (go) { this.arrive(1 - Math.exp(-dt * (go.slow ? 7 : 13))); this.turnedAt = performance.now(); } if (this.fling) { this.turn(this.fling * dt, 0); this.fling *= Math.exp(-dt * 4.5); if (Math.abs(this.fling) < .05) this.fling = null; } this.operate(dt); this.keepOut(dt); const g = this.glide; if (g) { const q = Math.min(1, (performance.now() - g.at) / 600); this.frameFrom(g.from, g.to, q * q * (3 - 2 * q)); if (q >= 1) this.glide = null; }
    const a = this.change?.at > .5 ? this.other : this.actor, b = this.base, A = this.room(); if (!a.sight || !b) return; const all = area(this.canvas.clientWidth || 1, this.canvas.clientHeight || 1), ax = this.seenFrom(), from = { ...b, centre: this.aim(), at: this.spotted(), dist: this.far() }, dance = this.playing === 'dance'; if (this.playing === 'rest') { if (!this.follow.still) this.follow.step(dt, null, from, ax, A, all); return; }
    this.follow.step(dt, posed(a.sight, a.motion.M), from, ax, A, all, dance);
  }
  // --- Drawing ----------------------------------------------------------------------------------------------------
  dpr() { return Math.min(2, Math.max(1, devicePixelRatio || 1)); }
  lens(W, H) { const c = this.camera(), { lift } = c, a = W / H, focal = H / 2 / TAN; return { ...c, dist: c.d, focal, cx: W / 2, cy: H / 2 - lift * H / 2, lift, tanX: TAN * a, tanY: TAN }; }
  size(k) { const c = this.canvas, w = Math.max(1, Math.round(c.clientWidth * k)), h = Math.max(1, Math.round(c.clientHeight * k)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  paint(over, ctx = this.ctx) {
    const c = ctx.canvas, W = c.width * over, H = c.height * over, cam = this.lens(W, H), s = this.actor.soft; s.size(W, H); for (const _ of s.frame(cam)); const q = this.change; if (q && q.start) { const o = this.other.soft; o.size(W, H); for (const _ of o.frame(cam)); mix(o.rgba, s.rgba, W * H, q.colour); if (over < 2) feather(o.rgba, W, H); this.shown(ctx, cam, over > 1, o); } else { if (over < 2 && s.skin) feather(s.rgba, W, H); this.shown(ctx, cam, over > 1, s); }
  }
  shown(ctx, cam, half, soft = this.actor.soft) { if (this.floor) Object.assign(this.floor, { place: this.spot, unit: this.span }); soft.present(ctx, cam, this.air, this.floor, half, performance.now() / 1000); if (this.glowing) this.halo(ctx, cam); }
  draw(k = this.dpr(), over = 1) { this.drawn = !!this.model; if (this.high?.on && this.model) { this.drawHigh(); return this.ring(); } const t = performance.now(); this.size(k); this.paint(over); this.stats.ms = performance.now() - t; this.stats.scale = k; this.stats.over = over; this.ring(); }
  // How finely to draw. Every fineness remembers what it cost lately; the best one that fits the time is taken.
  // At rest that is the full picture with smooth edges, a dozen times a second; in a turn or a dance it is as fine as speed allows.
  levels() { const top = Math.min(LEVELS[drawn()].scales[0], this.dpr()), list = top < 1.3 ? [[top, 2]] : []; for (const k of [top, ...LEVELS[drawn()].scales]) if (k <= top && !list.some(l => l[0] === k && l[1] === 1)) list.push([k, 1]); return list; }
  choose(budget, least = 0) {
    const now = performance.now(), area = l => (l[0] * l[1]) ** 2, id = l => l.join(), known = this.costs.get(this.level && id(this.level)), list = this.levels(); for (const l of list) { const c = this.costs.get(id(l)), guess = known ? Math.max(4, 5 + (known.ms - 5) * area(l) / area(this.level)) : 4 + 14 * area(l), ms = c && now - c.at < 5000 ? c.ms : c ? Math.min(c.ms, guess) : guess; if (ms <= budget * (this.level && id(l) === id(this.level) ? 1.12 : .9) || l[0] <= least && l[1] < 2) return l; } return list.at(-1);
  }
  spent(l, ms) { const id = l.join(), c = this.costs.get(id); this.costs.set(id, { ms: c ? c.ms + (ms - c.ms) * .25 : ms, at: performance.now() }); }
  // The chosen part is outlined, white inside black, so that it shows on a black, a white and a golden body alike and in every quality.
  // The outline has a sheet of its own over both renderers: the part's triangles as the camera sees them, grown, with the part cut out.
  ring() {
    const lit = this.glowing && !this.change && this.model ? this.actor.lit : null; let c = this.edge;
    if (!lit) { if (c && c.width > 1) c.width = c.height = 1; return; }
    if (!c) { c = this.edge = document.createElement('canvas'); c.className = 'chosen'; c.setAttribute('aria-hidden', 'true'); this.canvas.after(c); this.sheets = [document.createElement('canvas'), document.createElement('canvas')]; this.off.push(() => c.remove()); }
    if (this.high && c.compareDocumentPosition(this.high.canvas) & Node.DOCUMENT_POSITION_FOLLOWING) this.high.canvas.after(c);          // the outline lies on top of both pictures
    const o = this.canvas, px = Math.min(2, this.dpr()), W = Math.max(1, Math.round(o.clientWidth * px)), H = Math.max(1, Math.round(o.clientHeight * px)), [mask, white] = this.sheets;
    c.style.cssText = `position:absolute;pointer-events:none;left:${o.offsetLeft}px;top:${o.offsetTop}px;width:${o.clientWidth}px;height:${o.clientHeight}px;`; for (const s of [c, mask, white]) if (s.width !== W || s.height !== H) { s.width = W; s.height = H; }
    if (this.high?.on) this.actor.pose(0);
    const cam = this.lens(W, H), at = (P, i) => { const x = P[i] - cam.eye[0], y = P[i + 1] - cam.eye[1], z = P[i + 2] - cam.eye[2], w = -(x * cam.Z[0] + y * cam.Z[1] + z * cam.Z[2]), k = cam.focal / w; return w < .05 ? null : [cam.cx + (x * cam.X[0] + y * cam.X[1] + z * cam.X[2]) * k, cam.cy - (x * cam.Y[0] + y * cam.Y[1] + z * cam.Y[2]) * k, k]; };
    // Filled with plain arithmetic: a browser needs half a minute for one path of forty thousand pieces.
    const g = mask.getContext('2d'), w1 = Math.ceil(W / px), h1 = Math.ceil(H / px); if (this.stencil?.width !== w1 || this.stencil.height !== h1) { this.stencil = new ImageData(w1, h1); this.small = Object.assign(document.createElement('canvas'), { width: w1, height: h1 }); } const bits = new Uint32Array(this.stencil.data.buffer); bits.fill(0); let x0 = W, x9 = 0, y0 = H, y9 = 0;
    for (const { m, w } of lit) { if (m.kind === 'hair') continue; const seen = []; for (let t = 0; t < m.tri.length; t += 3) { const i = m.tri[t], j = m.tri[t + 1], k = m.tri[t + 2]; if (w[i] + w[j] + w[k] < 1.5) continue; const a = seen[i] ??= at(m.out, i * 3), b = seen[j] ??= at(m.out, j * 3), d = seen[k] ??= at(m.out, k * 3); if (!a || !b || !d) continue; stamp(bits, w1, h1, a, b, d, px); for (const q of [a, b, d]) { if (q[0] < x0) x0 = q[0]; if (q[0] > x9) x9 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y9) y9 = q[1]; } } }
    this.small.getContext('2d').putImageData(this.stencil, 0, 0); g.clearRect(0, 0, W, H); g.fillStyle = '#000'; g.drawImage(this.small, 0, 0, w1 * px, h1 * px); g.beginPath();
    if (this.glowing.parts.some(p => p === 'eyes' || p === 'all')) for (const { e } of this.actor.eyes) { const a = at(e.at, 0); if (a) { const r = e.r * a[2] * 1.15; x0 = Math.min(x0, a[0] - r); x9 = Math.max(x9, a[0] + r); y0 = Math.min(y0, a[1] - r); y9 = Math.max(y9, a[1] + r); g.moveTo(a[0] + e.r * a[2] * 1.15, a[1]); g.arc(a[0], a[1], e.r * a[2] * 1.15, 0, Math.PI * 2); } } g.fill();
    // Only the piece of the picture around the part is worked on.
    const top = c.getContext('2d'), mid = white.getContext('2d'), rim = Math.ceil(7 * px); top.clearRect(0, 0, W, H); x0 = Math.max(0, Math.floor(x0) - rim); y0 = Math.max(0, Math.floor(y0) - rim); const bw = Math.min(W, Math.ceil(x9) + rim) - x0, bh = Math.min(H, Math.ceil(y9) + rim) - y0; if (bw < 1 || bh < 1) return;
    const grown = (into, by, colour) => { into.globalCompositeOperation = 'source-over'; into.clearRect(x0, y0, bw, bh); for (let n = 0; n < 8; n++) into.drawImage(mask, x0, y0, bw, bh, x0 + Math.cos(n * Math.PI / 4) * by, y0 + Math.sin(n * Math.PI / 4) * by, bw, bh); into.globalCompositeOperation = 'source-in'; into.fillStyle = colour; into.fillRect(x0, y0, bw, bh); into.globalCompositeOperation = 'source-over'; };
    grown(top, 4.6 * px, 'rgba(10,12,6,.85)'); grown(mid, 2.4 * px, '#fff'); top.drawImage(white, x0, y0, bw, bh, x0, y0, bw, bh); top.globalCompositeOperation = 'destination-out'; top.drawImage(mask, x0, y0, bw, bh, x0, y0, bw, bh); top.globalCompositeOperation = 'source-over';
  }
  halo(ctx, cam) { const l = this.actor.lamp; if (!l) return; const p = sub(l.at, cam.eye), w = -dot(p, cam.Z); if (w < .1) return; const W = ctx.canvas.width / (cam.cx * 2), x = (cam.cx + dot(p, cam.X) * cam.focal / w) * W, y = (cam.cy - dot(p, cam.Y) * cam.focal / w) * W, r = clamp(l.r * 2.4, .10, .55) * cam.focal / w * W, k = this.pulse || 0, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,186,110,${.30 * k})`); g.addColorStop(.5, `rgba(255,160,80,${.13 * k})`); g.addColorStop(1, 'rgba(255,150,70,0)'); ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore(); }

  // --- Time -------------------------------------------------------------------------------------------------------------
  touch() { this.touchedAt = performance.now(); if (this.motion && !this.calm) this.motion.settle = false; }
  // The camera moved: draw at once.
  still() { this.turnedAt = performance.now(); this.touch(); this.wake(); }
  wake() { this.job++; clearTimeout(this.rest); if (!this.ticket && !document.hidden && !this.holds) { this.last = 0; this.ticket = requestAnimationFrame(t => this.tick(t)); } }
  // A change that is still under way jumps to its end.
  settle() { const c = this.change; if (!c) return; this.change = null; if (this.glowing && !c.start) { this.actor.dim(); this.glowing = null; } c.end(); [this.actor, this.other] = [this.other, this.actor]; this.other.drop(); this.frameFrom(c.cam[1]); this.grounded(); }
  tick(now) {
    this.ticket = 0; const a = this.actor; if (!a.model) { this.draw(); return; } const turning = performance.now() - this.turnedAt < 170, idle = (performance.now() - this.touchedAt) / 1000, m = this.motion; if (idle > IDLE && this.playing === 'rest' && !this.glowing) m.settle = true; if (this.calm && this.playing === 'rest') m.settle = true;
    const alive = this.change || this.glide || this.goal || this.glowing || m.busy || !this.follow.still || !this.op.steady || this.fling || this.leaving; if (!alive && !turning) { if (performance.now() - this.turnedAt < 200) { this.next(); return; } this.rested(); return; }
    // Breathing needs few pictures but fine ones; steps, dances and a changing shape need about thirty; a turn as many as there can be.
    const brisk = this.change?.start || this.playing !== 'rest' || m.brisk || !this.op.steady || this.goal?.stroll >= 0, frozen = turning && !brisk && !this.high?.on, every = this.high?.on ? turning || brisk ? 0 : 30 : turning ? 0 : brisk ? 27 : 75; if (this.last && now - this.last < every) { this.next(); return; }
    const gap = this.last ? now - this.last : 33, t0 = performance.now(), l = this.level = turning ? this.choose(17) : brisk ? this.choose(28, .75) : this.choose(72, 1); if (this.last && gap < 400) { this.times.push(gap); if (this.times.length > 14) this.times.shift(); this.stats.fps = 1000 / (this.times.reduce((a, b) => a + b) / this.times.length); }
    this.last = now; if (alive || turning) this.travel(Math.min(.12, gap / 1000)); if (alive && !frozen) this.live(Math.min(.12, gap / 1000)); this.stats.pose = performance.now() - t0; this.draw(...l); if (!this.change) this.spent(l, performance.now() - t0); this.next();
  }
  next() { if (!this.ticket) this.ticket = requestAnimationFrame(t => this.tick(t)); }
  live(dt) {
    const a = this.actor, c = this.change; const card = this.high?.on; if (card) a.motion.update(dt); else a.pose(dt); if (this.glowing) { const t = (performance.now() - this.glowing.from) / 1000; this.pulse = Math.min(1, t * 2.5) * (.62 + .38 * Math.sin(t * 3.6 - 1.2)); if (card) this.high.glow(this.glowing.parts, this.pulse); else a.pulse(this.pulse); }
    if (c) { if (!c.ready && c.steps) { const t = performance.now(); while (!c.steps.next().done && performance.now() - t < 20); } if (!c.ready) { /* not yet */ } else if (!c.start) { c.start = performance.now(); this.actor.dim(); this.glowing = null; this.other.pose(0); c.shape(); } else { this.other.pose(dt); c.at = Math.min(1, (performance.now() - c.start) / 1000 / (this.calm ? .3 : c.time)); c.shape(); const k = c.at * c.at * (3 - 2 * c.at); this.frameFrom(c.cam[0], c.cam[1], k); if (c.at >= 1) this.settle(); } }
    this.stride(); if (this.model && !this.high?.on) shadowOf(this.change?.at > .5 ? this.other : this.actor, this.floor, this.spot);
  }
  // Everything has come to rest: one clean picture at once, then the same one with smooth edges, made in short slices so the page never freezes.
  rested() {
    cancelAnimationFrame(this.ticket); this.ticket = 0; clearTimeout(this.rest); const job = ++this.job; this.draw(this.dpr()); if (!this.model || this.high?.on) return; const t0 = performance.now(), c = this.canvas, W = c.width * 2, H = c.height * 2, cam = this.lens(W, H), soft = this.actor.soft; let work = 0; if (this.dpr() >= 1.75 || W * H > 1.5e7) { this.stats.sharp = this.stats.ms; return; }          // a dense phone screen needs no smoothing
    this.rest = setTimeout(() => { if (job !== this.job) return; soft.size(W, H); const steps = soft.frame(cam, 22), next = () => { if (job !== this.job) return; const t = performance.now(), done = steps.next().done; if (done) this.shown(this.ctx, cam, true); work += performance.now() - t; if (done) { this.stats.sharp = work; this.stats.wait = performance.now() - t0; } else setTimeout(next, 0); }; next(); }, 30);
  }

  // --- Hands and eyes -----------------------------------------------------------------------------------------------------
  // The creature looks where the cursor is, as if the cursor hung in the air between it and you.
  notice(cx, cy) {
    if (!this.model || this.calm) return; const m = this.motion, h = m.heads[0]; if (h === undefined) return; const { D, eye } = this.ray(cx, cy), at = add(eye, V3(D, this.camera().d * .62)), v = sub(at, m.P[h]), yaw = Math.atan2(v[0], v[2]), side = Math.abs(yaw), keen = side < 1.9 ? 1 : side < 2.6 ? (2.6 - side) / .7 : 0; this.touch(); m.gaze(clamp(yaw, -1.1, 1.1) * keen, Math.atan2(v[1], Math.hypot(v[0], v[2])) * keen); if (!this.ticket) this.wake();
  }
  listen() {
    const c = this.canvas, on = (t, e, f, o) => { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)); }, fingers = new Map(); let travel = 0, gap = 0, swing = null; c.style.touchAction = 'none';
    const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, middle = () => { const [a, b] = [...fingers.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    on(c, 'pointerdown', e => { c.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); this.fling = swing = null; if (fingers.size === 1) travel = 0; else gap = spread(); });
    on(c, 'pointermove', e => { const p = fingers.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') this.notice(e.clientX, e.clientY); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1], was = fingers.size > 1 && middle(); fingers.set(e.pointerId, [e.clientX, e.clientY]); travel += Math.abs(dx) + Math.abs(dy); if (!this.model) return; if (fingers.size > 1) { const g = spread(), m = middle(); if (gap > 8 && g > 8) this.zoom(g / gap, ...m); this.pan(m[0] - was[0], m[1] - was[1]); gap = g; travel += 99; swing = null; return; } if (travel < 4) return; if (e.shiftKey || e.buttons === 2 || e.buttons === 4) this.pan(dx, dy); else { this.turn(-dx * .0085, dy * .0075); const per = -dx * 8.5 / Math.max(4, e.timeStamp - (swing?.at ?? e.timeStamp - 16)); swing = { at: e.timeStamp, fast: swing ? (swing.fast + per) / 2 : per }; } });
    const up = e => { if (!fingers.delete(e.pointerId)) return; gap = 0; if (e.type === 'pointerup' && travel >= 6 && !fingers.size && swing && e.timeStamp - swing.at < 80) this.spin(swing.fast); swing = null; if (e.type === 'pointerup' && travel < 6 && !fingers.size && this.model) { if (this.high?.on) this.actor.pose(0); const part = this.partAt(e.clientX, e.clientY); if (!part) return; this.poke(e.clientX, part); this.onPart?.(part, { x: e.clientX, y: e.clientY, worn: this.onWorn }); } }; on(c, 'pointerup', up); on(c, 'pointercancel', up); on(c, 'contextmenu', e => e.preventDefault());
    on(c, 'wheel', e => { e.preventDefault(); if (this.model) this.zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -240, 240) * .0018), e.clientX, e.clientY); }, { passive: false }); on(c, 'dblclick', () => this.reset());
    on(c, 'keydown', e => { const k = { ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (k) this.turn(...k); else if (e.key === '+' || e.key === '=') this.zoom(1.2); else if (e.key === '-') this.zoom(1 / 1.2); else if (e.key === '0') this.reset(); else return; e.preventDefault(); });
    on(c, 'contextrestored', () => { this.job++; this.model ? (this.touch(), this.wake()) : this.draw(); });
    on(document, 'visibilitychange', () => { if (document.hidden) this.stop(); else if (this.model) { this.touch(); this.wake(); } });
    if (window.ResizeObserver) { const o = new ResizeObserver(() => { this.lay(); this.refit(); if (this.model) this.still(); }); o.observe(c); this.off.push(() => o.disconnect()); }
  }
  poke(cx, part = null) { this.tell('poke', { part, strength: 1 }); if (this.calm || !this.model) return; const r = this.canvas.getBoundingClientRect(), s = (cx - r.left) / r.width * 2 - 1 - 0, m = this.motion; m.poke(s * Math.cos(this.view.yaw - this.spot.yaw) >= 0 ? 1 : -1); this.touch(); this.wake(); }
  ray(cx, cy) { const r = this.canvas.getBoundingClientRect(), { X, Y, Z, eye, lift } = this.camera(), a = r.width / r.height, x = ((cx - r.left) / r.width * 2 - 1) * TAN * a, y = (1 - (cy - r.top) / r.height * 2) * TAN - TAN * lift; return { eye, D: unit(add(add(V3(X, x), V3(Y, y)), V3(Z, -1))) }; }
  // Which part of the creature is under this point of the screen.
  partAt(cx, cy) {
    const { D, eye } = this.ray(cx, cy); let best = Infinity, name = null; this.onWorn = false;      // whether the finger met something worn: clothes, a hat, a bag
    for (const m of this.actor.meshes) if (m.kind !== 'hair') pierce(m.e.pos, m.e.tri, eye, D, (w, _, i) => { if (w < best) { best = w; this.onWorn = /^(clothes|worn)_/.test(m.e.name || m.name || ''); name = partOf(m.e, i); } });
    for (const { e } of this.actor.eyes) { const o = sub(eye, e.at), b = dot(o, D), q = b * b - dot(o, o) + e.r * e.r * 1.6; if (q > 0 && -b - Math.sqrt(q) < best + e.r) { best = -b - Math.sqrt(q); name = 'eyes'; this.onWorn = false; } } return name;
  }
}
// Where a ray meets a mesh: how far along it, from which side (1 from the front of a triangle, -1 from its back), and the triangle's first corner.
function pierce(pos, tri, eye, D, met) {
  for (let t = 0; t < tri.length; t += 3) { const i = tri[t] * 3, j = tri[t + 1] * 3, k = tri[t + 2] * 3, ax = pos[j] - pos[i], ay = pos[j + 1] - pos[i + 1], az = pos[j + 2] - pos[i + 2], bx = pos[k] - pos[i], by = pos[k + 1] - pos[i + 1], bz = pos[k + 2] - pos[i + 2], px = D[1] * bz - D[2] * by, py = D[2] * bx - D[0] * bz, pz = D[0] * by - D[1] * bx, det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-12) continue; const tx = eye[0] - pos[i], ty = eye[1] - pos[i + 1], tz = eye[2] - pos[i + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (D[0] * qx + D[1] * qy + D[2] * qz) / det; if (v < 0 || u + v > 1) continue; const w = (bx * qx + by * qy + bz * qz) / det; if (w > 0) met(w, det > 0 ? 1 : -1, tri[t]); }
}
// How far a creature reaches as it stands at rest, taken right after it is loaded, before it moves.
// Somebody who flies needs room for the whole stroke of the wings, and the ground below stays in the picture.
function beats(model, c) { const mo = new Motion(model), all = [...c.rest]; for (let i = 0; i < 10; i++) { mo.update(.06); all.push(...posed(c, mo.M)); } all.push(0, mo.ground + .1 * mo.U, 0); return Float32Array.from(all); }
function sighted(actor) {
  const m = actor.model, c = actor.sight = m.corners ? { ...m.corners } : corners(m); c.rest = Float32Array.from(posed(c, actor.motion.M)); if (actor.motion.flies) c.rest = beats(m, c); return actor;
}
// The creature's shadow on the ground, drawn into a tiny soft picture; again for every step it takes.
function shadowOf(actor, f = null, spot = null) {
  const size = f?.size || LEVELS[drawn()].shadow.size, fine = size / 96, S = [.45, .30], sets = actor.meshes.filter(m => m.kind !== 'hair').map(m => m.e.pos); let n = 0; for (const p of sets) n += p.length / 3; const step = 3 * (f ? Math.max(1, Math.round(n / 9000 / fine / fine)) : 1);
  if (!f) { const y = actor.motion?.ground ?? Math.min(0, actor.model.box?.min?.[1] ?? 0); let x0 = 9e9, x1 = -9e9, z0 = 9e9, z1 = -9e9; for (const p of sets) for (let i = 0; i < p.length; i += 9) { const h = p[i + 1] - y, x = p[i] - h * S[0], z = p[i + 2] - h * S[1]; x0 = Math.min(x0, x, p[i]); x1 = Math.max(x1, x, p[i]); z0 = Math.min(z0, z, p[i + 2]); z1 = Math.max(z1, z, p[i + 2]); } f = { size, data: new Float32Array(size * size), a: new Float32Array(size * size), b: new Float32Array(size * size), far: LEVELS[drawn()].shadow.soft ? new Float32Array(size * size) : null, top: actor.model.box?.max?.[1] || 1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, y, reach: Math.max(x1 - x0, z1 - z0) / 2 * 1.35 || 1 }; }
  const sun = spot ? toOwn(spot, [S[0], 0, S[1]], 0) : [S[0], 0, S[1]], { a, b, far, x, z, y, reach } = f, high = (f.top - y) * .42, k = size / 4 / reach, put = (t, px, pz, w) => { const u = ((px - x) * k + size / 2) | 0, v = ((pz - z) * k + size / 2) | 0; if (u >= 0 && v >= 0 && u < size && v < size) t[v * size + u] += w; }; a.fill(0); b.fill(0); far?.fill(0);
  for (const p of sets) for (let i = 0; i < p.length; i += step) { const h = p[i + 1] - y; put(far && h > high ? far : a, p[i] - h * sun[0], p[i + 2] - h * sun[2], 1); if (h < .16) put(b, p[i], p[i + 2], (1 - h / .16) * 1.2); }
  const under = trodden(tread(actor.motion), f.under ||= new Float32Array(size * size), size, x, z, reach * 4); for (const [t, r, n] of [[a, Math.round(2 * fine), 3], [b, Math.round(fine), 3], ...(far ? [[far, Math.round(4.5 * fine), 3]] : [])]) { for (let i = 0; i < t.length; i++) if (t[i] > 1) t[i] = 1; for (let q = 0; q < n; q++) blur(t, size, r); } for (let i = 0; i < a.length; i++) f.data[i] = Math.min(1, (far ? Math.min(1, a[i] + far[i]) : a[i]) * .62 + b[i] * .85 + under[i] * .9); return f;
}
const LINE = new Float32Array(256);
// Colours of the painted skin, hair, horns, wings and eyes, gathered by hue. Bright and common ones win over grey and rare ones.
function coloursOf(m) {
  const G = 1 / 2.2, bins = new Map(), add = (r, g, b, w) => { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), c = hi - lo; let h = 12; if (c > .10) h = Math.round((hi === r ? ((g - b) / c + 6) % 6 : hi === g ? (b - r) / c + 2 : (r - g) / c + 4) * 2) % 12; const o = bins.get(h) || bins.set(h, [0, 0, 0, 0]).get(h), k = w * (.05 + c) * (.2 + hi); o[0] += r * k; o[1] += g * k; o[2] += b * k; o[3] += k; };
  const { color, size } = m.map, step = Math.max(1, Math.round(size / 90)), wide = color.length / size / size; for (let y = 0; y < size; y += step) for (let x = 0; x < size; x += step) { const i = (y * size + x) * wide; if (color[i] + color[i + 1] + color[i + 2] > 6) add(color[i] / 255, color[i + 1] / 255, color[i + 2] / 255, 1); }
  for (const e of m.extras || []) if (e.color) { const n = e.color.length / 3, s = Math.max(1, Math.round(n / 300)); for (let i = 0; i < n; i += s) add(...[0, 1, 2].map(k => Math.pow(Math.min(1, e.color[i * 3 + k]), G)), 2); } if (m.eye?.iris) add(...m.eye.iris.map(v => Math.pow(Math.min(1, v), G)), 40);
  const list = [...bins.values()].sort((a, b) => b[3] - a[3]).map(([r, g, b, w]) => [r / w, g / w, b / w]); if (m.glow) list.unshift(m.glow.map(v => Math.pow(v, 1 / 1.4)));          // fire is the colour one remembers
  return list.slice(0, 5);
}
function blur(f, n, r) { const t = LINE, w = 1 / (2 * r + 1); for (const [s, d] of [[1, n], [n, 1]]) for (let l = 0; l < n; l++) { const o = l * d; let q = 0; for (let j = 0; j <= r; j++) q += f[o + j * s]; for (let i = 0; i < n; i++) { t[i] = q * w; if (i + r + 1 < n) q += f[o + (i + r + 1) * s]; if (i - r >= 0) q -= f[o + (i - r) * s]; } for (let i = 0; i < n; i++) f[o + i * s] = t[i]; } }
