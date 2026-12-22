// The living view: owns the canvas, camera, quality and transitions. Knows nothing about Jev; it draws a phenotype.
import * as THREE from 'three';
import { Studio } from './studio.js';
import { TIERS } from './creature.js';
import { loadBody, planKey } from './bodies.js';
import { dress, framing, place, setting, table } from './apply.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const LADDER = ['lite', 'low', 'medium', 'high', 'ultra'];
const PART_OF = { ear_in: 'ears', ear_out: 'ears', nose: 'muzzle', lip: 'muzzle', bridge: 'muzzle', muzzle: 'muzzle', chin: 'muzzle', lid: 'eyes', eyering: 'eyes', browspot: 'eyes', cheek: 'head', forehead: 'head', tail: 'tail', tail_tip: 'tail', pad: 'feet', paw: 'feet', leg_lower: 'legs', leg_upper: 'legs', throat: 'neck', ruff: 'neck', nape: 'neck', belly: 'body', saddle: 'body', flank: 'body' };
const GAIT = { stalk: { cycle: 1.9, stride: .50, duty: .74, lift: .06, crouch: .6, headLow: .8 }, run: { cycle: .62, stride: .95, duty: .46, lift: .13 }, gallop: { cycle: .60, stride: 1.0, duty: .44, lift: .14 }, bound: { cycle: .72, stride: .85, duty: .48, lift: .13 }, trot: { cycle: .78, stride: .74, duty: .52, lift: .10 }, lumber: { cycle: 1.6, stride: .56, duty: .72, lift: .06 }, prowl: { cycle: 1.8, stride: .52, duty: .74, lift: .06, crouch: .35, headLow: .5 } };

export function gpuReason() {                       // null when 3D can run
  try {
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return 'This browser has no WebGL 2.'; const info = gl.getExtension('WEBGL_debug_renderer_info'), name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const ok = gl.getExtension('EXT_color_buffer_float'); gl.getExtension('WEBGL_lose_context')?.loseContext(); if (!ok) return 'This graphics chip cannot store the fur data.'; if (/swiftshader|llvmpipe|software/i.test(name) && !/[?&]force3d/.test(location.search)) return 'No graphics chip is available to this browser.'; return null;
  } catch { return 'This browser cannot start 3D graphics.'; }
}

