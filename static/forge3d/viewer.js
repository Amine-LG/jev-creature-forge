// Shows one creature and lets it live: it breathes, walks, dances, looks at the cursor and changes shape in full view.
// soft.js draws it with plain arithmetic, so it needs no graphics card and no WebGL. Draws only while something moves:
// a little coarser then, and one sharp, still picture as soon as everything has come to rest.
import { Soft } from './soft.js';
import { known, prepare } from './habitat.js';
import { LEVELS, current, use } from './quality.js';
import { Actor, Change, partOf } from './actor.js';
import { feather, mix } from './morph.js';
import { mannerOf } from './motion.js';
const PLAIN = { high: [.16, .15, .13], low: [.34, .31, .27], ground: [.38, .34, .28] };          // for the blink of an eye before the first scenery is there
const V3 = (a, k) => a.map(v => v * k), add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => V3(a, 1 / (Math.hypot(...a) || 1)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HOME = { yaw: .66, pitch: .13, zoom: 1 }, TAN = Math.tan(13 * Math.PI / 180), IDLE = 16, LONG = 150;      // seconds: breathing after the last touch, and a walk or dance nobody watches

export class Viewer {
  constructor(canvas, { onPart = null } = {}) {
    this.canvas = canvas; this.onPart = onPart; this.view = { ...HOME, shift: [0, 0] }; this.stats = { fps: 0, ms: 0, sharp: 0, scale: 1 }; this.level = null; this.costs = new Map(); this.ears = new Map(); this.back = 'full'; this.off = []; this.times = []; this.air = PLAIN; this.job = 0; this.playing = 'rest'; this.turnedAt = -1e9; this.touchedAt = 0; this.last = 0; this.calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.ctx = canvas.getContext('2d'); if (!this.ctx) throw new Error('This browser cannot draw pictures. Please try another one.');
    this.actor = new Actor(new Soft()); this.other = new Actor(new Soft()); this.listen(); this.draw(); this.stand('studio');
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
  show(model) { this.settle(); this.glowing = null; this.actor.load(model); this.hear(); this.begin(this.motion); this.floor = shadowOf(this.actor); this.stand(model.habitat ?? this.habitat); this.view = { ...HOME, shift: [0, 0] }; this.fit(); this.touch(); if (this.calm) this.motion.settle = true; this.wake(); this.tell('grown'); if (this.high) { this.waiting = this.glide = null; this.cover(false); this.lift3d(model); } this.refine(); }
  // An edit: the creature stays, colours cross over and a new shape grows out of the old one.
  update(model) {
    if (this.high?.on && this.model && model !== this.newest()) return this.exchange(model);
    if (!this.model) return this.show(model); this.settle(); if (model === this.model) this.glow(null); if (model === this.model) { this.touch(); this.wake(); return; } const next = this.other.load(model); this.hear(); const old = this.actor, a = old.motion, b = next.motion; for (const k of ['t', 'phase', 'travel', 'beat', 'air', 'mode', 'settle', 'blinkAt', 'flickAt', 'wavelet', 'last', 'speed', 'wary', 'poise']) b[k] = a[k]; Object.assign(b.w, a.w); Object.assign(b.look, a.look); b.glance = a.glance; if (a.legs.length === b.legs.length) b.legs.forEach((g, i) => { const o = a.legs[i]; g.x = g.home[0] + o.x - o.home[0]; g.z = g.home[2] + o.z - o.home[2]; g.down = o.down; g.from = o.from && [g.home[0] + o.from[0] - o.home[0], g.home[2] + o.from[1] - o.home[2]]; g.step = o.step && { a: o.step.a, from: [g.x, g.z] }; });
    next.pose(0); next.soft.world = old.soft.world; this.change = new Change(old, next); this.match(this.change); this.change.cam = [this.framing(), this.fit(model)]; this.frameFrom(this.change.cam[0]); this.stand(model.habitat ?? this.habitat); this.touch(); this.wake(); this.refine();
  }
  // The corners of both shapes are matched in a worker while the old creature goes on living; without one, between two pictures.
  match(c) {
    if (!c.plan.length) { c.ready = true; return; } const here = () => { c.steps = c.prepare(); }; try { this.matcher ||= new Worker(new URL('./morph.worker.js', import.meta.url), { type: 'module' }); } catch { return here(); }
    this.matcher.onerror = () => { this.matcher = null; if (!c.ready) here(); }; this.matcher.onmessage = ({ data }) => { if (this.change !== c || c.ready) return; data.error ? here() : c.take(data.found); }; this.matcher.postMessage({ job: c.job() });
  }
  // A soft light on these parts while the answer to an edit is awaited.
  glow(parts) { if (!this.model) return; if (!parts || !parts.length) { if (!this.glowing) return; this.high?.glow(null); this.actor.dim(); this.glowing = null; this.touch(); this.wake(); return; } this.settle(); this.actor.light([].concat(parts)); this.glowing = { from: performance.now(), parts: [].concat(parts) }; this.touch(); this.wake(); }
  play(mode, { style } = {}) { this.playing = ['walk', 'dance'].includes(mode) ? mode : 'rest'; this.style = style; this.begin(this.motion); if (this.change) this.begin(this.other.motion); this.touch(); this.wake(); }
  // How finely everything is made and drawn. The creature is built again from the same description, never judged again;
  // the old picture stays until the new one is ready. Resolves when it is on screen.
  quality(level) {
    if (!LEVELS[level]) return Promise.resolve(current()); use(level); this.costs.clear(); this.level = null; const place = this.back === 'full' ? this.habitat : 'studio';
    if (LEVELS[level].renderer !== 'webgl') this.ground(); this.job++;
    return prepare(place).then(() => { this.job++; this.model ? this.wake() : this.draw(); return this.refine(); }).then(() => current());
  }
  // A creature that was built in another quality is built again, once nothing else is being built.
  async refine() {
    const m = this.newest(), level = current(); if (!m?.phenotype || (m.level || 'light') === level || this.refining === level + m.key) return; this.refining = level + m.key;
    try { const { make, busy } = await import('./maker.js'); while (busy()) { await new Promise(r => setTimeout(r, 300)); if (this.stale(m, level)) return; } if (this.stale(m, level)) return; const finer = await make(m.phenotype, { level }); if (!this.stale(m, level)) { finer.habitat = this.habitat; if (LEVELS[level].renderer === 'webgl') await this.lift3d(finer); else this.update(finer); } }
    catch (e) { if (e.name !== 'AbortError') console.warn(e); } finally { this.refining = null; }
  }
  // --- High ---------------------------------------------------------------------------------------------------------------
  // The graphics card draws on its own canvas over this one, and only once everything is ready; until then the old picture stays.
  // Whatever goes wrong there ends in Medium, with one plain sentence for the page: on('quality', { level, text }).
  async lift3d(model) {
    const mine = this.lifting = {}, gone = () => this.lifting !== mine || LEVELS[current()].renderer !== 'webgl'; if (!model.skin?.deep) return;
    try {
      if (!this.high) { const { High } = await import('./high/index.js'); if (gone()) return; const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'position:absolute;pointer-events:none;opacity:0;transition:opacity .45s;'; this.canvas.after(c); try { this.high = new High(c, { lost: text => this.fallen(text) }); } catch (e) { c.remove(); throw e; } this.high.on = false; this.lay(); }
      const h = this.high; h.mode = this.back; h.habitat = this.habitat; this.framed(); if (!await h.load(model, model.phenotype) || gone()) return; if (!h.checked) { h.checked = true; h.size_((this.canvas.clientWidth || 1) * this.grain(), (this.canvas.clientHeight || 1) * this.grain()); if (!h.check(this.lens(h.canvas.width, h.canvas.height))) throw new Error('High stayed black on this computer.'); if (gone()) return; } this.waiting = null; if (this.model !== model) { const from = this.framing(); this.adopt(model); this.fit(model); if (h.on) { this.glide = { from, to: this.framing(), at: performance.now() }; this.frameFrom(from); } } if (h.on && h.old) this.cross(h.old); h.old = null; h.on = true; this.costs.clear(); this.level = null; this.fine = 0; this.job++; this.touch(); this.draw(); this.cover(true); this.wake();
    } catch (e) { if (gone()) return; console.warn(e); this.fallen(/High|3D/.test(e.message) ? e.message + ' Medium is on instead.' : 'High did not start on this computer. Medium is on instead.'); }
  }
  // The finer model takes the place of the one on stage without a visible change: the same pose, the same moment.
  adopt(model) { this.settle(); const a = this.actor.motion, next = this.other.load(model), b = next.motion; this.carry(a, b); [this.actor, this.other] = [next, this.actor]; this.other.drop(); this.hear(); this.floor = shadowOf(this.actor); }
  carry(a, b) { if (!a) return; for (const k of ['t', 'phase', 'travel', 'beat', 'air', 'mode', 'settle', 'blinkAt', 'flickAt', 'wavelet', 'last', 'speed', 'wary', 'poise', 'score', 'dance', 'start']) if (k in a) b[k] = a[k]; Object.assign(b.w, a.w); Object.assign(b.look, a.look); b.glance = a.glance; }
  // An edit in High: the new creature is made ready behind the old one, then the two cross over.
  exchange(model) { this.glow(null); this.waiting = model; this.stand(model.habitat ?? this.habitat); this.touch(); this.wake(); return model.skin?.deep ? this.lift3d(model) : this.refine(); }
  cross(still) { const o = this.high.canvas; still.style.cssText = o.style.cssText + 'opacity:1;transition:opacity .6s;'; o.after(still); requestAnimationFrame(() => requestAnimationFrame(() => { still.style.opacity = 0; })); setTimeout(() => still.remove(), 900); }
  cover(on) { const h = this.high; if (!h) return; h.on = on; h.canvas.style.opacity = on ? 1 : 0; clearTimeout(this.veiled); if (on) this.veiled = setTimeout(() => { if (this.high?.on) this.canvas.style.opacity = 0; }, 500); else this.canvas.style.opacity = ''; }
  lay() { const c = this.canvas, h = this.high?.canvas; if (!h) return; Object.assign(h.style, { left: c.offsetLeft + 'px', top: c.offsetTop + 'px', width: c.clientWidth + 'px', height: c.clientHeight + 'px' }); }
  ground() { this.lifting = null; const late = this.waiting; this.waiting = this.glide = null; if (late) queueMicrotask(() => this.update(late)); const h = this.high; this.canvas.style.opacity = ''; if (!h) return; this.high = null; h.canvas.style.opacity = 0; if (this.model) shadowOf(this.actor, this.floor); setTimeout(() => { h.dispose(); h.canvas.remove(); }, 480); }
  fallen(text) { if (LEVELS[current()].renderer !== 'webgl') return; this.ground(); use('medium'); this.tell('quality', { level: 'medium', text }); this.job++; if (this.model) { this.actor.pose(0); this.wake(); } this.refine(); }
  framed() { const w = this.actor.soft.window, c = this.canvas; this.high?.pane(this.back === 'full' && w ? w : null, c.clientWidth || 1, c.clientHeight || 1); }
  // How finely the card draws: as fine as the screen, and one step coarser when the pictures come too slowly.
  grain() { const list = LEVELS.high.scales.filter(k => k <= this.dpr() + .01), top = list.length ? list : [1]; const n = this.times.length; if (n > 12 && performance.now() - (this.grainAt || 0) > 1500) { const ms = this.times.reduce((a, b) => a + b) / n; if (ms > 30 && this.fine < top.length + 1) { this.fine++; this.grainAt = performance.now(); this.times.length = 0; } } return [...top, .8, .64][Math.min(this.fine || 0, top.length + 1)]; }
  drawHigh(k = this.grain()) { const h = this.high, c = this.canvas, m = this.motion, W = (c.clientWidth || 1) * k, H = (c.clientHeight || 1) * k, t = performance.now(); h.size_(W, H); const g = this.glide; if (g) { const q = Math.min(1, (t - g.at) / 700); this.frameFrom(g.from, g.to, q * q * (3 - 2 * q)); if (q >= 1) this.glide = null; } h.pose(m.M, { look: m.look, lids: m.lids, travel: m.travel }); h.frame(this.lens(h.canvas.width, h.canvas.height), t / 1000); this.stats.ms = performance.now() - t; this.stats.scale = k; this.stats.over = 1; this.stats.calls = h.stats.calls; this.stats.triangles = h.stats.triangles; }
  stale(m, level) { return current() !== level || this.newest() !== m; }
  newest() { return this.waiting || (this.change ? this.other.model : this.model); }
  // full: the living place. simple: a clean studio. off: the creature alone; a saved picture is then see-through.
  background(mode) { this.back = mode === 'simple' || mode === 'off' ? mode : 'full'; for (const a of [this.actor, this.other]) a.soft.background(this.back); this.stand(this.habitat); this.job++; if (this.high) { this.framed(); this.high.background(this.back).then(() => { this.touch(); this.wake(); }); } if (this.model) { this.touch(); this.wake(); } else this.draw(); }
  // A window for the scenery, in pixels of the page: { x, y, w, h, radius, spill: { x, y, rx, ry }, air: { top, bottom } }, or null for the whole
  // picture. air: how much room stays free above and below the creature.
  pane(shape) {
    const w = shape && { ...shape, wide: this.canvas.clientWidth || 1 }, air = JSON.stringify(shape?.air || null), again = air !== JSON.stringify(this.margin || null); this.margin = shape?.air || null; for (const a of [this.actor, this.other]) a.soft.window = w || null; this.lay(); this.framed();
    if (again && this.model) { this.fit(); if (this.change) this.change.cam = [this.framing(), this.fit(this.other.model)]; } this.job++; if (this.model) { this.touch(); this.wake(); } else this.draw();
  }
  // The creature's own colours for the page: the brightest and most typical first, as shares of red, green and blue on screen.
  palette() { return this.model ? this.model.palette ||= coloursOf(this.model) : []; }
  // Another place to stand in. The creature is not built again.
  place(habitat) { this.stand(habitat); if (this.model) { this.touch(); this.wake(); } else this.draw(); }
  // The scenery is made in small slices; until it is there the old place stays.
  stand(habitat) { const h = this.habitat = known(habitat) ? habitat : 'studio', light = () => { for (const a of [this.actor, this.other]) a.soft.place(h); }; light(); if (this.high && this.high.habitat !== h) this.high.place(h).then(() => { this.touch(); this.wake(); }); this.actor.soft.place(h).then(() => { if (this.habitat !== h || this.air === h) return; light(); this.air = h; this.job++; this.model ? this.wake() : this.draw(); }); }
  leave() { this.cover(false); this.lifting = this.waiting = this.glide = null; this.settle(); this.actor.drop(); this.other.drop(); this.glowing = null; this.stop(); this.draw(); }
  reset() { Object.assign(this.view, HOME, { shift: [0, 0] }); this.still(); }
  // A picture to keep, drawn beside the screen: as it is seen now, or framed for another size. Without a background it is see-through.
  picture({ width, height } = {}) {
    this.job++; const c = this.canvas, own = document.createElement('canvas'), keep = this.framing(), view = this.view; if (!width) { const k = this.dpr(); own.width = Math.max(1, Math.round(c.clientWidth * k)); own.height = Math.max(1, Math.round(c.clientHeight * k)); } else { own.width = width; own.height = height ||= width; this.view = { ...HOME, shift: [0, 0] }; this.fit(this.model, width, height, 0); }
    if (this.high?.on) return this.portrait(own, () => { this.frameFrom(keep); this.view = view; this.wake(); });
    const all = [this.actor.soft, this.other.soft]; for (const s of all) s.solid = true; try { this.paint(2, own.getContext('2d')); } finally { for (const s of all) s.solid = false; this.frameFrom(keep); this.view = view; this.wake(); }
    return new Promise((yes, no) => own.toBlob(b => b ? yes(b) : no(new Error('The picture could not be saved.')), 'image/png'));
  }
  // The same picture from the graphics card; in Simple a plain studio stands behind it, in Off nothing does.
  portrait(own, after) { const m = this.motion, h = this.high, ctx = own.getContext('2d'), cam = this.lens(own.width, own.height); try { h.pose(m.M, { look: m.look, lids: m.lids, travel: m.travel }); if (this.back === 'simple') { const s = this.actor.soft; s.backdrop(s.back, { ...cam, lift: cam.lift || 0 }, PLAIN, { ...this.floor, data: new Float32Array(this.floor.data.length) }); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(s.back, 0, 0, own.width, own.height); } ctx.drawImage(h.picture({ width: own.width, height: own.height, transparent: this.back !== 'full', cam, time: performance.now() / 1000 }), 0, 0); } finally { after(); } return new Promise((yes, no) => own.toBlob(b => b ? yes(b) : no(new Error('The picture could not be saved.')), 'image/png')); }
  // Where the ground meets the feet: 0 at the top of the picture, 1 at the bottom.
  horizon() { const c = this.camera(), H = this.canvas.clientHeight || 1, f = this.floor, p = sub([f?.x ?? 0, f?.y ?? 0, f?.z ?? 0], c.eye), w = -dot(p, c.Z); return w < .01 ? 1 : clamp(.5 - (this.lift || 0) / 2 - dot(p, c.Y) / w / TAN / 2, 0, 1); }
  dispose() { this.off.forEach(f => f()); this.stop(); this.lifting = null; this.high?.dispose(); this.high?.canvas.remove(); this.high = null; this.matcher?.terminate(); this.actor.drop(); this.other.drop(); }
  stop() { this.job++; clearTimeout(this.rest); cancelAnimationFrame(this.ticket); this.ticket = 0; }
  // --- Camera -----------------------------------------------------------------------------------------------------
  // Near enough to fill the view, far enough that no side ever leaves it while turning.
  fit(m = this.model, w = 0, h = 0, room = 118) {
    if (!m) return this.framing(); const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9], pts = []; for (const { pos } of [m.skin, ...(m.extras || []), ...(m.hair ? [m.hair] : [])]) for (let i = 0; i < pos.length; i += 3 * 41) { const p = [pos[i], pos[i + 1], pos[i + 2]]; pts.push(p); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
    this.centre = lo.map((v, k) => (v + hi[k]) / 2); const W = w || this.canvas.clientWidth || 1, H = h || this.canvas.clientHeight || 1, a = W / H, own = room && this.margin, top = own ? (own.top || 0) / H : W < 560 && room ? 64 / H : .05, bottom = own ? (own.bottom || 0) / H : room ? clamp(room / H, .10, .24) : .05, tall = TAN * (1 - top - bottom) * .95, wide = TAN * a * (own?.wide || .92); this.lift = (bottom - top); const { yaw, pitch } = HOME, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); let d = 1;
    // The first view fills the free space: step back until it fits, then level it, and again.
    for (let go = 0; go < 5; go++) { const flat = pts.map(p => { const x = p[0] - this.centre[0], y = p[1] - this.centre[1], z = p[2] - this.centre[2], f = x * sy + z * cy; return [x * cy - z * sy, y * cp - f * sp, f * cp + y * sp]; }); d = 0; for (const [x, y, near] of flat) d = Math.max(d, Math.abs(x) / wide + near, Math.abs(y) / tall + near); let a0 = 9, a1 = -9, b0 = 9, b1 = -9; for (const [x, y, near] of flat) { const q = y / (d - near), r = x / (d - near); a0 = Math.min(a0, q); a1 = Math.max(a1, q); b0 = Math.min(b0, r); b1 = Math.max(b1, r); } this.centre[1] += (a0 + a1) / 2 * d; const side = (b0 + b1) / 2 * d; this.centre[0] += cy * side; this.centre[2] -= sy * side; } this.dist = d; return this.framing();
  }
  framing() { return { centre: [...(this.centre || [0, .5, 0])], dist: this.dist || 5, lift: this.lift || 0 }; }
  frameFrom(a, b = a, k = 0) { this.centre = a.centre.map((v, i) => v + (b.centre[i] - v) * k); this.dist = a.dist + (b.dist - a.dist) * k; this.lift = a.lift + (b.lift - a.lift) * k; }
  camera() { const { yaw, pitch, zoom, shift } = this.view, d = (this.dist || 5) * (this.roomy || 1) / zoom, cp = Math.cos(pitch), Z = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp], X = [Math.cos(yaw), 0, -Math.sin(yaw)], Y = cross(Z, X), at = add(add(this.centre || [0, .5, 0], [0, this.raised || 0, 0]), add(V3(X, shift[0]), V3(Y, shift[1]))), eye = add(at, V3(Z, d)); return { X, Y, Z, eye, d }; }
  // --- Drawing ----------------------------------------------------------------------------------------------------
  dpr() { return Math.min(2, Math.max(1, devicePixelRatio || 1)); }
  lens(W, H) { const c = this.camera(), lift = this.lift || 0, a = W / H, focal = H / 2 / TAN; return { ...c, dist: c.d, focal, cx: W / 2, cy: H / 2 - lift * H / 2, lift, tanX: TAN * a, tanY: TAN }; }
  size(k) { const c = this.canvas, w = Math.max(1, Math.round(c.clientWidth * k)), h = Math.max(1, Math.round(c.clientHeight * k)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  paint(over, ctx = this.ctx) {
    const c = ctx.canvas, W = c.width * over, H = c.height * over, cam = this.lens(W, H), s = this.actor.soft; s.size(W, H); for (const _ of s.frame(cam)); const q = this.change; if (q && q.start) { const o = this.other.soft; o.size(W, H); for (const _ of o.frame(cam)); mix(o.rgba, s.rgba, W * H, q.colour); if (over < 2) feather(o.rgba, W, H); this.shown(ctx, cam, over > 1, o); } else { if (over < 2 && s.skin) feather(s.rgba, W, H); this.shown(ctx, cam, over > 1, s); }
  }
  shown(ctx, cam, half, soft = this.actor.soft) { if (this.floor) this.floor.travel = this.motion?.travel || 0; soft.present(ctx, cam, this.air, this.floor, half, performance.now() / 1000); if (this.glowing) this.halo(ctx, cam); }
  draw(k = this.dpr(), over = 1) { if (this.high?.on && this.model) return this.drawHigh(); const t = performance.now(); this.size(k); this.paint(over); this.stats.ms = performance.now() - t; this.stats.scale = k; this.stats.over = over; }
  // How finely to draw. Every fineness remembers what it cost lately; the best one that fits the time is taken.
  // At rest that is the full picture with smooth edges, a dozen times a second; in a turn or a dance it is as fine as speed allows.
  levels() { const top = Math.min(LEVELS[current()].scales[0], this.dpr()), list = top < 1.3 ? [[top, 2]] : []; for (const k of [top, ...LEVELS[current()].scales]) if (k <= top && !list.some(l => l[0] === k && l[1] === 1)) list.push([k, 1]); return list; }
  choose(budget, least = 0) {
    const now = performance.now(), area = l => (l[0] * l[1]) ** 2, id = l => l.join(), known = this.costs.get(this.level && id(this.level)), list = this.levels(); for (const l of list) { const c = this.costs.get(id(l)), guess = known ? Math.max(4, 5 + (known.ms - 5) * area(l) / area(this.level)) : 4 + 14 * area(l), ms = c && now - c.at < 5000 ? c.ms : c ? Math.min(c.ms, guess) : guess; if (ms <= budget * (this.level && id(l) === id(this.level) ? 1.12 : .9) || l[0] <= least && l[1] < 2) return l; } return list.at(-1);
  }
  spent(l, ms) { const id = l.join(), c = this.costs.get(id); this.costs.set(id, { ms: c ? c.ms + (ms - c.ms) * .25 : ms, at: performance.now() }); }
  halo(ctx, cam) { const l = this.actor.lamp; if (!l) return; const p = sub(l.at, cam.eye), w = -dot(p, cam.Z); if (w < .1) return; const W = ctx.canvas.width / (cam.cx * 2), x = (cam.cx + dot(p, cam.X) * cam.focal / w) * W, y = (cam.cy - dot(p, cam.Y) * cam.focal / w) * W, r = clamp(l.r * 2.4, .10, .55) * cam.focal / w * W, k = this.pulse || 0, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,186,110,${.30 * k})`); g.addColorStop(.5, `rgba(255,160,80,${.13 * k})`); g.addColorStop(1, 'rgba(255,150,70,0)'); ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore(); }

  // --- Time -------------------------------------------------------------------------------------------------------------
  touch() { this.touchedAt = performance.now(); if (this.motion && !this.calm) this.motion.settle = false; }
  // The camera moved: draw at once.
  still() { this.turnedAt = performance.now(); this.touch(); this.wake(); }
  wake() { this.job++; clearTimeout(this.rest); if (!this.ticket && !document.hidden) { this.last = 0; this.ticket = requestAnimationFrame(t => this.tick(t)); } }
  // A change that is still under way jumps to its end.
  settle() { const c = this.change; if (!c) return; this.change = null; if (this.glowing && !c.start) { this.actor.dim(); this.glowing = null; } c.end(); [this.actor, this.other] = [this.other, this.actor]; this.other.drop(); this.frameFrom(c.cam[1]); this.floor = shadowOf(this.actor); }
  tick(now) {
    this.ticket = 0; const a = this.actor; if (!a.model) { this.draw(); return; } const turning = performance.now() - this.turnedAt < 170, idle = (performance.now() - this.touchedAt) / 1000, m = this.motion; if (idle > (this.playing === 'rest' ? IDLE : LONG) && !this.glowing) { m.settle = true; if (this.playing !== 'rest') this.play_ended(); } if (this.calm && this.playing === 'rest') m.settle = true;
    const alive = this.change || this.glide || this.glowing || m.busy || this.raised; if (!alive && !turning) { if (performance.now() - this.turnedAt < 200) { this.next(); return; } this.rested(); return; }
    // Breathing needs few pictures but fine ones; steps, dances and a changing shape need about thirty; a turn as many as there can be.
    const brisk = this.change?.start || this.playing !== 'rest' || m.brisk, frozen = turning && !brisk && !this.high?.on, every = this.high?.on ? turning || brisk ? 0 : 30 : turning ? 0 : brisk ? 27 : 75; if (this.last && now - this.last < every) { this.next(); return; }
    const gap = this.last ? now - this.last : 33, t0 = performance.now(), l = this.level = turning ? this.choose(17) : brisk ? this.choose(28, .75) : this.choose(72, 1); if (this.last && gap < 400) { this.times.push(gap); if (this.times.length > 14) this.times.shift(); this.stats.fps = 1000 / (this.times.reduce((a, b) => a + b) / this.times.length); }
    this.last = now; if (alive && !frozen) this.live(Math.min(.12, gap / 1000)); this.stats.pose = performance.now() - t0; this.draw(...l); if (!this.change) this.spent(l, performance.now() - t0); this.next();
  }
  next() { if (!this.ticket) this.ticket = requestAnimationFrame(t => this.tick(t)); }
  play_ended() { this.playing = 'rest'; this.begin(this.motion); this.onPlay?.('rest'); }
  live(dt) {
    const a = this.actor, c = this.change, stage = this.playing === 'dance' ? a.motion?.stage : null, want = stage?.k || (this.playing === 'walk' && a.motion?.way?.name === 'slither' ? 1.4 : { dance: 1.2, walk: 1.05 }[this.playing]) || 1; this.raised = (this.raised || 0) + ((stage?.up || 0) - (this.raised || 0)) * (1 - Math.exp(-dt * 6)); if (!stage && Math.abs(this.raised) < .002) this.raised = 0; this.roomy = (this.roomy || 1) + (want - (this.roomy || 1)) * (1 - Math.exp(-dt * (stage ? 6 : 3))); if (Math.abs(this.roomy - want) < .002) this.roomy = want; const card = this.high?.on; if (card) a.motion.update(dt); else a.pose(dt); if (this.glowing) { const t = (performance.now() - this.glowing.from) / 1000; this.pulse = Math.min(1, t * 2.5) * (.62 + .38 * Math.sin(t * 3.6 - 1.2)); if (card) this.high.glow(this.glowing.parts, this.pulse); else a.pulse(this.pulse); }
    if (c) { if (!c.ready && c.steps) { const t = performance.now(); while (!c.steps.next().done && performance.now() - t < 20); } if (!c.ready) { /* not yet */ } else if (!c.start) { c.start = performance.now(); this.actor.dim(); this.glowing = null; this.other.pose(0); c.shape(); } else { this.other.pose(dt); c.at = Math.min(1, (performance.now() - c.start) / 1000 / (this.calm ? .3 : c.time)); c.shape(); const k = c.at * c.at * (3 - 2 * c.at); this.frameFrom(c.cam[0], c.cam[1], k); if (c.at >= 1) this.settle(); } }
    if (this.model && !this.high?.on) shadowOf(this.change?.at > .5 ? this.other : this.actor, this.floor);
  }
  // Everything has come to rest: one clean picture at once, then the same one with smooth edges, made in short slices so the page never freezes.
  rested() {
    cancelAnimationFrame(this.ticket); this.ticket = 0; clearTimeout(this.rest); const job = ++this.job; this.draw(this.dpr()); if (!this.model || this.high?.on) return; const t0 = performance.now(), c = this.canvas, W = c.width * 2, H = c.height * 2, cam = this.lens(W, H), soft = this.actor.soft; let work = 0; if (this.dpr() >= 1.75 || W * H > 1.5e7) { this.stats.sharp = this.stats.ms; return; }          // a dense phone screen needs no smoothing
    this.rest = setTimeout(() => { if (job !== this.job) return; soft.size(W, H); const steps = soft.frame(cam, 22), next = () => { if (job !== this.job) return; const t = performance.now(), done = steps.next().done; if (done) this.shown(this.ctx, cam, true); work += performance.now() - t; if (done) { this.stats.sharp = work; this.stats.wait = performance.now() - t0; } else setTimeout(next, 0); }; next(); }, 30);
  }

  // --- Hands and eyes -----------------------------------------------------------------------------------------------------
  // The creature looks where the cursor is, as if the cursor hung in the air between it and you.
  notice(cx, cy) {
    if (!this.model || this.calm) return; const m = this.motion, h = m.heads[0]; if (h === undefined) return; const { D, eye } = this.ray(cx, cy), at = add(eye, V3(D, this.dist / this.view.zoom * .62)), v = sub(at, m.P[h]), yaw = Math.atan2(v[0], v[2]), side = Math.abs(yaw), keen = side < 1.9 ? 1 : side < 2.6 ? (2.6 - side) / .7 : 0; this.touch(); m.gaze(clamp(yaw, -1.1, 1.1) * keen, Math.atan2(v[1], Math.hypot(v[0], v[2])) * keen); if (!this.ticket) this.wake();
  }
  listen() {
    const c = this.canvas, on = (t, e, f, o) => { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)); }, fingers = new Map(); let travel = 0, gap = 0; c.style.touchAction = 'none';
    const zoom = k => { this.view.zoom = clamp(this.view.zoom * k, .5, 9); if (this.view.zoom < 1.02) this.view.shift = [0, 0]; this.still(); }, spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    on(c, 'pointerdown', e => { c.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) travel = 0; else gap = spread(); });
    on(c, 'pointermove', e => { const p = fingers.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') this.notice(e.clientX, e.clientY); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]); travel += Math.abs(dx) + Math.abs(dy); if (!this.model) return; if (fingers.size > 1) { const g = spread(); if (gap) zoom(g / gap); gap = g; travel += 99; return; } if (travel < 4) return; if (e.shiftKey || e.buttons === 2 || e.buttons === 4) { const k = 2 * TAN * this.dist / this.view.zoom / c.clientHeight; this.view.shift[0] = clamp(this.view.shift[0] - dx * k, -2, 2); this.view.shift[1] = clamp(this.view.shift[1] + dy * k, -2, 2); } else { this.view.yaw -= dx * .0085; this.view.pitch = clamp(this.view.pitch + dy * .0075, -1.5, 1.5); } this.still(); });
    const up = e => { if (!fingers.delete(e.pointerId)) return; gap = 0; if (e.type === 'pointerup' && travel < 6 && !fingers.size && this.model) { if (this.high?.on) this.actor.pose(0); const part = this.partAt(e.clientX, e.clientY); if (!part) return; this.poke(e.clientX, part); this.onPart?.(part, { x: e.clientX, y: e.clientY }); } }; on(c, 'pointerup', up); on(c, 'pointercancel', up); on(c, 'contextmenu', e => e.preventDefault());
    on(c, 'wheel', e => { e.preventDefault(); if (this.model) zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016))); }, { passive: false }); on(c, 'dblclick', () => this.reset());
    on(c, 'keydown', e => { const k = { ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (k) { this.view.yaw += k[0]; this.view.pitch = clamp(this.view.pitch + k[1], -1.5, 1.5); this.still(); } else if (e.key === '+' || e.key === '=') zoom(1.15); else if (e.key === '-') zoom(1 / 1.15); else if (e.key === '0') this.reset(); else return; e.preventDefault(); });
    on(c, 'contextrestored', () => { this.job++; this.model ? (this.touch(), this.wake()) : this.draw(); });
    on(document, 'visibilitychange', () => { if (document.hidden) this.stop(); else if (this.model) { this.touch(); this.wake(); } });
    if (window.ResizeObserver) { const o = new ResizeObserver(() => { this.lay(); this.framed(); this.fit(); if (this.change) this.change.cam = [this.framing(), this.fit(this.other.model)]; if (this.model) this.still(); else this.draw(); }); o.observe(c); this.off.push(() => o.disconnect()); }
  }
  poke(cx, part = null) { this.tell('poke', { part, strength: 1 }); if (this.calm || !this.model) return; const r = this.canvas.getBoundingClientRect(), s = (cx - r.left) / r.width * 2 - 1 - 0, m = this.motion; m.poke(s * Math.cos(this.view.yaw) >= 0 ? 1 : -1); this.touch(); this.wake(); }
  ray(cx, cy) { const r = this.canvas.getBoundingClientRect(), { X, Y, Z, eye } = this.camera(), a = r.width / r.height, x = ((cx - r.left) / r.width * 2 - 1) * TAN * a, y = (1 - (cy - r.top) / r.height * 2) * TAN - TAN * (this.lift || 0); return { eye, D: unit(add(add(V3(X, x), V3(Y, y)), V3(Z, -1))) }; }
  // Which part of the creature is under this point of the screen.
  partAt(cx, cy) {
    const { D, eye } = this.ray(cx, cy); let best = Infinity, name = null;
    const ray = (pos, tri, hit) => { for (let t = 0; t < tri.length; t += 3) { const i = tri[t] * 3, j = tri[t + 1] * 3, k = tri[t + 2] * 3, ax = pos[j] - pos[i], ay = pos[j + 1] - pos[i + 1], az = pos[j + 2] - pos[i + 2], bx = pos[k] - pos[i], by = pos[k + 1] - pos[i + 1], bz = pos[k + 2] - pos[i + 2], px = D[1] * bz - D[2] * by, py = D[2] * bx - D[0] * bz, pz = D[0] * by - D[1] * bx, det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-12) continue; const tx = eye[0] - pos[i], ty = eye[1] - pos[i + 1], tz = eye[2] - pos[i + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (D[0] * qx + D[1] * qy + D[2] * qz) / det; if (v < 0 || u + v > 1) continue; const w = (bx * qx + by * qy + bz * qz) / det; if (w > 0 && w < best) { best = w; name = hit(tri[t]); } } };
    for (const m of this.actor.meshes) if (m.kind !== 'hair') ray(m.e.pos, m.e.tri, i => partOf(m.e, i));
    for (const { e } of this.actor.eyes) { const o = sub(eye, e.at), b = dot(o, D), q = b * b - dot(o, o) + e.r * e.r * 1.6; if (q > 0 && -b - Math.sqrt(q) < best + e.r) { best = -b - Math.sqrt(q); name = 'eyes'; } } return name;
  }
}
// The creature's shadow on the ground, drawn into a tiny soft picture; again for every step it takes.
function shadowOf(actor, f = null) {
  const size = f?.size || LEVELS[current()].shadow.size, fine = size / 96, S = [.45, .30], sets = actor.meshes.filter(m => m.kind !== 'hair').map(m => m.e.pos); let n = 0; for (const p of sets) n += p.length / 3; const step = 3 * (f ? Math.max(1, Math.round(n / 9000 / fine / fine)) : 1);
  if (!f) { const y = actor.motion?.ground ?? Math.min(0, actor.model.box?.min?.[1] ?? 0); let x0 = 9e9, x1 = -9e9, z0 = 9e9, z1 = -9e9; for (const p of sets) for (let i = 0; i < p.length; i += 9) { const h = p[i + 1] - y, x = p[i] - h * S[0], z = p[i + 2] - h * S[1]; x0 = Math.min(x0, x, p[i]); x1 = Math.max(x1, x, p[i]); z0 = Math.min(z0, z, p[i + 2]); z1 = Math.max(z1, z, p[i + 2]); } f = { size, data: new Float32Array(size * size), a: new Float32Array(size * size), b: new Float32Array(size * size), far: LEVELS[current()].shadow.soft ? new Float32Array(size * size) : null, top: actor.model.box?.max?.[1] || 1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, y, reach: Math.max(x1 - x0, z1 - z0) / 2 * 1.35 || 1, travel: 0 }; }
  const { a, b, far, x, z, y, reach } = f, high = (f.top - y) * .42, k = size / 4 / reach, put = (t, px, pz, w) => { const u = ((px - x) * k + size / 2) | 0, v = ((pz - z) * k + size / 2) | 0; if (u >= 0 && v >= 0 && u < size && v < size) t[v * size + u] += w; }; a.fill(0); b.fill(0); far?.fill(0);
  for (const p of sets) for (let i = 0; i < p.length; i += step) { const h = p[i + 1] - y; put(far && h > high ? far : a, p[i] - h * S[0], p[i + 2] - h * S[1], 1); if (h < .16) put(b, p[i], p[i + 2], (1 - h / .16) * 1.2); }
  for (const [t, r, n] of [[a, Math.round(2 * fine), 3], [b, Math.round(fine), 3], ...(far ? [[far, Math.round(4.5 * fine), 3]] : [])]) { for (let i = 0; i < t.length; i++) if (t[i] > 1) t[i] = 1; for (let q = 0; q < n; q++) blur(t, size, r); } for (let i = 0; i < a.length; i++) f.data[i] = Math.min(1, (far ? Math.min(1, a[i] + far[i]) : a[i]) * .62 + b[i] * .85); return f;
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
