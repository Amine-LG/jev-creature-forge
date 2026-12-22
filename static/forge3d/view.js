// The living view: owns the canvas, camera, quality and transformations. Knows nothing about Jev; it draws a phenotype.
import * as THREE from 'three';
import { Studio } from './studio.js';
import { loadBody, Outdated, planKey } from './bodies.js';
import { dress, readSetting, table } from './apply.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t), toward = (v, goal, step) => v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step);
export const LADDER = ['lite', 'low', 'medium', 'high', 'ultra'];
const COST = { lite: 1, low: 1.7, medium: 3.6, high: 6, ultra: 10 };                 // relative GPU time of each level, measured on one chip
const HOME = { yaw: .75, pitch: .05, zoom: 1 }, FOV = 11, POLE = Math.PI / 2;
const SEED = .2, FUZZ = .12, FOLD_TIME = 1.15, GROW_TIME = 2.3, COAT_TIME = .9;     // the simple form every body passes through, and how long each step takes
const PART_OF = { ear_in: 'ears', ear_out: 'ears', nose: 'muzzle', lip: 'muzzle', bridge: 'muzzle', muzzle: 'muzzle', chin: 'muzzle', lid: 'eyes', eyering: 'eyes', browspot: 'eyes', cheek: 'head', forehead: 'head', tail: 'tail', tail_tip: 'tail', pad: 'feet', paw: 'feet', leg_lower: 'legs', leg_upper: 'legs', throat: 'neck', ruff: 'neck', nape: 'neck', belly: 'body', saddle: 'body', flank: 'body' };
const GAIT = { stalk: { cycle: 1.9, stride: .50, duty: .74, lift: .06, crouch: .6, headLow: .8 }, run: { cycle: .62, stride: .95, duty: .46, lift: .13 }, gallop: { cycle: .60, stride: 1.0, duty: .44, lift: .14 }, bound: { cycle: .72, stride: .85, duty: .48, lift: .13 }, trot: { cycle: .78, stride: .74, duty: .52, lift: .10 }, lumber: { cycle: 1.6, stride: .56, duty: .72, lift: .06 }, prowl: { cycle: 1.8, stride: .52, duty: .74, lift: .06, crouch: .35, headLow: .5 } };

export function gpuReason() {                       // null when 3D can run
  try {
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return 'This browser has no WebGL 2.'; const info = gl.getExtension('WEBGL_debug_renderer_info'), name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const ok = gl.getExtension('EXT_color_buffer_float'); gl.getExtension('WEBGL_lose_context')?.loseContext(); if (!ok) return 'This graphics chip cannot store the fur data.'; if (/swiftshader|llvmpipe|software/i.test(name) && !/[?&]force3d/.test(location.search)) return 'No graphics chip is available to this browser.'; return null;
  } catch { return 'This browser cannot start 3D graphics.'; }
}

export class View {
  constructor(canvas, { onPick, onQuality, onShown, onWhole, onCamera } = {}) {
    Object.assign(this, { canvas, onPick, onQuality, onShown, onWhole, onCamera, auto: true, running: false, still: matchMedia('(prefers-reduced-motion: reduce)').matches, tier: 'lite', ceiling: 4, walkOn: false, frames: [], growth: 1, hair: 1, fold: false, foldTo: SEED, job: null, next: null, queue: Promise.resolve() });
    this.cam = { ...HOME, offset: V(), focus: null }; this.fingers = new Map(); this.studio = new Studio(canvas, { tier: this.tier }); this.studio.view.fov = FOV; this.fit(); this.bind(); new ResizeObserver(() => this.fit()).observe(canvas.parentElement);
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', e => { this.still = e.matches; this.dirty = true; });
  }
  fit() { const b = this.canvas.parentElement, w = Math.max(2, b.clientWidth), h = Math.max(2, b.clientHeight); this.studio.resize(w, h); this.dirty = this.jump = true; }
  // Room taken by the interface, in pixels, so the creature is centred in what is left.
  setInsets(px) { const b = this.canvas.parentElement, w = b.clientWidth || 1, h = b.clientHeight || 1; this.studio.setInsets({ top: (px.top || 0) / h, bottom: (px.bottom || 0) / h, left: (px.left || 0) / w, right: (px.right || 0) / w }); this.dirty = true; }

