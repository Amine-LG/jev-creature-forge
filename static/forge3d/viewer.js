// Shows one creature and lets it live: it breathes, walks, dances, looks at the cursor and changes shape in full view.
// soft.js draws it with plain arithmetic, so it needs no graphics card and no WebGL. Draws only while something moves:
// a little coarser then, and one sharp, still picture as soon as everything has come to rest.
import { Soft } from './soft.js';
import { Actor, Change, partOf } from './actor.js';
import { mix } from './morph.js';
import { mannerOf } from './motion.js';
const AIR = { default: [[.30, .33, .34], [.52, .53, .50], [.66, .63, .56]], snow: [[.42, .49, .56], [.68, .73, .77], [.86, .89, .92]], sand: [[.40, .42, .42], [.62, .58, .50], [.78, .69, .54]], leaves: [[.25, .27, .22], [.50, .47, .37], [.60, .49, .33]], mud: [[.27, .32, .33], [.49, .52, .49], [.50, .47, .39]], rock: [[.27, .30, .33], [.47, .49, .50], [.52, .51, .49]], grass: [[.29, .36, .36], [.55, .59, .50], [.50, .55, .34]] };
const V3 = (a, k) => a.map(v => v * k), add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => V3(a, 1 / (Math.hypot(...a) || 1)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HOME = { yaw: .66, pitch: .13, zoom: 1 }, TAN = Math.tan(13 * Math.PI / 180), IDLE = 16, LONG = 150;      // seconds: breathing after the last touch, and a walk or dance nobody watches

export class Viewer {
  constructor(canvas, { onPart = null } = {}) {
    this.canvas = canvas; this.onPart = onPart; this.view = { ...HOME, shift: [0, 0] }; this.stats = { fps: 0, ms: 0, sharp: 0, scale: 1 }; this.scale = .6; this.off = []; this.times = []; this.loads = []; this.air = airOf(); this.job = 0; this.playing = 'rest'; this.turnedAt = -1e9; this.touchedAt = 0; this.last = 0; this.calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.ctx = canvas.getContext('2d', { alpha: false }); if (!this.ctx) throw new Error('This browser cannot draw pictures. Please try another one.');
    this.actor = new Actor(new Soft()); this.other = new Actor(new Soft()); this.listen(); this.draw();
  }
  get model() { return this.actor.model; }
  get motion() { return this.actor.motion; }
  // --- What the page calls ----------------------------------------------------------------------------------------
  // A brand new creature.
  show(model) { this.settle(); this.glowing = null; this.actor.load(model); this.motion.play(this.playing); this.floor = shadowOf(this.actor); this.air = airOf(model.scene); this.habitat = model.habitat ?? this.habitat; this.view = { ...HOME, shift: [0, 0] }; this.fit(); this.touch(); if (this.calm) this.motion.settle = true; this.wake(); }
  // An edit: the creature stays, colours cross over and a new shape grows out of the old one.
  update(model) {
    if (!this.model) return this.show(model); this.settle(); this.glow(null); if (model === this.model) { this.touch(); this.wake(); return; } const next = this.other.load(model), old = this.actor, a = old.motion, b = next.motion; for (const k of ['t', 'phase', 'travel', 'beat', 'air', 'mode', 'settle', 'blinkAt', 'flickAt', 'wavelet', 'last', 'speed', 'wary']) b[k] = a[k]; Object.assign(b.w, a.w); Object.assign(b.look, a.look); b.glance = a.glance; if (a.legs.length === b.legs.length) b.legs.forEach((g, i) => { const o = a.legs[i]; g.x = g.home[0] + o.x - o.home[0]; g.z = g.home[2] + o.z - o.home[2]; g.down = o.down; g.from = o.from && [g.home[0] + o.from[0] - o.home[0], g.home[2] + o.from[1] - o.home[2]]; g.step = o.step && { a: o.step.a, from: [g.x, g.z] }; });
    next.pose(0); this.change = new Change(old, next); this.change.steps = this.change.prepare(); this.change.cam = [this.framing(), this.fit(model)]; this.frameFrom(this.change.cam[0]); this.air = airOf(model.scene); this.habitat = model.habitat ?? this.habitat; this.touch(); this.wake();
  }
  // A soft light on these parts while the answer to an edit is awaited.
  glow(parts) { if (!this.model) return; if (!parts || !parts.length) { if (!this.glowing) return; this.actor.dim(); this.glowing = null; this.touch(); this.wake(); return; } this.settle(); this.actor.light([].concat(parts)); this.glowing = { from: performance.now() }; this.touch(); this.wake(); }
  play(mode) { this.playing = ['walk', 'dance'].includes(mode) ? mode : 'rest'; this.motion?.play(this.playing); if (this.change) this.other.motion?.play(this.playing); this.touch(); this.wake(); }
  // Another place to stand in. The creature is not built again.
  place(habitat) { this.habitat = habitat; this.air = airOf(PLACES[habitat] || {}); if (this.model) { this.touch(); this.wake(); } else this.draw(); }
  leave() { this.settle(); this.actor.drop(); this.other.drop(); this.glowing = null; this.stop(); this.draw(); }
  reset() { Object.assign(this.view, HOME, { shift: [0, 0] }); this.still(); }
  picture({ width, height } = {}) {
    this.job++; const c = this.canvas; if (!width) { this.size(this.dpr()); this.paint(2); return new Promise((yes, no) => c.toBlob(b => { this.wake(); b ? yes(b) : no(new Error('The picture could not be saved.')); }, 'image/png')); }
    // Another size: framed for that size, drawn beside the screen.
    height ||= width; const own = document.createElement('canvas'); own.width = width; own.height = height; const keep = this.framing(), view = this.view, ctx = own.getContext('2d', { alpha: false }); this.view = { ...HOME, shift: [0, 0] }; this.fit(this.model, width, height, 0); this.paint(2, ctx); this.frameFrom(keep); this.view = view; this.wake(); return new Promise((yes, no) => own.toBlob(b => b ? yes(b) : no(new Error('The picture could not be saved.')), 'image/png'));
  }
  dispose() { this.off.forEach(f => f()); this.stop(); this.actor.drop(); this.other.drop(); }
  stop() { this.job++; clearTimeout(this.rest); cancelAnimationFrame(this.frame); this.frame = 0; }
  // --- Camera -----------------------------------------------------------------------------------------------------
  // Near enough to fill the view, far enough that no side ever leaves it while turning.
  fit(m = this.model, w = 0, h = 0, room = 118) {
    if (!m) return this.framing(); const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9], pts = []; for (const { pos } of [m.skin, ...(m.extras || []), ...(m.hair ? [m.hair] : [])]) for (let i = 0; i < pos.length; i += 3 * 41) { const p = [pos[i], pos[i + 1], pos[i + 2]]; pts.push(p); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
    this.centre = lo.map((v, k) => (v + hi[k]) / 2); const W = w || this.canvas.clientWidth || 1, H = h || this.canvas.clientHeight || 1, a = W / H, top = W < 560 && room ? 64 / H : .05, bottom = room ? clamp(room / H, .10, .24) : .05, tall = TAN * (1 - top - bottom) * .95, wide = TAN * a * .92; this.lift = (bottom - top); const { yaw, pitch } = HOME, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); let d = 1;
    // The first view fills the free space: step back until it fits, then level it, and again.
    for (let go = 0; go < 5; go++) { const flat = pts.map(p => { const x = p[0] - this.centre[0], y = p[1] - this.centre[1], z = p[2] - this.centre[2], f = x * sy + z * cy; return [x * cy - z * sy, y * cp - f * sp, f * cp + y * sp]; }); d = 0; for (const [x, y, near] of flat) d = Math.max(d, Math.abs(x) / wide + near, Math.abs(y) / tall + near); let a0 = 9, a1 = -9, b0 = 9, b1 = -9; for (const [x, y, near] of flat) { const q = y / (d - near), r = x / (d - near); a0 = Math.min(a0, q); a1 = Math.max(a1, q); b0 = Math.min(b0, r); b1 = Math.max(b1, r); } this.centre[1] += (a0 + a1) / 2 * d; const side = (b0 + b1) / 2 * d; this.centre[0] += cy * side; this.centre[2] -= sy * side; } this.dist = d; return this.framing();
  }
  framing() { return { centre: [...(this.centre || [0, .5, 0])], dist: this.dist || 5, lift: this.lift || 0 }; }
  frameFrom(a, b = a, k = 0) { this.centre = a.centre.map((v, i) => v + (b.centre[i] - v) * k); this.dist = a.dist + (b.dist - a.dist) * k; this.lift = a.lift + (b.lift - a.lift) * k; }
  camera() { const { yaw, pitch, zoom, shift } = this.view, d = (this.dist || 5) * (this.roomy || 1) / zoom, cp = Math.cos(pitch), Z = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp], X = [Math.cos(yaw), 0, -Math.sin(yaw)], Y = cross(Z, X), at = add(this.centre || [0, .5, 0], add(V3(X, shift[0]), V3(Y, shift[1]))), eye = add(at, V3(Z, d)); return { X, Y, Z, eye, d }; }
  // --- Drawing ----------------------------------------------------------------------------------------------------
  dpr() { return Math.min(2, Math.max(1, devicePixelRatio || 1)); }
  lens(W, H) { const c = this.camera(), lift = this.lift || 0, a = W / H, focal = H / 2 / TAN; return { ...c, dist: c.d, focal, cx: W / 2, cy: H / 2 - lift * H / 2, lift, tanX: TAN * a, tanY: TAN }; }
  size(k) { const c = this.canvas, w = Math.max(1, Math.round(c.clientWidth * k)), h = Math.max(1, Math.round(c.clientHeight * k)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  paint(over, ctx = this.ctx) {
    const c = ctx.canvas, W = c.width * over, H = c.height * over, cam = this.lens(W, H), s = this.actor.soft; s.size(W, H); for (const _ of s.frame(cam)); const q = this.change; if (q && q.ready) { const o = this.other.soft; o.size(W, H); for (const _ of o.frame(cam)); mix(o.rgba, s.rgba, W * H, q.colour); this.shown(ctx, cam, over > 1, o); } else this.shown(ctx, cam, over > 1, s);
  }
  shown(ctx, cam, half, soft = this.actor.soft) { if (this.floor) this.floor.travel = this.motion?.travel || 0; soft.present(ctx, cam, this.air, this.floor, half, performance.now() / 1000); if (this.glowing) this.halo(ctx, cam); }
  draw(k = this.scale) { const t = performance.now(); this.size(k); this.paint(1); this.stats.ms = performance.now() - t; this.stats.scale = this.scale; }
  halo(ctx, cam) { const l = this.actor.lamp; if (!l) return; const p = sub(l.at, cam.eye), w = -dot(p, cam.Z); if (w < .1) return; const W = ctx.canvas.width / (cam.cx * 2), x = (cam.cx + dot(p, cam.X) * cam.focal / w) * W, y = (cam.cy - dot(p, cam.Y) * cam.focal / w) * W, r = clamp(l.r * 2.4, .10, .55) * cam.focal / w * W, k = this.pulse || 0, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,186,110,${.30 * k})`); g.addColorStop(.5, `rgba(255,160,80,${.13 * k})`); g.addColorStop(1, 'rgba(255,150,70,0)'); ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore(); }

  // --- Time -------------------------------------------------------------------------------------------------------------
  touch() { this.touchedAt = performance.now(); if (this.motion && !this.calm) this.motion.settle = false; }
  // The camera moved: draw at once.
  still() { this.turnedAt = performance.now(); this.touch(); this.wake(); }
  wake() { this.job++; clearTimeout(this.rest); if (!this.frame && !document.hidden) { this.last = 0; this.frame = requestAnimationFrame(t => this.tick(t)); } }
  // A change that is still under way jumps to its end.
  settle() { const c = this.change; if (!c) return; this.change = null; c.end(); [this.actor, this.other] = [this.other, this.actor]; this.other.drop(); this.frameFrom(c.cam[1]); this.floor = shadowOf(this.actor); }
  tick(now) {
    this.frame = 0; const a = this.actor; if (!a.model) { this.draw(); return; } const turning = performance.now() - this.turnedAt < 170, idle = (performance.now() - this.touchedAt) / 1000, m = this.motion; if (idle > (this.playing === 'rest' ? IDLE : LONG) && !this.glowing) { m.settle = true; if (this.playing !== 'rest') this.play_ended(); } if (this.calm && this.playing === 'rest') m.settle = true;
    const alive = this.change || this.glowing || m.busy; if (!alive && !turning) { if (performance.now() - this.turnedAt < 200) { this.next(); return; } this.rested(); return; }
    if (this.last && now - this.last < (turning ? 0 : 27)) { this.next(); return; }                         // thirty pictures a second are plenty for a living thing
    const gap = this.last ? now - this.last : 33, dt = Math.min(.06, gap / 1000), t0 = performance.now(); if (this.last && gap < 400) this.pace(gap); this.last = now; if (alive) this.live(dt); const t1 = performance.now(); this.draw(); this.stats.pose = t1 - t0; this.loads.push(performance.now() - t0); this.next();
  }
  next() { if (!this.frame) this.frame = requestAnimationFrame(t => this.tick(t)); }
  play_ended() { this.playing = 'rest'; this.motion.play('rest'); this.onPlay?.('rest'); }
  live(dt) {
    const a = this.actor, c = this.change, want = { dance: 1.2, walk: 1.05 }[this.playing] || 1; this.roomy = (this.roomy || 1) + (want - (this.roomy || 1)) * (1 - Math.exp(-dt * 3)); if (Math.abs(this.roomy - want) < .002) this.roomy = want; a.pose(dt); if (this.glowing) { const t = (performance.now() - this.glowing.from) / 1000; this.pulse = Math.min(1, t * 2.5) * (.62 + .38 * Math.sin(t * 3.6 - 1.2)); a.pulse(this.pulse); }
    if (c) { if (!c.ready) { const t = performance.now(); let s; do s = c.steps.next(); while (!s.done && performance.now() - t < 12); if (s.done) { c.ready = true; c.start = performance.now(); } } else { this.other.pose(dt); c.at = Math.min(1, (performance.now() - c.start) / 1000 / (this.calm ? .3 : c.time)); c.shape(); const k = c.at * c.at * (3 - 2 * c.at); this.frameFrom(c.cam[0], c.cam[1], k); if (c.at >= 1) this.settle(); } }
    if (this.model) shadowOf(this.change?.at > .5 ? this.other : this.actor, this.floor);
  }
  // Keeps the picture as fine as this computer can draw in time.
  pace(gap) { this.times.push(gap); if (this.times.length > 14) this.times.shift(); this.stats.fps = 1000 / (this.times.reduce((a, b) => a + b) / this.times.length); if (this.loads.length < 10 || this.change) return; const s = [...this.loads].sort((a, b) => a - b), mid = s[s.length >> 1]; this.loads.length = 0; if (mid > 25 && this.scale > .45) this.scale = Math.max(.45, this.scale * Math.max(.8, Math.sqrt(22 / mid))); else if (mid < 14 && this.scale < 1) this.scale = Math.min(1, this.scale * 1.09); }
  // At rest: one clean picture at once, then the same one with smooth edges, made in short slices so the page never freezes.
  rested() {
    cancelAnimationFrame(this.frame); this.frame = 0; clearTimeout(this.rest); const job = ++this.job; this.draw(this.dpr()); if (!this.model) return; const t0 = performance.now(), c = this.canvas, W = c.width * 2, H = c.height * 2, cam = this.lens(W, H), soft = this.actor.soft; let work = 0; if (this.dpr() >= 1.75 || W * H > 1.5e7) { this.stats.sharp = this.stats.ms; return; }          // a dense phone screen needs no smoothing
    this.rest = setTimeout(() => { if (job !== this.job) return; soft.size(W, H); const steps = soft.frame(cam, 22), next = () => { if (job !== this.job) return; const t = performance.now(), done = steps.next().done; if (done) this.shown(this.ctx, cam, true); work += performance.now() - t; if (done) { this.stats.sharp = work; this.stats.wait = performance.now() - t0; } else setTimeout(next, 0); }; next(); }, 30);
  }

  // --- Hands and eyes -----------------------------------------------------------------------------------------------------
  // The creature looks where the cursor is, as if the cursor hung in the air between it and you.
  notice(cx, cy) {
    if (!this.model || this.calm) return; const m = this.motion, h = m.heads[0]; if (h === undefined) return; const { D, eye } = this.ray(cx, cy), at = add(eye, V3(D, this.dist / this.view.zoom * .62)), v = sub(at, m.P[h]), yaw = Math.atan2(v[0], v[2]), side = Math.abs(yaw), keen = side < 1.9 ? 1 : side < 2.6 ? (2.6 - side) / .7 : 0; this.touch(); m.gaze(clamp(yaw, -1.1, 1.1) * keen, Math.atan2(v[1], Math.hypot(v[0], v[2])) * keen); if (!this.frame) this.wake();
  }
  listen() {
    const c = this.canvas, on = (t, e, f, o) => { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)); }, fingers = new Map(); let travel = 0, gap = 0; c.style.touchAction = 'none';
    const zoom = k => { this.view.zoom = clamp(this.view.zoom * k, .5, 9); if (this.view.zoom < 1.02) this.view.shift = [0, 0]; this.still(); }, spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    on(c, 'pointerdown', e => { c.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) travel = 0; else gap = spread(); });
    on(c, 'pointermove', e => { const p = fingers.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') this.notice(e.clientX, e.clientY); return; } const dx = e.clientX - p[0], dy = e.clientY - p[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]); travel += Math.abs(dx) + Math.abs(dy); if (!this.model) return; if (fingers.size > 1) { const g = spread(); if (gap) zoom(g / gap); gap = g; travel += 99; return; } if (travel < 4) return; if (e.shiftKey || e.buttons === 2 || e.buttons === 4) { const k = 2 * TAN * this.dist / this.view.zoom / c.clientHeight; this.view.shift[0] = clamp(this.view.shift[0] - dx * k, -2, 2); this.view.shift[1] = clamp(this.view.shift[1] + dy * k, -2, 2); } else { this.view.yaw -= dx * .0085; this.view.pitch = clamp(this.view.pitch + dy * .0075, -1.5, 1.5); } this.still(); });
    const up = e => { if (!fingers.delete(e.pointerId)) return; gap = 0; if (e.type === 'pointerup' && travel < 6 && !fingers.size && this.model) { const part = this.partAt(e.clientX, e.clientY); if (!part) return; this.poke(e.clientX); this.onPart?.(part, { x: e.clientX, y: e.clientY }); } }; on(c, 'pointerup', up); on(c, 'pointercancel', up); on(c, 'contextmenu', e => e.preventDefault());
    on(c, 'wheel', e => { e.preventDefault(); if (this.model) zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016))); }, { passive: false }); on(c, 'dblclick', () => this.reset());
    on(c, 'keydown', e => { const k = { ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (k) { this.view.yaw += k[0]; this.view.pitch = clamp(this.view.pitch + k[1], -1.5, 1.5); this.still(); } else if (e.key === '+' || e.key === '=') zoom(1.15); else if (e.key === '-') zoom(1 / 1.15); else if (e.key === '0') this.reset(); else return; e.preventDefault(); });
    on(document, 'visibilitychange', () => { if (document.hidden) this.stop(); else if (this.model) { this.touch(); this.wake(); } });
    if (window.ResizeObserver) { const o = new ResizeObserver(() => { this.fit(); if (this.change) this.change.cam = [this.framing(), this.fit(this.other.model)]; if (this.model) this.still(); else this.draw(); }); o.observe(c); this.off.push(() => o.disconnect()); }
  }
  poke(cx) { if (this.calm || !this.model) return; const r = this.canvas.getBoundingClientRect(), s = (cx - r.left) / r.width * 2 - 1 - 0, m = this.motion; m.poke(s * Math.cos(this.view.yaw) >= 0 ? 1 : -1); this.touch(); this.wake(); }
  ray(cx, cy) { const r = this.canvas.getBoundingClientRect(), { X, Y, Z, eye } = this.camera(), a = r.width / r.height, x = ((cx - r.left) / r.width * 2 - 1) * TAN * a, y = (1 - (cy - r.top) / r.height * 2) * TAN - TAN * (this.lift || 0); return { eye, D: unit(add(add(V3(X, x), V3(Y, y)), V3(Z, -1))) }; }
  // Which part of the creature is under this point of the screen.
  partAt(cx, cy) {
    const { D, eye } = this.ray(cx, cy); let best = Infinity, name = null;
    const ray = (pos, tri, hit) => { for (let t = 0; t < tri.length; t += 3) { const i = tri[t] * 3, j = tri[t + 1] * 3, k = tri[t + 2] * 3, ax = pos[j] - pos[i], ay = pos[j + 1] - pos[i + 1], az = pos[j + 2] - pos[i + 2], bx = pos[k] - pos[i], by = pos[k + 1] - pos[i + 1], bz = pos[k + 2] - pos[i + 2], px = D[1] * bz - D[2] * by, py = D[2] * bx - D[0] * bz, pz = D[0] * by - D[1] * bx, det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-12) continue; const tx = eye[0] - pos[i], ty = eye[1] - pos[i + 1], tz = eye[2] - pos[i + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (D[0] * qx + D[1] * qy + D[2] * qz) / det; if (v < 0 || u + v > 1) continue; const w = (bx * qx + by * qy + bz * qz) / det; if (w > 0 && w < best) { best = w; name = hit(tri[t]); } } };
    for (const m of this.actor.meshes) if (m.kind !== 'hair') ray(m.e.pos, m.e.tri, i => partOf(m.e, i));
    for (const { e } of this.actor.eyes) { const o = sub(eye, e.at), b = dot(o, D), q = b * b - dot(o, o) + e.r * e.r * 1.6; if (q > 0 && -b - Math.sqrt(q) < best + e.r) { best = -b - Math.sqrt(q); name = 'eyes'; } } return name;
  }
}
const PLACES = { swamp: { ground: 'mud', water: .4 }, desert: { ground: 'sand' }, forest: { ground: 'leaves' }, snow: { ground: 'snow' }, water: { ground: 'sand', water: 1 }, cave: { ground: 'rock', name: 'cave' }, ruins: { ground: 'grass' }, studio: {} };
function airOf(scene = {}) {
  const base = AIR[scene.ground] || AIR.default, water = scene.water || 0, dark = /night|moon/.test(scene.name || '') ? .45 : /cave|dark/.test(scene.name || '') ? .6 : 1, t = scene.tint, l = t ? .3 * t[0] + .55 * t[1] + .15 * t[2] : 1, k = t ? .55 : 0, mixed = (c, j) => c.map((v, i) => { const g = v * (1 - k) + (t ? t[i] / l : 1) * (.3 * c[0] + .55 * c[1] + .15 * c[2]) * k; return g * g * dark * (water ? (j ? .62 : .5) : .82); });
  return { high: mixed(base[0], 0), low: mixed(base[1], 1), ground: mixed(base[2], 1) };
}
// The creature's shadow on the ground, drawn into a tiny soft picture; again for every step it takes.
function shadowOf(actor, f = null) {
  const size = 96, S = [.45, .30], sets = actor.meshes.filter(m => m.kind !== 'hair').map(m => m.e.pos); let n = 0; for (const p of sets) n += p.length / 3; const step = 3 * (f ? Math.max(1, Math.round(n / 9000)) : 1);
  if (!f) { const y = Math.min(0, actor.model.box?.min?.[1] ?? 0); let x0 = 9e9, x1 = -9e9, z0 = 9e9, z1 = -9e9; for (const p of sets) for (let i = 0; i < p.length; i += 9) { const h = p[i + 1] - y, x = p[i] - h * S[0], z = p[i + 2] - h * S[1]; x0 = Math.min(x0, x, p[i]); x1 = Math.max(x1, x, p[i]); z0 = Math.min(z0, z, p[i + 2]); z1 = Math.max(z1, z, p[i + 2]); } f = { size, data: new Float32Array(size * size), a: new Float32Array(size * size), b: new Float32Array(size * size), x: (x0 + x1) / 2, z: (z0 + z1) / 2, y, reach: Math.max(x1 - x0, z1 - z0) / 2 * 1.35 || 1, travel: 0 }; }
  const { a, b, x, z, y, reach } = f, k = size / 4 / reach, put = (t, px, pz, w) => { const u = ((px - x) * k + size / 2) | 0, v = ((pz - z) * k + size / 2) | 0; if (u >= 0 && v >= 0 && u < size && v < size) t[v * size + u] += w; }; a.fill(0); b.fill(0);
  for (const p of sets) for (let i = 0; i < p.length; i += step) { const h = p[i + 1] - y; put(a, p[i] - h * S[0], p[i + 2] - h * S[1], 1); if (h < .16) put(b, p[i], p[i + 2], (1 - h / .16) * 1.2); }
  for (const [t, r, n] of [[a, 2, 3], [b, 1, 3]]) { for (let i = 0; i < t.length; i++) if (t[i] > 1) t[i] = 1; for (let q = 0; q < n; q++) blur(t, size, r); } for (let i = 0; i < a.length; i++) f.data[i] = Math.min(1, a[i] * .62 + b[i] * .85); return f;
}
const LINE = new Float32Array(256);
function blur(f, n, r) { const t = LINE, w = 1 / (2 * r + 1); for (const [s, d] of [[1, n], [n, 1]]) for (let l = 0; l < n; l++) { const o = l * d; let q = 0; for (let j = 0; j <= r; j++) q += f[o + j * s]; for (let i = 0; i < n; i++) { t[i] = q * w; if (i + r + 1 < n) q += f[o + (i + r + 1) * s]; if (i - r >= 0) q -= f[o + (i - r) * s]; } for (let i = 0; i < n; i++) f[o + i * s] = t[i]; } }
