// Shows one finished creature. All the hard work (colour, light, hair) is already in the model, and soft.js draws it
// with plain arithmetic, so it needs no graphics card and no WebGL. Draws only when something changed: coarse while
// you turn it, sharp as soon as you stop.
import { Soft } from './soft.js';
const AIR = { default: [[.30, .33, .34], [.52, .53, .50], [.66, .63, .56]], snow: [[.42, .49, .56], [.68, .73, .77], [.86, .89, .92]], sand: [[.40, .42, .42], [.62, .58, .50], [.78, .69, .54]], leaves: [[.25, .27, .22], [.50, .47, .37], [.60, .49, .33]], mud: [[.27, .32, .33], [.49, .52, .49], [.50, .47, .39]], rock: [[.27, .30, .33], [.47, .49, .50], [.52, .51, .49]], grass: [[.29, .36, .36], [.55, .59, .50], [.50, .55, .34]] };
const V3 = (a, k) => a.map(v => v * k), add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => V3(a, 1 / (Math.hypot(...a) || 1)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const PARTS = ['head', 'muzzle', 'eyes', 'ears', 'neck', 'body', 'legs', 'feet', 'tail', 'coat', 'wings', 'horns'], EXTRA = [[/wing/, 'wings'], [/horn|antler|crest/, 'horns'], [/beak|whisker|tusk|teeth/, 'muzzle'], [/sting|tail/, 'tail'], [/ear/, 'ears']];
const HOME = { yaw: .66, pitch: .13, zoom: 1 }, TAN = Math.tan(13 * Math.PI / 180);

export class Viewer {
  constructor(canvas, { onPart = null } = {}) {
    this.canvas = canvas; this.onPart = onPart; this.model = null; this.view = { ...HOME, shift: [0, 0] }; this.stats = { fps: 0, ms: 0, sharp: 0, scale: 1 }; this.scale = .6; this.moving = 0; this.off = []; this.times = []; this.eyes = []; this.air = airOf(); this.job = 0;
    this.ctx = canvas.getContext('2d', { alpha: false }); if (!this.ctx) throw new Error('This browser cannot draw pictures. Please try another one.');
    this.soft = new Soft(); this.listen(); this.draw();
  }
  // --- What the page calls ----------------------------------------------------------------------------------------
  show(model) { this.model = model; this.soft.load(model); this.eyes = this.soft.eyes; this.floor = shadowOf(model); this.air = airOf(model.scene); this.view = { ...HOME, shift: [0, 0] }; this.fit(); this.moving = 0; this.rested(); }
  leave() { this.model = null; this.soft.drop(); this.eyes = []; this.job++; clearTimeout(this.rest); cancelAnimationFrame(this.frame); this.frame = 0; this.draw(); }
  reset() { Object.assign(this.view, HOME, { shift: [0, 0] }); this.still(); }
  picture() { this.job++; this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * this.dpr())); this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * this.dpr())); this.paint(2); return new Promise((yes, no) => this.canvas.toBlob(b => b ? yes(b) : no(new Error('The picture could not be saved.')), 'image/png')); }
  dispose() { this.off.forEach(f => f()); this.job++; clearTimeout(this.rest); cancelAnimationFrame(this.frame); this.soft.drop(); this.model = null; }
  // --- Camera -----------------------------------------------------------------------------------------------------
  // Near enough to fill the view, far enough that no side ever leaves it while turning.
  fit() {
    const m = this.model; if (!m) return; const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9], pts = []; for (const { pos } of [m.skin, ...(m.extras || []), ...(m.hair ? [m.hair] : [])]) for (let i = 0; i < pos.length; i += 3 * 41) { const p = [pos[i], pos[i + 1], pos[i + 2]]; pts.push(p); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }
    this.centre = lo.map((v, k) => (v + hi[k]) / 2); const W = this.canvas.clientWidth || 1, H = this.canvas.clientHeight || 1, a = W / H, top = .05, bottom = clamp(118 / H, .10, .24), tall = TAN * (1 - top - bottom) * .95, wide = TAN * a * .92; this.lift = (bottom - top); const { yaw, pitch } = HOME, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch); let d = 1;
    // The first view fills the free space: step back until it fits, then level it, and again.
    for (let go = 0; go < 5; go++) { const flat = pts.map(p => { const x = p[0] - this.centre[0], y = p[1] - this.centre[1], z = p[2] - this.centre[2], f = x * sy + z * cy; return [x * cy - z * sy, y * cp - f * sp, f * cp + y * sp]; }); d = 0; for (const [x, y, near] of flat) d = Math.max(d, Math.abs(x) / wide + near, Math.abs(y) / tall + near); let a0 = 9, a1 = -9, b0 = 9, b1 = -9; for (const [x, y, near] of flat) { const q = y / (d - near), r = x / (d - near); a0 = Math.min(a0, q); a1 = Math.max(a1, q); b0 = Math.min(b0, r); b1 = Math.max(b1, r); } this.centre[1] += (a0 + a1) / 2 * d; const side = (b0 + b1) / 2 * d; this.centre[0] += cy * side; this.centre[2] -= sy * side; } this.dist = d;
  }
  camera() { const { yaw, pitch, zoom, shift } = this.view, d = (this.dist || 5) / zoom, cp = Math.cos(pitch), Z = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp], X = [Math.cos(yaw), 0, -Math.sin(yaw)], Y = cross(Z, X), at = add(this.centre || [0, .5, 0], add(V3(X, shift[0]), V3(Y, shift[1]))), eye = add(at, V3(Z, d)); return { X, Y, Z, eye, d }; }
  // --- Drawing ----------------------------------------------------------------------------------------------------
  dpr() { return Math.min(2, Math.max(1, devicePixelRatio || 1)); }
  lens(W, H) { const c = this.camera(), lift = this.lift || 0, a = W / H, focal = H / 2 / TAN; return { ...c, dist: c.d, focal, cx: W / 2, cy: H / 2 - lift * H / 2, lift, tanX: TAN * a, tanY: TAN }; }
  size(k) { const c = this.canvas, w = Math.max(1, Math.round(c.clientWidth * k)), h = Math.max(1, Math.round(c.clientHeight * k)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } }
  paint(over) { const c = this.canvas, W = c.width * over, H = c.height * over, cam = this.lens(W, H); this.soft.size(W, H); for (const _ of this.soft.frame(cam)); this.soft.present(this.ctx, cam, this.air, this.floor, over > 1); }
  draw(k = this.scale) { const t = performance.now(); this.size(k); this.paint(1); this.stats.ms = performance.now() - t; this.stats.scale = this.scale; }
  // At rest: one clean picture at once, then the same one with smooth edges, made in short slices so the page never freezes.
  rested() {
    this.moving = 0; cancelAnimationFrame(this.frame); this.frame = 0; clearTimeout(this.rest); const job = ++this.job; this.draw(this.dpr()); if (!this.model) return; const t0 = performance.now(), c = this.canvas, W = c.width * 2, H = c.height * 2, cam = this.lens(W, H); let work = 0; if (this.dpr() >= 1.75 || W * H > 1.5e7) { this.stats.sharp = this.stats.ms; return; }          // a dense phone screen needs no smoothing
    setTimeout(() => { if (job !== this.job) return; this.soft.size(W, H); const steps = this.soft.frame(cam, 22), next = () => { if (job !== this.job) return; const t = performance.now(), done = steps.next().done; if (done) this.soft.present(this.ctx, cam, this.air, this.floor, true); work += performance.now() - t; if (done) { this.stats.sharp = work; this.stats.wait = performance.now() - t0; } else setTimeout(next, 0); }; next(); }, 30);
  }
  // Something moved: draw soon and coarsely, then sharply when it rests.
  still() { this.job++; this.request(); clearTimeout(this.rest); this.rest = setTimeout(() => this.rested(), 170); }
  request() {
    if (this.frame) return; this.frame = requestAnimationFrame(now => {
      this.frame = 0; if (this.moving) { const dt = now - this.moving; if (dt < 400) { this.times.push(dt); if (this.times.length > 12) this.times.shift(); const s = [...this.times].sort((a, b) => a - b), mid = s[s.length >> 1]; this.stats.fps = 1000 / (this.times.reduce((a, b) => a + b) / this.times.length); if (this.times.length > 5) { if (mid > 26 && this.stats.ms > 13 && this.scale > .5) { this.scale = Math.max(.5, this.scale * .86); this.times.length = 0; } else if (this.stats.ms < 10 && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.06); this.times.length = 0; } } } } this.moving = now; this.draw();
    });
  }
  listen() {
    const c = this.canvas, on = (t, e, f, o) => { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)); }, fingers = new Map(); let travel = 0, gap = 0; c.style.touchAction = 'none';
    const zoom = k => { this.view.zoom = clamp(this.view.zoom * k, .5, 9); if (this.view.zoom < 1.02) this.view.shift = [0, 0]; this.still(); }, spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    on(c, 'pointerdown', e => { c.setPointerCapture?.(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) travel = 0; else gap = spread(); });
    on(c, 'pointermove', e => { const p = fingers.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; fingers.set(e.pointerId, [e.clientX, e.clientY]); travel += Math.abs(dx) + Math.abs(dy); if (!this.model) return; if (fingers.size > 1) { const g = spread(); if (gap) zoom(g / gap); gap = g; travel += 99; return; } if (travel < 4) return; if (e.shiftKey || e.buttons === 2 || e.buttons === 4) { const k = 2 * TAN * this.dist / this.view.zoom / c.clientHeight; this.view.shift[0] = clamp(this.view.shift[0] - dx * k, -2, 2); this.view.shift[1] = clamp(this.view.shift[1] + dy * k, -2, 2); } else { this.view.yaw -= dx * .0085; this.view.pitch = clamp(this.view.pitch + dy * .0075, -1.5, 1.5); } this.still(); });
    const up = e => { if (!fingers.delete(e.pointerId)) return; gap = 0; if (e.type === 'pointerup' && travel < 6 && !fingers.size && this.model && this.onPart) { const part = this.partAt(e.clientX, e.clientY); if (part) this.onPart(part); } }; on(c, 'pointerup', up); on(c, 'pointercancel', up); on(c, 'contextmenu', e => e.preventDefault());
    on(c, 'wheel', e => { e.preventDefault(); if (this.model) zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016))); }, { passive: false }); on(c, 'dblclick', () => this.reset());
    on(c, 'keydown', e => { const k = { ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[e.key]; if (k) { this.view.yaw += k[0]; this.view.pitch = clamp(this.view.pitch + k[1], -1.5, 1.5); this.still(); } else if (e.key === '+' || e.key === '=') zoom(1.15); else if (e.key === '-') zoom(1 / 1.15); else if (e.key === '0') this.reset(); else return; e.preventDefault(); });
    if (window.ResizeObserver) { const o = new ResizeObserver(() => { this.fit(); this.still(); }); o.observe(c); this.off.push(() => o.disconnect()); }
  }
  // Which part of the creature is under this point of the screen.
  partAt(cx, cy) {
    const r = this.canvas.getBoundingClientRect(), { X, Y, Z, eye } = this.camera(), a = r.width / r.height, x = ((cx - r.left) / r.width * 2 - 1) * TAN * a, y = (1 - (cy - r.top) / r.height * 2) * TAN - TAN * (this.lift || 0), D = unit(add(add(V3(X, x), V3(Y, y)), V3(Z, -1))); let best = Infinity, name = null;
    const ray = (pos, tri, hit) => { for (let t = 0; t < tri.length; t += 3) { const i = tri[t] * 3, j = tri[t + 1] * 3, k = tri[t + 2] * 3, ax = pos[j] - pos[i], ay = pos[j + 1] - pos[i + 1], az = pos[j + 2] - pos[i + 2], bx = pos[k] - pos[i], by = pos[k + 1] - pos[i + 1], bz = pos[k + 2] - pos[i + 2], px = D[1] * bz - D[2] * by, py = D[2] * bx - D[0] * bz, pz = D[0] * by - D[1] * bx, det = ax * px + ay * py + az * pz; if (Math.abs(det) < 1e-12) continue; const tx = eye[0] - pos[i], ty = eye[1] - pos[i + 1], tz = eye[2] - pos[i + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const qx = ty * az - tz * ay, qy = tz * ax - tx * az, qz = tx * ay - ty * ax, v = (D[0] * qx + D[1] * qy + D[2] * qz) / det; if (v < 0 || u + v > 1) continue; const w = (bx * qx + by * qy + bz * qz) / det; if (w > 0 && w < best) { best = w; name = hit(tri[t]); } } };
    const m = this.model; ray(m.skin.pos, m.skin.tri, i => PARTS[m.skin.part[i]]); for (const e of m.extras || []) ray(e.pos, e.tri, () => e.part || EXTRA.find(([k]) => k.test(e.name))?.[1] || 'body');
    for (const e of this.eyes) { const o = sub(eye, e.at), b = dot(o, D), q = b * b - dot(o, o) + e.r * e.r * 1.6; if (q > 0 && -b - Math.sqrt(q) < best + e.r) { best = -b - Math.sqrt(q); name = 'eyes'; } } return name;
  }
}
function airOf(scene = {}) {
  const base = AIR[scene.ground] || AIR.default, water = scene.water || 0, dark = /night|moon/.test(scene.name || '') ? .45 : /cave|dark/.test(scene.name || '') ? .6 : 1, t = scene.tint, l = t ? .3 * t[0] + .55 * t[1] + .15 * t[2] : 1, k = t ? .55 : 0, mixed = (c, j) => c.map((v, i) => { const g = v * (1 - k) + (t ? t[i] / l : 1) * (.3 * c[0] + .55 * c[1] + .15 * c[2]) * k; return g * g * dark * (water ? (j ? .62 : .5) : .82); });
  return { high: mixed(base[0], 0), low: mixed(base[1], 1), ground: mixed(base[2], 1) };
}
// The creature's shadow on the ground, drawn once into a tiny soft picture.
function shadowOf(m) {
  const size = 128, a = new Float32Array(size * size), b = new Float32Array(size * size), min = m.box?.min || [0, 0, 0], y = Math.min(0, min[1]) || 0, sets = [m.skin, ...(m.extras || [])]; let x0 = 9e9, x1 = -9e9, z0 = 9e9, z1 = -9e9; const S = [.45, .30]; for (const { pos } of sets) for (let i = 0; i < pos.length; i += 9) { const h = pos[i + 1] - y, x = pos[i] - h * S[0], z = pos[i + 2] - h * S[1]; x0 = Math.min(x0, x, pos[i]); x1 = Math.max(x1, x, pos[i]); z0 = Math.min(z0, z, pos[i + 2]); z1 = Math.max(z1, z, pos[i + 2]); }
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, reach = Math.max(x1 - x0, z1 - z0) / 2 * 1.25 || 1, k = size / 4 / reach; const put = (f, px, pz, w) => { const u = ((px - x) * k + size / 2) | 0, v = ((pz - z) * k + size / 2) | 0; if (u >= 0 && v >= 0 && u < size && v < size) f[v * size + u] += w; };
  for (const { pos } of sets) for (let i = 0; i < pos.length; i += 3) { const h = pos[i + 1] - y; put(a, pos[i] - h * S[0], pos[i + 2] - h * S[1], 1); if (h < .16) put(b, pos[i], pos[i + 2], (1 - h / .16) * 1.2); }
  for (const [f, r, n] of [[a, 2, 3], [b, 1, 3]]) { for (let i = 0; i < f.length; i++) f[i] = Math.min(1, f[i]); for (let q = 0; q < n; q++) blur(f, size, r); }
  const data = new Float32Array(size * size); for (let i = 0; i < a.length; i++) data[i] = Math.min(1, a[i] * .62 + b[i] * .85); return { size, data, x, z, y, reach };
}
function blur(f, n, r) { const t = new Float32Array(n); for (const [s, d] of [[1, n], [n, 1]]) for (let l = 0; l < n; l++) { for (let i = 0; i < n; i++) { let q = 0, c = 0; for (let j = Math.max(0, i - r); j <= Math.min(n - 1, i + r); j++) { q += f[l * d + j * s]; c++; } t[i] = q / c; } for (let i = 0; i < n; i++) f[l * d + i * s] = t[i]; } }