  // ---------- Transformation ----------
  // begin(): the body on screen starts drawing in at once, limbs first, while answers are still arriving.
  // show(): the new body takes over when both are in the same small form, then grows from its trunk outward, coat last.
  // A newer show() replaces an older one at any moment; showing the old phenotype again brings the old creature back.
  begin() { this.job = null; this.discard(); if (!this.creature || this.still) return; this.fold = true; this.foldTo = SEED; this.cam.focus = null; this.glow = 0; this.start(); }
  // An answer arrived before the last one: the old body takes on the new colours, and work on the likely shape begins.
  hint(ph) {
    const c = this.creature; if (!c || !this.fold) return; const names = c.family.regionNames, now = c.tint ? this.tinted(c) : table(names, this.ph.coat), goal = table(names, ph.coat); for (let i = 0; i < goal.length; i++) if (i % 4 === 3) goal[i] = now[i]; c.tint = { from: now, to: goal, t: 0 };
    loadBody(ph.plan, .5, { on: 'quick', replace: true }).catch(() => {});
  }
  tinted(c) { const { from, to, t } = c.tint, e = ease(t); return from.map((v, i) => lerp(v, to[i], e)); }
  regrow() { if (!this.creature || this.growing()) return Promise.resolve(false); if (this.still) return Promise.resolve(true); this.bounce = this.fold = true; this.foldTo = SEED; this.job = { ph: this.ph, key: this.creature.family.name, shown: true, landed: true }; const done = this.job.done = new Promise(yes => { this.job.finish = yes; }); this.start(); return done; }
  clear() { this.begin(); this.fold = false; const c = this.creature, S = this.studio; if (!c) return; S.scene.remove(c.group); c.dispose(); S.creature = this.creature = null; S.partCasters?.forEach(m => S.shadowScene.remove(m)); S.partCasters = null; this.running = false; }
  show(ph, { gentle = false, instant = false } = {}) {
    if (this.fold && !this.creature) this.fold = false; const key = planKey(ph.plan), job = this.job = { ph, key, gentle }; job.done = new Promise(yes => { job.finish = yes; }); this.discard(); this.failed = null;
    const here = this.creature?.family.name === key && this.creature.complete, go = here && JSON.stringify(this.ph) === JSON.stringify(ph) ? this.unfold(job) : here ? this.recoat(job, instant || this.still) : instant || this.still || !this.creature && document.hidden ? this.replace(job) : this.transform(job);
    go.catch(error => { if (error instanceof Outdated || job !== this.job) { job.finish(false); return; } console.error(error); this.failed = error; job.finish(false); job.error = error; });
    return job.done.then(ok => { if (job.error) throw job.error; return ok; });
  }
  discard() { this.bounce = false; this.ready?.no?.(new Outdated()); this.next?.dispose(); this.ready = this.next = null; }
  current(job) { return job === this.job; }
  async unfold(job) { this.ph = job.ph; this.fold = this.sinking = false; const c = this.creature; if (c.tint) { c.tint = null; c.cache.updateCoat(table(c.family.regionNames, this.ph.coat)); } job.landed = true; if (this.still) this.growth = this.hair = 1; this.start(); this.dirty = true; this.onShown?.(this.ph); }
  async transform(job) {
    const { ph, gentle } = job, fresh = !this.creature; if (!fresh) { this.fold = true; this.foldTo = gentle ? 1 : SEED; }
    if (gentle) this.sinking = true; this.start(); const place = readSetting(this.studio, ph.scene); place.catch(() => {}); const full = loadBody(ph.plan, 1, { on: 'full', replace: true }); full.catch(() => {});
    if (!gentle) {                                  // a coarser body is ready much sooner and has the same bones, so it can grow while the fine one is made
      const quick = await Promise.race([loadBody(ph.plan, .5, { on: 'quick', replace: true }).catch(e => e instanceof Outdated ? Promise.reject(e) : full), full]); if (!this.current(job)) throw new Outdated(); await this.arrive(job, quick, await place, quick === await Promise.race([full, null]));
    }
    const body = await full; if (!this.current(job)) throw new Outdated(); if (!this.creature.complete || this.creature.family !== body) await this.arrive(job, body, await place, true);
  }
  // Builds the creature out of sight, waits for the right moment, then puts it in place of the old one.
  async arrive(job, body, place, complete) {
    const c = await this.build(body, job.ph, { complete }); if (!this.current(job)) { c.dispose(); throw new Outdated(); }
    this.next = c; await new Promise((yes, no) => { this.ready = { job, yes, no, place }; if (!this.creature) this.swap(); this.start(); });
  }
  // complete: the fine body with every guard hair; otherwise a growing one with its undercoat only.
  async build(body, ph, { complete = true, tier = this.tier } = {}) {
    const c = this.studio.prepare(body, tier), coat = table(body.regionNames, ph.coat); try { c.setShape(); await dress(c, { ...ph, coat: undefined }, null); c.cache.updateCoat(coat); c.buildStrands(coat, !complete); c.complete = complete; c.tierName = tier; await this.studio.warm(c); return c; } catch (error) { c.dispose(); throw error; }
  }
  use(c) { const S = this.studio, box = this.canvas.parentElement; if (S.tierName !== c.tierName) { S.tierName = c.tierName; S.flex = 1; S.resize(box.clientWidth, box.clientHeight); this.gpu = 0; } S.adopt(c); this.creature = c; this.gaits(c, this.ph); this.pose(); }
  swap() {                                          // same moment for body, light, ground and camera
    const { job, yes, place } = this.ready, c = this.next, old = this.creature, S = this.studio, sameBody = old && old.family.name === c.family.name; let before = null; this.next = this.ready = null;
    if (old) this.melt(sameBody ? 220 : job.gentle ? 650 : 420); if (old) S.fresh = true; if (old) this.carry(old, c); place?.(); S.groundStyle.groundScale.value = clamp(job.ph.height_m / c.family.height, .4, 4);
    if (old && !sameBody && !job.gentle) before = this.egg.at.clone();
    this.hull = null; this.ph = job.ph; this.use(c); if (before) S.view.at.add(this.egg.at.clone().sub(before));          // the egg stays on the same spot of the screen
     this.fold = false; this.sinking = false; if (!old) { this.growth = SEED; this.hair = FUZZ; } if (!old || !sameBody && !job.gentle) { this.cam = { ...this.cam, ...HOME, offset: V(), focus: null }; this.glow = 0; } if (!old) this.jump = true;
    job.landed ||= c.complete; if (!job.shown) { job.shown = true; this.onShown?.(job.ph); } this.pose(); yes();
  }
  carry(old, c) { const a = old.rig, b = c.rig; for (const k of ['walk', 'walkTarget', 'phase', 'travel', 'blinkAt', 'blinkStart', 'blink']) if (k in a) b[k] = a[k]; Object.assign(b.look, a.look); b.flick = [...a.flick]; b.flickAt = [...a.flickAt]; }
  gaits(c, ph) { Object.assign(c.rig.style, { cycle: 1.05, stride: .62, duty: .64, lift: .07 }, GAIT[ph.movement] || {}); c.rig.walkTarget = this.walkOn ? 1 : 0; }
  // Everything at once: first picture, reduced motion, quality changes.
  async replace(job) {
    const [body, place] = await Promise.all([loadBody(job.ph.plan, 1, { on: 'full', replace: true }), readSetting(this.studio, job.ph.scene)]); if (!this.current(job)) throw new Outdated(); const c = await this.build(body, job.ph); if (!this.current(job)) { c.dispose(); throw new Outdated(); }
    this.next = c; this.ready = { job, yes() {}, place }; this.fold = false; this.swap(); this.growth = this.hair = 1; this.pose(); this.start();
  }
  // Same skeleton and shape: only colour, covering, eyes, parts or place changed.
  async recoat(job, instant) {
    const { ph } = job, c = this.creature, coat = table(c.family.regionNames, ph.coat), place = await readSetting(this.studio, ph.scene); if (!this.current(job)) throw new Outdated(); this.fold = this.sinking = false; c.tint = null; this.melt(instant ? 0 : 700); place(); this.gaits(c, ph);
    await dress(c, { ...ph, coat: undefined }, null); this.ph = ph; c.cache.updateCoat(coat); c.buildStrands(coat); this.hull = null; job.landed = true; if (instant) this.growth = this.hair = 1; else this.hair = Math.min(this.hair, .5); this.pose(); this.onShown?.(ph); this.start();
  }
  // One step of drawing in, growing, or letting the coat out.
  advance(dt) {
    const c = this.creature; if (!c) return; const G = this.growth, goal = this.fold ? this.foldTo : 1, open = this.job && !this.job.over && this.job.landed; if (!this.growing() && !open) return;
    this.growth = toward(G, goal, dt * (1 - SEED) / (goal < G ? FOLD_TIME : GROW_TIME)); const out = !this.fold && !this.sinking && c.complete && this.growth > .82; this.hair = toward(this.hair, out ? 1 : this.sinking ? .35 : FUZZ, dt / (out ? COAT_TIME : .5)); this.pose();
    if (c.tint && c.tint.t < 1 && this.fold) { c.tint.t = Math.min(1, c.tint.t + dt / .9); c.cache.updateCoat(this.tinted(c)); } if (this.bounce && this.growth <= SEED + .001) this.bounce = this.fold = false;
    if (this.ready) { if (this.growth <= this.foldTo + .001 && this.hair <= .36 || c.family.name === this.ready.job.key) this.swap(); }
    else if (open && !this.growing()) { this.job.over = true; this.job.finish(true); this.onWhole?.(this.ph); if (c.tierName !== this.tier) this.setTier(this.tier); }
  }
  pose() { const c = this.creature; if (!c) return; c.changing(this.growth < 1); c.rig.growth = this.growth; c.uniforms.grow.value = lerp(FUZZ, 1, ease(clamp((this.hair - FUZZ) / (1 - FUZZ), 0, 1))); c.parts.growth = clamp((this.growth - .5) * 2, 0, 1); c.gaze = ease(clamp((this.growth - .62) / .3, 0, 1)); this.dirty = true;
    // Below about half grown the body closes into the egg, resting on the ground; every creature passes through the same one.
    const e = this.egg ??= { at: V(), size: V(), mix: 0 }, u = c.cache.skin.uniforms, H = this.outline(), breath = 1 + .018 * Math.sin(this.studio.time * 2.1); e.mix = ease(clamp((.56 - this.growth) / (.56 - SEED), 0, 1)); e.size.set(.175, .165, .235).multiplyScalar(c.family.unit); e.size.x *= breath; e.size.y *= 2 - breath; e.at.set(H.centre.x, e.size.y * .97, H.centre.z); if (u.egg) { u.egg.value = e.mix; u.eggAt.value.copy(e.at); u.eggSize.value.copy(e.size); u.eggOf.value.copy(H.centre); u.eggSpan.value.copy(H.span); } this.studio.egg = e; }
  growing() { return this.fold || this.sinking || this.growth < 1 || this.hair < 1 || !!this.ready; }
  // Melt the last picture into the new one.
  melt(ms) { if (!ms || !this.creature || document.hidden) return null; const old = this.canvas, c = document.createElement('canvas'); c.width = old.width; c.height = old.height; c.className = 'melt'; c.getContext('2d').drawImage(old, 0, 0); old.after(c); if (ms !== Infinity) requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transitionDuration = `${ms}ms`; c.style.opacity = 0; setTimeout(() => c.remove(), ms + 60); })); return c; }
  hide() { this.running = false; this.cam.focus = null; this.studio.shared.highlight.value.w = 0; }

  // ---------- Frames and quality ----------
  start() { if (this.running) return; this.running = true; this.last = 0; this.frames = []; const id = this.loop = (this.loop || 0) + 1, tick = now => { if (!this.running || id !== this.loop) return; requestAnimationFrame(tick); this.tick(now); }; requestAnimationFrame(tick); }
  tick(now) {
    const raw = now - this.last, dt = this.last ? Math.min(.05, raw / 1000) : .016; this.last = now; if (document.hidden || !this.creature) return; if (this.still && !this.dirty && !this.moving) return; this.dirty = false;
    this.advance(dt); this.moveCamera(dt); this.glance(); this.watch(() => this.studio.frame(this.still ? 0 : dt)); if (!this.growing()) this.measure(raw); else this.frames = [];
  }
  // Real GPU time of a frame where the browser offers it; the pace of the page otherwise.
  watch(draw) {
    const gl = this.studio.renderer.getContext(), x = this.timer ??= gl.getExtension('EXT_disjoint_timer_query_webgl2') || false; if (!x || this.query) { draw(); if (this.query && gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) { const ms = gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6; if (!gl.getParameter(x.GPU_DISJOINT_EXT) && ms > .2) this.gpu = this.gpu ? lerp(this.gpu, ms, .25) : ms; gl.deleteQuery(this.query); this.query = null; } return; }
    const q = gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); draw(); gl.endQuery(x.TIME_ELAPSED_EXT); this.query = q;
  }
  // First trade sharpness for speed inside a level, then change level. Never bounce between two.
  measure(ms) {
    if (ms > 1000 || !ms || this.busy) return; this.frames.push(ms); if (this.frames.length < 24) return; const pace = this.frames.sort((a, b) => a - b)[12], S = this.studio, i = LADDER.indexOf(this.tier), light = i < 2, cost = this.timer ? this.gpu : 0; this.frames = []; this.fps = 1000 / pace; this.onQuality?.(this.tier, this.fps);
    if (light) { const now = S.flex ?? 1, full = cost ? cost / (.35 + .65 * now * now) : 0, goal = cost && full < 21 ? 13.5 : 24; if (cost) { const want = clamp(Math.sqrt(clamp((goal / full - .35) / .65, .1, 1)), .6, 1); if (Math.abs(want - now) > .03) S.flex = lerp(now, want, .6); } else if (pace > 36) S.flex = Math.max(.6, now * .9); }
    if (!this.auto) return; const slow = cost ? cost > 31 && pace > 30 : pace > 36, spare = cost ? cost / (light ? .35 + .65 * (S.flex ?? 1) ** 2 : 1) : pace < 18 ? 4 : 99; if (slow && i > 0 && (!light || (S.flex ?? 1) < .64)) { this.ceiling = i - 1; this.setTier(LADDER[i - 1]); return; }
    let up = i; while (cost && up < this.ceiling && up < 3 && spare * COST[LADDER[up + 1]] / COST[this.tier] < 12) up++; if (!cost && pace < 18 && i < Math.min(2, this.ceiling)) up = i + 1; if (up > i) this.setTier(LADDER[up]);
  }
  setTier(name, manual = false) {
    if (manual) { this.auto = name === 'auto'; if (this.auto) { this.ceiling = 4; name = this.tier; } } if (name === this.tier && (!this.creature || this.creature.tierName === name)) { this.onQuality?.(this.tier, this.fps); return Promise.resolve(); } this.tier = name; this.gpu = 0; this.frames = []; this.onQuality?.(name, 0); return this.queue = this.queue.then(() => this.retier()).catch(e => console.error(e));
  }
  // The same animal drawn with other means; it goes on living meanwhile. While a body is growing this waits until it is whole.
  async retier() {
    const old = this.creature, tier = this.tier, same = () => this.creature === old && !this.growing() && tier === this.tier; if (!old?.complete || this.growing() || old.tierName === tier) return; this.busy = true;
    try { const c = await this.build(old.family, this.ph, { tier }); if (!same()) { c.dispose(); if (tier !== this.tier) return this.retier(); return; } this.melt(260); this.carry(old, c); this.use(c); } finally { this.busy = false; this.gpu = 0; this.frames = []; }
  }

  // ---------- Camera: a full sphere around the creature ----------
  // Outermost points of the body at full size, so the whole animal fits from any direction, even while it is still growing.
  outline() {
    if (this.hull) return this.hull; const c = this.creature, p = c.shape.pos, pts = [], keep = [c.rig.growth, c.parts.growth]; for (let i = 0; i < p.length; i += 21) pts.push(V(p[i], p[i + 1], p[i + 2]));
    if (c.parts.items.length) { c.rig.growth = c.parts.growth = 1; c.update(0, this.studio.time); for (const i of c.parts.items) { if (i.name === 'whiskers') continue; const q = i.mesh.geometry.attributes.position, step = Math.max(1, Math.floor(q.count / 60)); for (let k = 0; k < q.count; k += step) pts.push(V().fromBufferAttribute(q, k).applyMatrix4(i.mesh.matrix)); } [c.rig.growth, c.parts.growth] = keep; }
    const out = new Set(), d = V(); for (let k = 0; k < 160; k++) { const y = 1 - (k + .5) / 80, r = Math.sqrt(1 - y * y), a = k * 2.399963; d.set(Math.cos(a) * r, y, Math.sin(a) * r); let best = pts[0], b = -1e9; for (const q of pts) { const v = q.dot(d); if (v > b) { b = v; best = q; } } out.add(best); }
    const list = [...out], box = new THREE.Box3().setFromPoints(list); return this.hull = { list, centre: box.getCenter(V()), span: box.getSize(V()).multiplyScalar(.5).max(V(.05, .05, .05)), reach: box.getSize(V()).length() / 2 };
  }
  axes(yaw, pitch) { const e = new THREE.Euler(-pitch, yaw, 0, 'YXZ'); return [V(1, 0, 0).applyEuler(e), V(0, 1, 0).applyEuler(e), V(0, 0, 1).applyEuler(e)]; }
  frame() {                                         // where the camera should be for the current wish
    const { yaw, pitch, zoom, offset, focus } = this.cam, S = this.studio, I = S.insets || {}, a = S.camera.aspect; if (focus) return { yaw, pitch, fov: focus.fov * zoom, dist: focus.dist, at: focus.at.clone().add(offset) };
    const H = this.outline(), [X, Y, Z] = this.axes(yaw, pitch), t = Math.tan(FOV * Math.PI / 360), w = t * a * (1 - (I.left || 0) - (I.right || 0)) * .89, h = t * (1 - (I.top || 0) - (I.bottom || 0)) * .89, q = V(); let mx = 0, my = 0, dist = 0;
    for (let pass = 0; pass < 2; pass++) { let l = 1e9, r = -1e9, lo = 1e9, hi = -1e9; dist = 0; for (const p of H.list) { q.copy(p).sub(H.centre); const x = q.dot(X), y = q.dot(Y), z = q.dot(Z); l = Math.min(l, x); r = Math.max(r, x); lo = Math.min(lo, y); hi = Math.max(hi, y); dist = Math.max(dist, z + Math.abs(x - mx) / w, z + Math.abs(y - my) / h); } mx = (l + r) / 2; my = (lo + hi) / 2; }
    const at = H.centre.clone().addScaledVector(X, mx).addScaledVector(Y, my).add(offset), e = this.egg; if (e?.mix) at.addScaledVector(V().copy(e.at).sub(H.centre), e.mix * .8); return { yaw, pitch, fov: FOV * zoom, dist, at };          // the egg stays in the free part of the picture
  }
  moveCamera(dt) {
    const v = this.studio.view, g = this.frame(), held = this.fingers.size > 0, k = this.jump || this.still ? 1 : 1 - Math.exp(-dt * (held ? 20 : this.growing() ? 2.6 : 5)), H = this.studio.shared.highlight.value, glow = this.glow || 0; this.jump = false; H.w = Math.abs(H.w - glow) < .01 ? glow : lerp(H.w, glow, k);
    if (!held && this.spin && !this.still) { this.cam.yaw += this.spin[0] * dt; this.cam.pitch = clamp(this.cam.pitch + this.spin[1] * dt, -POLE, POLE); const s = Math.exp(-dt * 4.5); this.spin = Math.hypot(...this.spin) < .02 ? null : this.spin.map(x => x * s); }
    const far = Math.abs(g.yaw - v.yaw) + Math.abs(g.pitch - v.pitch) + Math.abs(v.dist / g.dist - 1) + Math.abs(v.fov / g.fov - 1) + v.at.distanceTo(g.at) + Math.abs(H.w - glow); this.moving = far > .0015 || !!this.spin;
    const q = this.moving ? k : 1; v.yaw = lerp(v.yaw, g.yaw, q); v.pitch = lerp(v.pitch, g.pitch, q); v.fov = Math.exp(lerp(Math.log(v.fov), Math.log(g.fov), q)); v.dist = Math.exp(lerp(Math.log(v.dist), Math.log(g.dist), q)); v.at.lerp(g.at, q);
  }
  near(yaw) { const now = this.studio.view.yaw; return now + Math.atan2(Math.sin(yaw - now), Math.cos(yaw - now)); }       // turn the short way round
  touched() { this.spin = null; this.dirty = this.moving = true; this.onCamera?.(); }
  reset() { Object.assign(this.cam, HOME, { yaw: this.near(HOME.yaw), offset: V(), focus: null }); this.glow = 0; this.touched(); }
  // Back to the whole creature without losing the side you were looking at.
  frameWhole() { Object.assign(this.cam, { zoom: 1, offset: V(), focus: null }); this.glow = 0; this.touched(); }
  zoom(f, x = 0, y = 0) {                           // towards the pointer; f < 1 moves closer
    const c = this.cam, I = this.studio.insets || {}, z = clamp(c.zoom * f, .1, 1.5), r = z / c.zoom; if (r === 1) return; const v = this.frame(), t = Math.tan(v.fov * Math.PI / 360) * v.dist, [X, Y] = this.axes(c.yaw, c.pitch); x -= (I.left || 0) - (I.right || 0); y -= (I.bottom || 0) - (I.top || 0);
    c.offset.addScaledVector(X, x * t * this.studio.camera.aspect * (1 - r)).addScaledVector(Y, y * t * (1 - r)); if (r > 1) c.offset.multiplyScalar(clamp((1.02 - z) / (1.02 - c.zoom + 1e-6), 0, 1)); c.zoom = z; this.limit(); this.touched();
  }
  turn(dx, dy) { const c = this.cam, s = Math.max(.35, Math.sqrt(c.zoom)); c.yaw -= dx * .0075 * s; c.pitch = clamp(c.pitch + dy * .0065 * s, -POLE, POLE); this.touched(); }
  pan(dx, dy) { const c = this.cam, v = this.studio.view, k = 2 * Math.tan(v.fov * Math.PI / 360) * v.dist / this.canvas.clientHeight, [X, Y] = this.axes(c.yaw, c.pitch); c.offset.addScaledVector(X, -dx * k).addScaledVector(Y, dy * k); this.limit(); this.touched(); }
  limit() { if (this.creature) this.cam.offset.clampLength(0, this.outline().reach * 1.05); }
  key(e) {
    const step = { ArrowLeft: [26, 0], ArrowRight: [-26, 0], ArrowUp: [0, 26], ArrowDown: [0, -26] }[e.key]; if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (step) this.turn(...step); else if (e.key === '+' || e.key === '=') this.zoom(1 / 1.18); else if (e.key === '-' || e.key === '_') this.zoom(1.18); else if (e.key === '0' || e.key === 'Home') this.reset(); else return false; return true;
  }
  bind() {
    const el = this.canvas, F = this.fingers; let far = 0, tap = null, speed = [0, 0], at = 0, pinch = null; const here = e => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; }, both = () => { const [a, b] = [...F.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) }; };
    el.addEventListener('pointerdown', e => { if (F.size >= 2) return; if (!F.size) far = 0; F.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.button === 1 || e.shiftKey }); speed = [0, 0]; this.spin = null; pinch = F.size === 2 ? both() : null; try { el.setPointerCapture(e.pointerId); } catch { /* the pointer already ended */ } });
    el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'touch') { this.pointer = here(e); this.seenAt = performance.now(); } const f = F.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; far += Math.hypot(dx, dy); f.x = e.clientX; f.y = e.clientY; if (far < 6) return;
      if (F.size === 2) { const n = both(), r = el.getBoundingClientRect(); this.pan(n.x - pinch.x, n.y - pinch.y); this.zoom(pinch.d / n.d, (n.x - r.left) / r.width * 2 - 1, 1 - (n.y - r.top) / r.height * 2); pinch = n; far = 99; return; }
      if (f.pan) this.pan(dx, dy); else { this.turn(dx, dy); const now = performance.now(), dt = Math.max(8, now - at) / 1000; at = now; const s = Math.max(.35, Math.sqrt(this.cam.zoom)); speed = [lerp(speed[0], -dx * .0075 * s / dt, .4), lerp(speed[1], dy * .0065 * s / dt, .4)]; }
    });
    const end = e => {
      const f = F.get(e.pointerId); if (!f) return; F.delete(e.pointerId); pinch = null; if (F.size || e.type === 'pointercancel') return; if (far >= 6) { if (!f.pan && far < 99 && performance.now() - at < 60) this.spin = speed.map(s => clamp(s, -5, 5)); this.moving = true; return; } if (e.button > 0) return;
      const now = performance.now(), [x, y] = here(e); if (tap && now - tap.t < 330 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 28) { clearTimeout(tap.wait); tap = null; this.reset(); this.onPick?.(null); return; } if (tap) clearTimeout(tap.wait); tap = { t: now, x: e.clientX, y: e.clientY, wait: setTimeout(() => this.pick(x, y), 240) };
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('contextmenu', e => e.preventDefault()); el.addEventListener('pointerleave', () => { this.pointer = null; });
    el.addEventListener('wheel', e => { e.preventDefault(); const d = e.deltaY * (e.deltaMode === 1 ? 24 : 1); this.zoom(Math.exp(clamp(d, -160, 160) * (e.ctrlKey ? .006 : .0016)), ...here(e)); }, { passive: false });
  }
  glance() {                                        // the animal notices the cursor, then loses interest
    const c = this.creature, L = c?.rig.look; if (!L) return; if (!this.pointer || performance.now() - this.seenAt > 5000) { L.tx *= .96; L.ty *= .96; return; }
    const cam = this.studio.camera, head = this.bonePoint('head'), depth = head.distanceTo(cam.position), ray = V(...this.pointer, .5).unproject(cam).sub(cam.position).normalize(), at = cam.position.clone().addScaledVector(ray, depth * .82).sub(head), flat = Math.hypot(at.x, at.z);
    L.tx = clamp(Math.atan2(at.x, at.z), -.85, .85); L.ty = clamp(Math.atan2(at.y, flat), -.5, .5);
  }
  bonePoint(name) { const c = this.creature, i = c.family.boneIndex[name] ?? 0; return c.shape.heads[i].clone().applyMatrix4(c.rig.matrices[i]); }
  skinned() {
    const c = this.creature, p = c.shape.pos, J = c.family.joints, W = c.family.weights, M = c.rig.matrices, n = c.family.count, out = this.posed?.length === n * 3 ? this.posed : (this.posed = new Float32Array(n * 3));
    for (let i = 0; i < n; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; let a = 0, b = 0, d = 0; for (let k = 0; k < 4; k++) { const w = W[i * 4 + k]; if (!w) continue; const e = M[J[i * 4 + k]].elements; a += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); b += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); d += w * (e[2] * x + e[6] * y + e[10] * z + e[14]); } out[i * 3] = a; out[i * 3 + 1] = b; out[i * 3 + 2] = d; } return out;
  }
  partAt(x, y) {
    const c = this.creature, cam = this.studio.camera, ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x, y), cam); let near = Infinity, found = null;
    for (const i of c.parts.items) { i.mesh.matrixWorld.copy(i.mesh.matrix); const h = ray.intersectObject(i.mesh, false)[0]; if (h && h.distance < near && i.name !== 'whiskers') { near = h.distance; found = { part: i.name, at: h.point }; } }
    const p = this.skinned(), m = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, a = cam.aspect; let best = -1, depth = near;
    for (let i = 0; i < c.family.count; i++) { const X = p[i * 3], Y = p[i * 3 + 1], Z = p[i * 3 + 2], w = m[3] * X + m[7] * Y + m[11] * Z + m[15], u = (m[0] * X + m[4] * Y + m[8] * Z + m[12]) / w, v = (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / w; if ((u - x) ** 2 * a * a + (v - y) ** 2 > .0011) continue; if (w < depth) { depth = w; best = i; } }
    if (best < 0) return found; return { part: PART_OF[this.regionOf(best)] || 'body', at: V().fromArray(p, best * 3) };
  }
  regionOf(i) { const F = this.creature.family; let b = 0, w = -1; F.regionNames.forEach((_, k) => { const v = F.regions[k >> 2][i * 4 + (k & 3)]; if (v > w) { w = v; b = k; } }); return F.regionNames[b]; }
  pick(x, y) { if (!this.creature || this.growing()) return; const hit = this.partAt(x, y); if (!hit) { if (this.cam.focus) this.frameWhole(); this.onPick?.(null); return; } this.lookAt(hit.part, hit.at); this.onPick?.(hit.part, hit.at); }
  // Glide to a named part and light it. A tapped part is approached from where you already are; a part chosen from a list is shown from its best side.
  lookAt(part, near = null) {
    const c = this.creature, F = c.family, U = F.unit, v = this.studio.view, p = this.skinned(), box = new THREE.Box3(), q = V(), middle = this.outline().centre.z;
    const item = c.parts.items.filter(i => i.name === part); if (item.length) for (const i of item) { i.mesh.geometry.computeBoundingBox(); box.union(i.mesh.geometry.boundingBox.clone().applyMatrix4(i.mesh.matrix)); }
    else { const side = near ? Math.sign(near.x) || 1 : Math.sign(Math.sin(v.yaw)) || 1, front = near ? near.z > middle : true, limb = part === 'legs' || part === 'feet'; for (let i = 0; i < F.count; i += 5) { if (PART_OF[this.regionOf(i)] !== part) continue; q.fromArray(p, i * 3); if ((limb || part === 'ears' || part === 'eyes') && Math.sign(q.x) !== side) continue; if (limb && (q.z > middle) !== front) continue; box.expandByPoint(q); } }
    if (box.isEmpty()) return false; const mid = box.getCenter(V()), size = Math.max(.07 * U, box.getSize(V()).length()), face = ['eyes', 'muzzle', 'head', 'ears', 'horns'].includes(part), way = Math.sign(near?.x || Math.sin(v.yaw)) || 1, fov = face ? 7 : FOV, I = this.studio.insets || {}, room = Math.min(1 - (I.top || 0) - (I.bottom || 0), this.studio.camera.aspect * (1 - (I.left || 0) - (I.right || 0)));
    if (!near) { this.cam.yaw = this.near(part === 'eyes' ? way * .62 : part === 'tail' ? way * 1.9 : face ? way * .5 : way * 1.2); this.cam.pitch = part === 'feet' ? .10 : .05; }
    Object.assign(this.cam, { zoom: 1, offset: V(), focus: { part, at: near && size > .8 * U ? mid.lerp(near, .5) : mid, fov, dist: Math.max(size * 1.5, .34 * U) / (2 * Math.tan(fov * Math.PI / 360)) / room } }); this.studio.shared.highlight.value.set(mid.x, mid.y, mid.z, this.studio.shared.highlight.value.w); this.studio.shared.highlightR.value = size * .62; this.glow = 1; this.touched(); return true;
  }
  walk(on) { this.walkOn = on; if (this.creature) this.creature.rig.walkTarget = on ? 1 : 0; this.dirty = true; }
  // One full-quality picture, whatever the live quality is. Used by "Save picture" and by Jev's optional look.
  async picture({ width = 1280, height = 800, type = 'image/jpeg', whole = true, tier = 'high' } = {}) {
    if (this.job && !this.job.over && this.growing()) await this.job.done; await this.queue; const S = this.studio, live = this.creature, cover = this.melt(Infinity), keep = { view: { ...S.view, at: S.view.at.clone() }, cam: this.cam, insets: S.insets, flex: S.flex, tier: S.tierName, glow: S.shared.highlight.value.w }, c = await this.build(live.family, this.ph, { tier }); let url;
    this.running = false; try { this.carry(live, c); S.tierName = tier; S.resize(width, height); S.flex = 1; S.setInsets(); S.scene.remove(live.group); S.scene.add(c.group); S.creature = this.creature = c; if (whole) this.cam = { ...HOME, offset: V(), focus: null }; const g = whole || this.cam.focus || this.cam.zoom ? this.frame() : S.view; Object.assign(S.view, g); S.shared.highlight.value.w = 0; c.rig.blinkAt = S.time + 9; c.rig.blinkStart = -9; S.frame(0); S.frame(0); url = this.canvas.toDataURL(type, .93); }
    finally { S.scene.remove(c.group); S.scene.add(live.group); S.creature = this.creature = live; live.parts.casters = null; S.tierName = keep.tier; S.flex = keep.flex; S.setInsets(keep.insets); Object.assign(S.view, keep.view); this.cam = keep.cam; S.shared.highlight.value.w = keep.glow; this.fit(); this.jump = false; c.dispose(); S.frame(0); this.start(); requestAnimationFrame(() => cover?.remove()); } return url;
  }
}