export class View {
  constructor(canvas, { onPick, onQuality, onBusy } = {}) {
    Object.assign(this, { canvas, onPick, onQuality, onBusy, auto: true, running: false, still: matchMedia('(prefers-reduced-motion: reduce)').matches, want: null, goal: null, last: 0, frames: [], ceiling: 3, tier: 'medium', walkOn: false, chain: Promise.resolve() });
    this.studio = new Studio(canvas, { tier: this.tier, dpr: 1 }); this.fit(); this.bind(); new ResizeObserver(() => this.fit()).observe(canvas.parentElement);
  }
  fit() { const b = this.canvas.parentElement, w = Math.max(2, b.clientWidth), h = Math.max(2, b.clientHeight); this.studio.resize(w, h); if (this.creature && !this.focus) this.frameWhole(true); this.dirty = true; }
  // Several phenotypes arrive while Jev is still answering: they are shown in order, skipping any that are already outdated.
  show(ph, options = {}) { this.want = ph; return this.chain = this.chain.then(() => this.want === ph ? this.apply(ph, options) : null).catch(error => { console.error(error); this.failed = error; throw error; }); }
  async apply(ph, { instant = this.still } = {}) {
    const s = ph.scene, key = planKey(ph.plan), fresh = !this.creature || this.creature.family.name !== key || this.rebuild, set = JSON.stringify(s), quiet = this.wasBuilt; this.onBusy?.(fresh && !quiet);
    const body = await loadBody(ph.plan); this.onBusy?.(false); if (fresh || set !== this.set) this.dissolve(instant ? 0 : 900);
    if (set !== this.set) { await setting(this.studio, s); this.set = set; }
    this.studio.groundStyle.groundScale.value = clamp(ph.height_m / body.height, .4, 4);
    const coat = table(body.regionNames, ph.coat);
    if (fresh) { this.creature = this.studio.setCreature(body); this.rebuild = false; this.now = { coat: coat.slice() }; this.creature.setShape(); }
    const c = this.creature; this.ph = ph; this.wasBuilt = false; Object.assign(c.rig.style, { cycle: 1.05, stride: .62, duty: .64, lift: .07 }, GAIT[ph.movement] || {});
    await dress(c, { ...ph, coat: undefined }, fresh ? coat : null); c.rig.walkTarget = this.walkOn ? 1 : 0;
    // The first body sprouts from its trunk. Later answers melt the old body into the new one.
    const sprout = fresh && !instant && !this.seen, from = { coat: this.now.coat.slice(), grow: sprout ? .02 : fresh ? .55 : c.uniforms.grow.value, parts: fresh && !instant ? 0 : c.parts.growth ?? 1 }, longer = coat.some((v, i) => i % 12 === 3 && Math.abs(v - from.coat[i]) > .12 * Math.max(v, .004));
    const step = t => { const e = ease(t); if (sprout) c.rig.growth = t; if (!fresh) { for (let i = 0; i < coat.length; i++) this.now.coat[i] = lerp(from.coat[i], coat[i], e); c.cache.updateCoat(this.now.coat); } c.uniforms.grow.value = lerp(from.grow, 1, e); c.parts.growth = sprout ? clamp(e * 2 - 1, 0, 1) : lerp(from.parts, 1, e); if (t >= 1) { c.rig.growth = 1; if (longer && !fresh) c.buildStrands(this.now.coat); } this.dirty = true; };
    if (instant) { step(1); this.frameWhole(true); } else { step(0); this.tween = { t: 0, length: sprout ? 2.6 : 1.1, step }; if (!this.focus) this.frameWhole(fresh && !this.seen); } this.seen = true; this.start();
  }
  dissolve(ms) {                                    // melt the last picture into the new one
    if (!ms || !this.creature) return; const old = this.canvas, c = document.createElement('canvas'); c.width = old.width; c.height = old.height; c.className = 'melt'; c.getContext('2d').drawImage(old, 0, 0); old.after(c); requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transitionDuration = `${ms}ms`; c.style.opacity = 0; setTimeout(() => c.remove(), ms + 60); }));
  }
  hide() { this.want = null; this.running = false; this.focus = null; this.studio.shared.highlight.value.w = 0; }
  start() { if (this.running) return; this.running = true; this.last = 0; this.frames = []; requestAnimationFrame(t => this.tick(t)); }
  tick(now) {
    if (!this.running) return; requestAnimationFrame(t => this.tick(t)); const dt = this.last ? Math.min(.1, (now - this.last) / 1000) : .016, raw = now - this.last; this.last = now; if (document.hidden) return;
    if (this.still && !this.dirty) return; this.dirty = false;
    if (this.tween) { const w = this.tween; w.t = Math.min(1, w.t + dt / w.length); w.step(w.t); if (w.t >= 1) this.tween = null; }
    this.moveCamera(dt); this.glance(); this.studio.frame(this.still ? 0 : dt); if (this.settle > 0 || !this.moving) this.settle = Math.max(0, (this.settle || 0) - 1); if (this.moving) this.dirty = true; if (!this.tween) this.measure(raw);
  }
  // Quality: step down quickly when frames are slow, step up carefully, never bounce.
  measure(ms) {
    if (!this.auto || ms > 1500 || !ms) return; this.frames.push(ms); if (this.frames.length < 24) return; const a = this.frames.slice().sort((x, y) => x - y)[12], i = LADDER.indexOf(this.tier); this.fps = 1000 / a; this.frames = [];
    if (a > 30 && i > 0) { this.ceiling = i - 1; this.setTier(LADDER[a > 90 ? Math.max(0, i - 2) : i - 1]); } else if (a < 13 && i < this.ceiling) this.setTier(LADDER[i + 1]); else this.onQuality?.(this.tier, this.fps);
  }
  setTier(name, manual = false) {
    if (manual) { this.auto = name === 'auto'; if (this.auto) { this.ceiling = 4; name = this.tier; } } if (name === this.tier) { this.onQuality?.(this.tier, this.fps); return; } this.tier = name; this.studio.tierName = name; this.onQuality?.(name, 0); this.frames = [];
    if (this.ph) { const view = { ...this.studio.view, at: this.studio.view.at.clone() }, focus = this.focus; this.rebuild = this.wasBuilt = true; this.studio.resize(this.canvas.parentElement.clientWidth, this.canvas.parentElement.clientHeight); this.show(this.ph, { instant: true }).then(() => { Object.assign(this.studio.view, view); this.studio.view.at.copy(view.at); this.focus = focus; }); } else this.fit();
  }
  // Camera
  preset(name) { const s = this.studio, keep = { ...s.view, at: s.view.at.clone() }; place(s, framing(this.creature, name)); const g = { ...s.view, at: s.view.at.clone() }; Object.assign(s.view, keep); s.view.at.copy(keep.at); const a = s.camera.aspect; if (name !== 'face') { g.dist *= a < .8 ? 1.05 : 1.26; g.at.y -= a < .8 ? 0 : creatureDrop(this.creature); } return g; }
  frameWhole(now = false) { if (!this.creature) return; this.focus = null; this.goal = this.preset('three'); this.home = this.goal; if (now) { Object.assign(this.studio.view, this.goal); this.studio.view.at = this.goal.at.clone(); this.goal = null; } this.moving = true; this.dirty = true; this.studio.shared.highlight.value.w = 0; this.glow = 0; }
  moveCamera(dt) {
    const v = this.studio.view, g = this.goal, k = this.still ? 1 : 1 - Math.exp(-dt * 3.4), H = this.studio.shared.highlight.value; H.w = Math.abs(H.w - (this.glow || 0)) < .01 ? this.glow || 0 : lerp(H.w, this.glow || 0, k); if (!g) { this.moving = false; return; }
    let turn = (g.yaw - v.yaw) % (Math.PI * 2); if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2; v.yaw += turn * k; v.pitch = lerp(v.pitch, g.pitch, k); v.fov = lerp(v.fov, g.fov, k); v.dist = Math.exp(lerp(Math.log(v.dist), Math.log(g.dist), k)); v.at.lerp(g.at, k);
    this.moving = Math.abs(turn) + Math.abs(v.pitch - g.pitch) + Math.abs(v.dist / g.dist - 1) + v.at.distanceTo(g.at) > .002; if (!this.moving) this.goal = null;
  }
  zoom(f) { const g = this.goal || { ...this.studio.view, at: this.studio.view.at.clone() }, home = this.home?.dist || g.dist; this.goal = { ...g, dist: clamp(g.dist * f, home * .16, home * 1.5) }; this.moving = this.dirty = true; }
  turn(dx, dy) { const g = this.goal || { ...this.studio.view, at: this.studio.view.at.clone() }; this.goal = { ...g, yaw: g.yaw - dx * .006, pitch: clamp(g.pitch + dy * .004, -.03, 1.1) }; this.moving = this.dirty = true; }
  bind() {
    const el = this.canvas; let down = null;
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, far: 0 }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); this.pointer = [(e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; this.seenAt = performance.now(); if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down.far += Math.hypot(dx, dy); down.x = e.clientX; down.y = e.clientY; if (down.far > 5) this.turn(dx, dy); });
    el.addEventListener('pointerup', e => { if (down && down.far <= 5) { const r = el.getBoundingClientRect(); this.pick((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); } down = null; });
    el.addEventListener('pointercancel', () => { down = null; }); el.addEventListener('dblclick', () => { this.frameWhole(); this.onPick?.(null); });
    el.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0014)); }, { passive: false });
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
  pick(x, y) { if (!this.creature) return; const hit = this.partAt(x, y); if (!hit) { this.frameWhole(); this.onPick?.(null); return; } this.lookAt(hit.part, hit.at); this.onPick?.(hit.part); }
  // Glide to a named part and light it.
  lookAt(part, near = null) {
    const c = this.creature, F = c.family, U = F.unit, v = this.studio.view, list = [], p = this.skinned(), box = new THREE.Box3(), q = V();
    const item = c.parts.items.filter(i => i.name === part); if (item.length) for (const i of item) { i.mesh.geometry.computeBoundingBox(); box.union(i.mesh.geometry.boundingBox.clone().applyMatrix4(i.mesh.matrix)); }
    else { const side = near ? Math.sign(near.x) || 1 : Math.sign(Math.sin(v.yaw)) || 1, front = near ? near.z > this.bonePoint('spine2').z : true, limb = part === 'legs' || part === 'feet'; for (let i = 0; i < F.count; i += 5) { if (PART_OF[this.regionOf(i)] !== part) continue; q.fromArray(p, i * 3); if ((limb || part === 'ears' || part === 'eyes') && Math.sign(q.x) !== side) continue; if (limb && (q.z > this.bonePoint('spine2').z) !== front) continue; box.expandByPoint(q); } }
    if (box.isEmpty()) return false; const mid = box.getCenter(V()), size = Math.max(.07 * U, box.getSize(V()).length()), t = Math.tan(v.fov * Math.PI / 360) * 2, face = ['eyes', 'muzzle', 'head', 'ears', 'horns'].includes(part), way = Math.sign(near?.x || Math.sin(v.yaw)) || 1;
    const yaw = part === 'eyes' ? way * .62 : part === 'tail' ? way * 1.9 : face ? way * .5 : clamp(Math.abs(Math.atan2(Math.sin(v.yaw), Math.cos(v.yaw))), .6, 1.9) * way, fov = Math.min(v.fov, face ? 7 : 11), wide = Math.tan(fov * Math.PI / 360) * 2;
    this.goal = { yaw, pitch: part === 'feet' ? .10 : .05, fov, dist: size * 1.55 / wide / Math.min(1, this.studio.camera.aspect), at: mid.clone().add(V(0, -size * .16, 0)) }; this.focus = part; this.moving = this.dirty = true; void t;
    this.studio.shared.highlight.value.set(mid.x, mid.y, mid.z, this.studio.shared.highlight.value.w); this.studio.shared.highlightR.value = size * .62; this.glow = 1; return true;
  }
  walk(on) { this.walkOn = on; if (this.creature) this.creature.rig.walkTarget = on ? 1 : 0; }
  // One full-quality picture, whatever the live quality is. Used by "Save picture" and by Jev's optional look.
  async picture({ width = 1280, height = 800, type = 'image/jpeg', whole = true, tier = 'high' } = {}) {
    const S = this.studio, old = this.tier, keep = { ...S.view, at: S.view.at.clone() }, glow = S.shared.highlight.value.w; this.running = false; await this.chain; S.tierName = tier; S.resize(width, height); this.rebuild = this.wasBuilt = true; await this.apply(this.ph, { instant: true }); this.running = false; S.shared.highlight.value.w = 0; if (!whole) { Object.assign(S.view, keep); S.view.at.copy(keep.at); } this.creature.rig.blinkAt = S.time + 9; S.frame(0); S.frame(0); const url = this.canvas.toDataURL(type, .93);
    S.tierName = old; this.fit(); this.rebuild = this.wasBuilt = true; await this.apply(this.ph, { instant: true }); Object.assign(S.view, keep); S.view.at.copy(keep.at); this.goal = null; S.shared.highlight.value.w = glow; this.start(); return url;
  }
}
const creatureDrop = c => c.family.height * .17;     // room for the prompt bar below the animal
void TIERS;
