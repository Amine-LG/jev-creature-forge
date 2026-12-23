// Draws the finished creature with plain arithmetic, no graphics driver. Chrome's software WebGL crashes on some older
// processors and is slow on the rest; a mesh whose colour and light are already worked out needs neither.
import { drawn as current } from './quality.js';
import { BALL, PLAIN, SEE, TILT, balls } from './skin/matter.js';
import { Habitat, known, lightOf, prepare, ready } from './habitat.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), G = 1 / 2.2;
// Screen brightness of (texture value 0..255) x (light, already in screen steps), with bright parts rolled off softly.
const TOP = 1023, TONE = new Uint8Array(TOP + 1); for (let i = 0; i <= TOP; i++) { let c = (i / 256) ** 2.2 * 1.12; c = c * (1 + c * .10) / (1 + c * .74); TONE[i] = Math.min(255, Math.round(255 * c ** G)); }

// The same steps with the colour of the place in them: warm in the desert, blue-green under water. Costs nothing per point.
// Finer qualities also have deeper darks and clearer lights, from the same table.
const depth = v => { const t = v / 255; return 255 * (t + (t * t * (3 - 2 * t) - t) * .42); };
const casts = new Map(), mirrors = new Map(), castOf = place => { const rich = current() !== 'light', name = rich ? place + '+' : place; let c = casts.get(name); if (!c) { const L = lightOf(place), T = rich ? TONE.map(depth) : TONE, one = k => Uint8Array.from(T, v => Math.min(255, Math.round((v * L.cast[k]) * (1 - L.veil) + L.haze[k] * L.veil))); casts.set(name, c = known(place) ? { r: one(0), g: one(1), b: one(2) } : { r: T, g: T, b: T }); c.air = known(place) ? L : {}; c.balls = mirrors.get(place) || []; mirrors.set(place, c.balls); } return c; };
let TR = TONE, TG = TONE, TB = TONE; const wear = c => { TR = c.r; TG = c.g; TB = c.b; };

// Light and colour as screen steps, the smaller sizes of the painted skin, and what is paint, metal or glass: once for a creature, in the builder.
export function inked(m) {
  const steps = (L, C, k = 1) => { const o = new Float32Array(L.length); for (let i = 0; i < L.length; i++) o[i] = Math.min(4, Math.pow(Math.max(0, (C ? C[i] : 1) * L[i] * k), G)); return o; }, g = { ...m.skin, tri: facing(m.skin) }; sort(g, m.map);
  return { skin: { tri: g.tri, lit: steps(m.skin.light), plain: g.plain, stuff: g.stuff, through: g.through }, maps: levels(m.map), stuffs: stuffsOf(m.map.kind), density: density(m.skin, m.map.size), hair: m.hair && m.hair.tri.length ? { tri: m.hair.tri, lit: steps(m.hair.light, m.hair.color, 1.1) } : null, extras: (m.extras || []).filter(e => e.tri.length).map(e => ({ tri: e.twoSided !== false ? e.tri : facing(e), lit: steps(e.mat === 7 ? e.light.map(() => 1) : e.light, e.color) })) };
}

export class Soft {
  constructor() { this.W = this.H = 0; this.layer = document.createElement('canvas'); this.back = document.createElement('canvas'); this.back.width = 192; this.back.height = 108; this.drop(); }
  // Tells the creature where it stands, before a frame is drawn: colour of the light, and what polished things mirror.
  // Light and scenery change in the same moment: the light waits until the scenery is there, except for the very first place.
  place(habitat) {
    this.asked = habitat; const h = this.wish = this.mode && this.mode !== 'full' ? 'studio' : known(habitat) ? habitat : null, set = () => { this.habitat = h; this.cast = castOf(h); }; if (!h || !this.habitat || ready(h)) { set(); return h ? prepare(h) : Promise.resolve(); }
    return prepare(h).then(() => { if (this.wish === h) set(); });
  }
  // full: the living place it was given. simple: the creature and its soft shadow, and the page paints the room behind it;
  // where there is no page, in a saved picture (solid), a clean studio. off: the creature alone, on nothing at all.
  background(mode) { this.mode = mode === 'simple' || mode === 'off' ? mode : 'full'; return this.place(this.asked); }
  lightOf(habitat) { return lightOf(habitat); }
  size(W, H) { if (W * H > (this.z?.length || 0)) { this.z = new Float32Array(W * H); this.rgba = new Uint32Array(W * H); } this.W = W; this.H = H; }
  // Takes the few numbers a frame needs. The builder has worked them out already (inked), so a creature appears without holding up the page.
  load(m) {
    const ink = m.ink?.skin ? m.ink : inked(m), own = (e, { tri, lit }, map, dark = e.mat ? null : darkness(lit, e.uv, map)) => ({ ...e, tri, lit: lit.slice(), dark, screen: new Float32Array(e.pos.length), shine: e.glossAt || e.gloss > .15 || dark ? new Float32Array(e.pos.length / 3) : null, cap: e.mat ? new Float32Array(e.pos.length / 3 * 2) : null });
    const g = this.skin = own(m.skin, ink.skin, ink.maps.at(-1)); for (const k of ['plain', 'stuff', 'through']) g[k] = ink.skin[k]?.slice() || null; this.maps = ink.maps; this.density = ink.density; g.cap = g.stuff ? new Float32Array(g.pos.length / 3 * 2) : null; g.cap2 = g.through ? new Float32Array(g.cap.length) : null;
    this.hair = ink.hair ? own(m.hair, ink.hair) : null; this.hairMap = m.hairMap; this.extras = (m.extras || []).filter(e => e.tri.length).map((e, i) => own(e, ink.extras[i])); this.see = !!g.through || this.extras.some(e => SEE[e.mat]);
    this.eyes = (m.eyes || []).map(e => { const l = Math.hypot(...e.dir) || 1, Z = e.dir.map(v => v / l), h = Math.hypot(Z[0], Z[2]) || 1, X = [Z[2] / h, 0, -Z[0] / h], Y = [Z[1] * X[2], Z[2] * X[0] - Z[0] * X[2], -Z[1] * X[0]]; return { at: e.at, r: e.r, X, Y, Z }; }); this.glows = m.glow || null; this.stuffs = new Set([...ink.stuffs, ...this.extras.map(e => e.mat), m.eye?.mat].filter(Boolean)); this.eye = { iris: [.3, .18, .05], pupil: [.36, .36], ...m.eye }; this.eye.size ||= .8; this.eye.white ||= [.035, .024, .018];
  }
  drop() { this.stuffs = new Set(); this.skin = this.hair = this.maps = this.hairMap = null; this.extras = []; this.eyes = []; }
  // cam: right X, up Y, back Z, eye, focal (pixels per unit at distance 1), cx, cy. A generator, so a sharp picture can pause.
  *frame(cam, budget = Infinity) {
    const { W, H, z } = this, n = W * H, C = this.rgba; z.fill(0, 0, n); C.fill(0, 0, n); if (!this.skin) return; let t0 = performance.now(); this.cast = castOf(this.habitat || null); const light = this.cast.balls; for (const k of this.stuffs) light[k] ||= balls(this.cast.air, k)[k]; const pause = () => performance.now() - t0 > budget; wear(this.cast);
    const s = this.skin; project(s, cam); if (s.shine) glint(s, cam); const px = cam.focal / cam.dist, map = this.maps[clamp(Math.round(Math.log2(this.density / px) - .1), 0, this.maps.length - 1)];
    const part = budget === Infinity ? 1e9 : 9000, near = budget !== Infinity && px > this.density * .8, slow = () => { const y = pause(); return y; };
    for (let a = 0; a < s.plain.length; a += part * 3) { fillSkin(s, map, a, Math.min(s.plain.length, a + part * 3), z, C, W, H, near); if (slow()) { yield; t0 = performance.now(); wear(this.cast); } }
    if (s.stuff) { facingBall(s, cam); for (let a = 0; a < s.stuff.length; a += part * 3) { fillStuff(s, s.stuff, map, a, Math.min(s.stuff.length, a + part * 3), z, C, null, W, H, near, light); if (slow()) { yield; t0 = performance.now(); wear(this.cast); } } }
    for (const e of this.eyes) if (!s.through || e.Z[0] * cam.Z[0] + e.Z[1] * cam.Z[1] + e.Z[2] * cam.Z[2] > -.05) ball(e, this.eye, cam, z, C, W, H, light);
    for (const e of this.extras) { project(e, cam); if (e.shine) glint(e, cam); if (e.mat) { facingBall(e, cam); if (SEE[e.mat]) continue; fillCast(e, z, C, null, W, H, light[e.mat]); } else fillPlain(e, z, C, W, H); if (slow()) { yield; t0 = performance.now(); wear(this.cast); } }
    if (this.hair) { project(this.hair, cam); fillHair(this.hair, this.hairMap, z, C, W, H); if (slow()) { yield; t0 = performance.now(); wear(this.cast); } }
    // What you can see through comes last and is laid over everything behind it.
    if (this.see) { if (!this.under || this.under.length < n) this.under = new Uint32Array(this.rgba.length); const U = this.under; U.set(C.subarray(0, n)); if (s.through) { this.far = this.far?.length >= n ? this.far : new Float32Array(this.z.length); this.far.set(z.subarray(0, n)); const back = { ...s, cap: s.cap2 }; for (let a = 0; a < s.through.length; a += part * 3) { fillStuff(back, s.through, map, a, Math.min(s.through.length, a + part * 3), this.far, U, U, W, H, near, light, true); if (slow()) { yield; t0 = performance.now(); wear(this.cast); } } }
      if (s.through) for (let a = 0; a < s.through.length; a += part * 3) { fillStuff(s, s.through, map, a, Math.min(s.through.length, a + part * 3), z, C, U, W, H, near, light); if (slow()) { yield; t0 = performance.now(); wear(this.cast); } } for (const e of this.extras) if (SEE[e.mat]) { fillCast(e, z, C, U, W, H, light[e.mat]); if (slow()) { yield; t0 = performance.now(); wear(this.cast); } } }
  }
  // Puts the creature on its backdrop. half: the picture was drawn twice as large and is averaged down.
  // air: the name of a habitat, or three plain colours (high, low, ground). time, in seconds, moves the specks in the air.
  present(ctx, cam, air, floor, half, time = 0) {
    if (floor) floor.glow = this.glows;          // a creature of fire lights the ground it stands on
    const { W, back, layer } = this, w = ctx.canvas.width, h = ctx.canvas.height, bare = this.mode === 'off' || this.mode === 'simple' && !this.solid, place = !bare && known(air) ? this.world ||= new Habitat() : null; if (place && this.mode === 'simple') air = 'studio'; ctx.imageSmoothingEnabled = true; if (bare) { ctx.clearRect(0, 0, w, h); if (this.mode === 'simple' && this.skin && floor) this.shade(ctx, cam, floor); } else if (place) { place.draw(ctx, cam, air, floor, half, !!this.skin); place.drift(ctx, cam, air, floor, time, false); } else { this.backdrop(back, cam, air, floor); ctx.drawImage(back, 0, 0, w, h); } if (!this.skin) return;
    if (layer.width !== w || layer.height !== h) { layer.width = w; layer.height = h; } if (!this.image || this.image.width !== w || this.image.height !== h) { this.image = new ImageData(w, h); this.out = new Uint32Array(this.image.data.buffer); } const out = this.out, C = this.rgba;
    if (!half) out.set(C.subarray(0, w * h)); else for (let y = 0, i = 0; y < h; y++) { let a = y * 2 * W, b = a + W; for (let x = 0; x < w; x++, i++, a += 2, b += 2) {
      const p = C[a], q = C[a + 1], r = C[b], s = C[b + 1]; if (!(p | q | r | s)) { out[i] = 0; continue; } const c = (p >>> 24) + (q >>> 24) + (r >>> 24) + (s >>> 24);
      if (c === 1020) { out[i] = ((((p & 0xff00ff) + (q & 0xff00ff) + (r & 0xff00ff) + (s & 0xff00ff)) >>> 2) & 0xff00ff) | ((((p >>> 8 & 255) + (q >>> 8 & 255) + (r >>> 8 & 255) + (s >>> 8 & 255)) >>> 2) << 8) | 0xff000000; continue; }
      const e = p >>> 24, f = q >>> 24, g = r >>> 24, k = s >>> 24; out[i] = (((p & 255) * e + (q & 255) * f + (r & 255) * g + (s & 255) * k) / c) | (((p >>> 8 & 255) * e + (q >>> 8 & 255) * f + (r >>> 8 & 255) * g + (s >>> 8 & 255) * k) / c) << 8 | (((p >>> 16 & 255) * e + (q >>> 16 & 255) * f + (r >>> 16 & 255) * g + (s >>> 16 & 255) * k) / c) << 16 | (c >> 2) << 24; } }
    // Only the creature's own rectangle travels to the screen: the rest of the layer is empty.
    let x0 = w, x1 = -1, y0 = h, y1 = -1; for (let y = 0; y < h; y++) { const o = y * w; let a = 0; while (a < w && !out[o + a]) a++; if (a === w) continue; let b = w - 1; while (!out[o + b]) b--; if (a < x0) x0 = a; if (b > x1) x1 = b; if (y < y0) y0 = y; y1 = y; }
    if (x1 >= 0) { const W1 = x1 - x0 + 1, H1 = y1 - y0 + 1; layer.getContext('2d').putImageData(this.image, 0, 0, x0, y0, W1, H1); ctx.drawImage(layer, x0, y0, W1, H1, x0, y0, W1, H1); } if (place) place.drift(ctx, cam, air, floor, time, true);
  }
  // Only the shadow on the ground, dark and see-through.
  shade(ctx, cam, { x, y: fy, z, reach, size: S, data: D }) {
    const w0 = ctx.canvas.width, h0 = ctx.canvas.height, W = Math.min(w0, 260), H = Math.max(1, Math.round(W * h0 / w0)), c = this.dark ||= document.createElement('canvas'); if (c.width !== W || c.height !== H || !this.dim) { c.width = W; c.height = H; this.dim = new ImageData(W, H); this.ink = new Uint32Array(this.dim.data.buffer); }
    const { X, Y, Z, eye } = cam, px = this.ink, below = eye[1] - (fy || 0); px.fill(0); let top = H, end = -1; if (below > 0) for (let r = 0; r < H; r++) {
      const b = (1 - (r + .5) / H * 2 - cam.lift) * cam.tanY, dy = Y[1] * b - Z[1]; if (dy > -1e-4) continue; const t = -below / dy; let any = false; for (let q = 0, i = r * W; q < W; q++, i++) { const a = ((q + .5) / W * 2 - 1) * cam.tanX, u = ((eye[0] + (X[0] * a + Y[0] * b - Z[0]) * t - x) / reach * .25 + .5) * S - .5, v = ((eye[2] + (X[2] * a + Y[2] * b - Z[2]) * t - z) / reach * .25 + .5) * S - .5; if (u < 0 || v < 0 || u > S - 1.01 || v > S - 1.01) continue; const A = u | 0, B = v | 0, f = u - A, g = v - B, o = B * S + A, k = ((D[o] * (1 - f) + D[o + 1] * f) * (1 - g) + (D[o + S] * (1 - f) + D[o + S + 1] * f) * g) * 150 | 0; if (k) { px[i] = k << 24; any = true; } } if (any) { if (r < top) top = r; end = r; }
    }
    if (end < 0) return; ctx.imageSmoothingQuality = 'low'; const a = Math.max(0, top - 1), b = Math.min(H, end + 2); c.getContext('2d').putImageData(this.dim, 0, 0, 0, a, W, b - a); ctx.drawImage(c, 0, a, W, b - a, 0, a * h0 / H, w0, (b - a) * h0 / H);
  }
  // The place it stands in: soft air, a pool of ground and the creature's shadow. Drawn tiny and stretched, as it has no detail.
  backdrop(c, cam, air, floor) {
    const w = c.width, h = c.height, img = this.small ||= new ImageData(w, h), d = img.data, { X, Y, Z, eye } = cam, S = floor?.size, below = eye[1] - (floor?.y || 0), show = this.skin ? .80 : 0;
    for (let y = 0, i = 0; y < h; y++) { const sy = 1 - (y + .5) / h * 2; for (let x = 0; x < w; x++, i += 4) {
      const sx = (x + .5) / w * 2 - 1, k = clamp(sy * .5 + .5 + .06 * sx, 0, 1), a = sx * cam.tanX, b = (sy - cam.lift) * cam.tanY, dy = Y[1] * b - Z[1]; let r = air.low[0] + (air.high[0] - air.low[0]) * k, g = air.low[1] + (air.high[1] - air.low[1]) * k, u = air.low[2] + (air.high[2] - air.low[2]) * k;
      if (floor && below > 0 && dy < -1e-4) { const t = -below / dy, qx = (eye[0] + (X[0] * a + Y[0] * b - Z[0]) * t - floor.x) / floor.reach, qz = (eye[2] + (X[2] * a + Y[2] * b - Z[2]) * t - floor.z) / floor.reach, rr = qx * qx + qz * qz, f = Math.exp(-rr * .75) * .9; r += (air.ground[0] - r) * f; g += (air.ground[1] - g) * f; u += (air.ground[2] - u) * f;
        if (show && rr < 4) { const fx = clamp((qx * .25 + .5) * S - .5, 0, S - 1.01), fy = clamp((qz * .25 + .5) * S - .5, 0, S - 1.01), X0 = fx | 0, Y0 = fy | 0, p = fx - X0, q = fy - Y0, D = floor.data, o = Y0 * S + X0, v = 1 - show * ((D[o] * (1 - p) + D[o + 1] * p) * (1 - q) + (D[o + S] * (1 - p) + D[o + S + 1] * p) * q); r *= v; g *= v; u *= v; } }
      const v = 1 - .11 * (sx * sx + sy * sy), n = ((x * 7 + y * 13) & 3) * .25; d[i] = 255 * Math.pow(r * v, G) + n; d[i + 1] = 255 * Math.pow(g * v, G) + n; d[i + 2] = 255 * Math.pow(u * v, G) + n; d[i + 3] = 255; } } c.getContext('2d').putImageData(img, 0, 0);
  }
}
// Makes every triangle wind the way its normals point.
function facing({ pos: P, normal: N, tri }) { let good = 0; const T = tri.length; for (let t = 0; t < T; t += 3 * 13) { const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; good += Math.sign((uy * vz - uz * vy) * N[a] + (uz * vx - ux * vz) * N[a + 1] + (ux * vy - uy * vx) * N[a + 2]); } if (good >= 0) return tri; const o = new Uint32Array(T); for (let t = 0; t < T; t += 3) { o[t] = tri[t]; o[t + 1] = tri[t + 2]; o[t + 2] = tri[t + 1]; } return o; }
function density({ pos: P, uv, tri }, size) { let a = 0, b = 0; for (let t = 0; t < tri.length; t += 3 * 29) { const i = tri[t], j = tri[t + 1]; a += Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]); b += Math.hypot(uv[i * 2] - uv[j * 2], uv[i * 2 + 1] - uv[j * 2 + 1]) * size; } return b / (a || 1); }
// Which polished, clear or glowing stuffs are painted anywhere on it.
function stuffsOf(kind) { const seen = new Uint8Array(256); if (kind) for (let i = 0; i < kind.length; i++) seen[kind[i]] = 1; const out = new Set(); seen.forEach((on, k) => { if (on && k !== PLAIN && k >> 4) out.add(k >> 4); }); return [...out]; }
// The texture, packed, and its half, quarter and eighth sizes.
// The top byte says what the surface is made of (PLAIN for paint).
function levels({ size, color, kind }) { let data = new Uint32Array(color.buffer, color.byteOffset, size * size); if (kind) { data = data.slice(); for (let i = 0; i < data.length; i++) data[i] = data[i] & 0xffffff | kind[i] << 24; } const out = [{ size, data }]; for (let k = 0; k < 3; k++) { const a = out[k], n = a.size >> 1, d = new Uint32Array(n * n), s = a.data, w = a.size; for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) { const o = y * 2 * w + x * 2, p = s[o], q = s[o + 1], r = s[o + w], t = s[o + w + 1]; d[i] = ((((p & 0xff00ff) + (q & 0xff00ff) + (r & 0xff00ff) + (t & 0xff00ff)) >>> 2) & 0xff00ff) | (((p >>> 8 & 255) + (q >>> 8 & 255) + (r >>> 8 & 255) + (t >>> 8 & 255)) >>> 2) << 8 | p & 0xff000000; } out.push({ size: n, data: d }); } return out; }
// Splits the skin by what it is made of, so an ordinary animal is drawn exactly as before: g.plain (paint only), g.stuff
// (has some metal, glass and so on) and g.through (has something you can see through).
function sort(g, { size, kind }) {
  g.plain = g.tri; g.stuff = g.through = null; if (!kind) return; const { tri, uv } = g, T = tri.length / 3, n = uv.length / 2, some = new Uint8Array(n), see = new Uint8Array(n), full = new Uint8Array(n).fill(1), k = (u, v) => kind[Math.min(size - 1, v * size | 0) * size + Math.min(size - 1, u * size | 0)];
  for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], c = tri[t + 2]; for (const [p, q, r] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [.34, .33, .33], [.5, .5, 0], [0, .5, .5], [.5, 0, .5]]) { const m = k(uv[a * 2] * p + uv[b * 2] * q + uv[c * 2] * r, uv[a * 2 + 1] * p + uv[b * 2 + 1] * q + uv[c * 2 + 1] * r); if (m !== PLAIN) { some[a] = some[b] = some[c] = 1; if (SEE[m >> 4]) { see[a] = see[b] = see[c] = 1; continue; } } full[a] = full[b] = full[c] = 0; } }
  const A = [], B = [], D = []; for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], c = tri[t + 2], S = some[a] | some[b] | some[c]; if (!S) { A.push(a, b, c); continue; } if (!(full[a] & full[b] & full[c])) B.push(a, b, c); if (see[a] | see[b] | see[c]) D.push(a, b, c); }
  void T; g.plain = Uint32Array.from(A); g.stuff = Uint32Array.from(B); g.through = D.length ? Uint32Array.from(D) : null;
}
function project({ pos: P, screen: S }, { X, Y, Z, eye, focal, cx, cy }) { const ex = eye[0], ey = eye[1], ez = eye[2], a = X[0], c = X[2], d = Y[0], e = Y[1], f = Y[2], g = Z[0], h = Z[1], k = Z[2]; for (let i = 0; i < P.length; i += 3) { const x = P[i] - ex, y = P[i + 1] - ey, z = P[i + 2] - ez, w = -(x * g + y * h + z * k), q = w > .02 ? 1 / w : 0; S[i] = cx + (x * a + z * c) * focal * q; S[i + 1] = cy - (x * d + y * e + z * f) * focal * q; S[i + 2] = q; } }
// Wet and polished skin catches two lamps; worked out per corner for this view.
const LAMP = [[.62, .70, .36], [-.5, .75, .45]];
// How dark each corner comes out on screen (0: not dark, 1: black), from its light and, on a painted skin, the paint under it; null when
// nothing is dark. A black head on a black body is one shape without a rim of light, so dark corners get one (the finer renderer does the
// same in its shader).
function darkness(lit, uv, map) {
  const out = new Float32Array(lit.length / 3); let any = false;
  for (let i = 0; i < out.length; i++) { const o = i * 3, T = map ? map.data[(((uv[i * 2 + 1] * map.size) & map.size - 1) * map.size) + ((uv[i * 2] * map.size) & map.size - 1)] : 0xffffff, v = (T & 255) * lit[o] * (map ? .21 : 54) + (T >>> 8 & 255) * lit[o + 1] * (map ? .72 : 184) + (T >>> 16 & 255) * lit[o + 2] * (map ? .07 : 18); const d = Math.min(1, (125 - (map ? v : v / 255)) / 60); if (d > 0) { out[i] = d; any = true; } }
  return any ? out : null;
}
function glint({ pos: P, normal: N, shine, gloss = 0, glossAt, light, dark }, { eye }) { for (let i = 0; i < shine.length; i++) { const o = i * 3; let vx = eye[0] - P[o], vy = eye[1] - P[o + 1], vz = eye[2] - P[o + 2]; const l = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz); vx *= l; vy *= l; vz *= l; const nx = N[o], ny = N[o + 1], nz = N[o + 2], nv = nx * vx + ny * vy + nz * vz; if (nv < -.1) { shine[i] = 0; continue; } let s = 0; for (let k = 0; k < 2; k++) { const L = LAMP[k], hx = vx + L[0], hy = vy + L[1], hz = vz + L[2], q = Math.max(0, nx * hx + ny * hy + nz * hz) / Math.sqrt(hx * hx + hy * hy + hz * hz), a = q * q, b = a * a, c = b * b, d = c * c; s += k ? d * d * .20 : d * d * .62 + c * .10; } const f = 1 - Math.max(0, nv); shine[i] = 235 * (glossAt ? glossAt[i] : gloss) * (s * Math.min(1, .3 + .5 * light[o]) + f * f * f * .16) + (dark ? 270 * dark[i] * f * f * f * (.65 + .35 * Math.max(0, ny)) : 0); } }

// near: the skin fills the view, so texels are blended instead of picked.
function fillSkin({ plain: tri, screen: S, uv, lit: L, shine }, map, from, to, Zb, C, W, H, near) {
  const D = map.data, n = map.size, m = n - 1;
  for (let t = from; t < to; t += 3) {
    const a = tri[t], b = tri[t + 1], c = tri[t + 2], A = a * 3, B = b * 3, E = c * 3, x0 = S[A], y0 = S[A + 1], x1 = S[B] - x0, y1 = S[B + 1] - y0, x2 = S[E] - x0, y2 = S[E + 1] - y0, det = x2 * y1 - x1 * y2; if (!(det > 1e-6)) continue;
    const lx = x1 < x2 ? (x1 < 0 ? x1 : 0) : (x2 < 0 ? x2 : 0), hx = x1 > x2 ? (x1 > 0 ? x1 : 0) : (x2 > 0 ? x2 : 0), ly = y1 < y2 ? (y1 < 0 ? y1 : 0) : (y2 < 0 ? y2 : 0), hy = y1 > y2 ? (y1 > 0 ? y1 : 0) : (y2 > 0 ? y2 : 0); let X0 = Math.ceil(x0 + lx - .5), X1 = Math.floor(x0 + hx - .5), Y0 = Math.ceil(y0 + ly - .5), Y1 = Math.floor(y0 + hy - .5); if (X0 < 0) X0 = 0; if (Y0 < 0) Y0 = 0; if (X1 >= W) X1 = W - 1; if (Y1 >= H) Y1 = H - 1; if (X0 > X1 || Y0 > Y1) continue;
    const k = 1 / det, z0 = S[A + 2], z1 = S[B + 2] - z0, z2 = S[E + 2] - z0; if (z0 <= 0) continue; const u0 = uv[a * 2] * n, v0 = uv[a * 2 + 1] * n, u1 = uv[b * 2] * n - u0, v1 = uv[b * 2 + 1] * n - v0, u2 = uv[c * 2] * n - u0, v2 = uv[c * 2 + 1] * n - v0, r0 = L[A], g0 = L[A + 1], b0 = L[A + 2], r1 = L[B] - r0, g1 = L[B + 1] - g0, b1 = L[B + 2] - b0, r2 = L[E] - r0, g2 = L[E + 1] - g0, b2 = L[E + 2] - b0, dp = -y2 * k, dq = y1 * k;
    for (let y = Y0; y <= Y1; y++) {
      const py = y + .5 - y0, px = X0 + .5 - x0; let p = (x2 * py - px * y2) * k, q = (px * y1 - x1 * py) * k, i = y * W + X0; for (let x = X0; x <= X1; x++, i++, p += dp, q += dq) {
        if (p < -1e-5 || q < -1e-5 || p + q > 1.00001) continue; const z = z0 + z1 * p + z2 * q; if (z <= Zb[i]) continue; Zb[i] = z; let T; if (near) { const s = u0 + u1 * p + u2 * q - .5, t = v0 + v1 * p + v2 * q - .5, x = s | 0, y = t | 0, f = ((s - x) * 16) | 0, g = ((t - y) * 16) | 0, o = y * n + x, e = D[o], h = D[o + 1], j = D[o + n], l = D[o + n + 1], we = (16 - f) * (16 - g), wh = f * (16 - g), wj = (16 - f) * g, wl = f * g; T = ((e & 255) * we + (h & 255) * wh + (j & 255) * wj + (l & 255) * wl) >> 8 | (((e >>> 8 & 255) * we + (h >>> 8 & 255) * wh + (j >>> 8 & 255) * wj + (l >>> 8 & 255) * wl) >> 8) << 8 | (((e >>> 16 & 255) * we + (h >>> 16 & 255) * wh + (j >>> 16 & 255) * wj + (l >>> 16 & 255) * wl) >> 8) << 16; } else T = D[(((v0 + v1 * p + v2 * q) & m) * n) + ((u0 + u1 * p + u2 * q) & m)]; let R = (T & 255) * (r0 + r1 * p + r2 * q), g = (T >>> 8 & 255) * (g0 + g1 * p + g2 * q), u = (T >>> 16 & 255) * (b0 + b1 * p + b2 * q);
        if (shine) { const s = (shine[a] + (shine[b] - shine[a]) * p + (shine[c] - shine[a]) * q) * (.45 + (T >>> 8 & 255) * .0045); R += s; g += s; u += s; }
        C[i] = 0xff000000 | TB[u > 1023 ? 1023 : u | 0] << 16 | TG[g > 1023 ? 1023 : g | 0] << 8 | TR[R > 1023 ? 1023 : R | 0];
      }
    }
  }
}
// Which way each corner faces on screen: its place on the little picture of a ball.
function facingBall({ normal: N, cap, cap2, twoSided }, { X, Y, Z }) { for (let i = 0, o = 0; o < N.length; i += 2, o += 3) { const x = N[o], y = N[o + 1], z = N[o + 2]; let a = x * X[0] + y * X[1] + z * X[2], b = x * Y[0] + y * Y[1] + z * Y[2]; const c = x * Z[0] + y * Z[1] + z * Z[2]; if (c < 0) { if (twoSided) { a = -a; b = -b; } else { const l = 1 / (Math.sqrt(a * a + b * b) || 1); a *= l; b *= l; } } cap[i] = a; cap[i + 1] = b; if (cap2) { a = -(x * X[0] + y * X[1] + z * X[2]); b = -(x * Y[0] + y * Y[1] + z * Y[2]); if (c > 0) { const l = 1 / (Math.sqrt(a * a + b * b) || 1); a *= l; b *= l; } cap2[i] = a; cap2[i + 1] = b; } } }
const JX = new Float32Array(16), JY = new Float32Array(16); for (let j = 1; j < 16; j++) { const a = j * 2.39996, r = .45 + .55 * ((j * 7) % 15) / 15; JX[j] = Math.cos(a) * r; JY[j] = Math.sin(a) * r; }
const at = (nx, ny) => { const l = nx * nx + ny * ny; if (l > .97) { const k = .985 / Math.sqrt(l); nx *= k; ny *= k; } return (((1 - ny) * (BALL / 2) | 0) * BALL + ((nx + 1) * (BALL / 2) | 0)) * 6; };
// Lays colour r, g, u (screen steps) with solidity a over what was there.
const veil = (r, g, u, a, B) => { const R = TR[r > 1023 ? 1023 : r | 0], Q = TG[g > 1023 ? 1023 : g | 0], V = TB[u > 1023 ? 1023 : u | 0], b = B >>> 24; if (a > .995) return 0xff000000 | V << 16 | Q << 8 | R; if (!b) return (a * 255 | 0) << 24 | V << 16 | Q << 8 | R; const e = b / 255, o = a + e * (1 - a), p = a / o, q = 1 - p; return (o * 255 | 0) << 24 | ((V * p + (B >>> 16 & 255) * q) | 0) << 16 | ((Q * p + (B >>> 8 & 255) * q) | 0) << 8 | ((R * p + (B & 255) * q) | 0); };
// Skin with metal, glass and the like in it. Without U only the solid points are drawn, with U only the see-through ones.
function fillStuff({ screen: S, uv, lit: L, shine, cap }, tri, map, from, to, Zb, C, U, W, H, near, balls, back = false) {
  const D = map.data, n = map.size, m = n - 1, B1 = back ? 2 : 1, C1 = back ? 1 : 2;
  for (let t = from; t < to; t += 3) {
    const a = tri[t], b = tri[t + B1], c = tri[t + C1], A = a * 3, B = b * 3, E = c * 3, x0 = S[A], y0 = S[A + 1], x1 = S[B] - x0, y1 = S[B + 1] - y0, x2 = S[E] - x0, y2 = S[E + 1] - y0, det = x2 * y1 - x1 * y2; if (!(det > 1e-6) || S[A + 2] <= 0) continue;
    const X0 = Math.max(0, Math.ceil(x0 + Math.min(0, x1, x2) - .5)), X1 = Math.min(W - 1, Math.floor(x0 + Math.max(0, x1, x2) - .5)), Y0 = Math.max(0, Math.ceil(y0 + Math.min(0, y1, y2) - .5)), Y1 = Math.min(H - 1, Math.floor(y0 + Math.max(0, y1, y2) - .5)); if (X0 > X1 || Y0 > Y1) continue;
    const k = 1 / det, z0 = S[A + 2], z1 = S[B + 2] - z0, z2 = S[E + 2] - z0, u0 = uv[a * 2] * n, v0 = uv[a * 2 + 1] * n, u1 = uv[b * 2] * n - u0, v1 = uv[b * 2 + 1] * n - v0, u2 = uv[c * 2] * n - u0, v2 = uv[c * 2 + 1] * n - v0, r0 = L[A], g0 = L[A + 1], b0 = L[A + 2], r1 = L[B] - r0, g1 = L[B + 1] - g0, b1 = L[B + 2] - b0, r2 = L[E] - r0, g2 = L[E + 1] - g0, b2 = L[E + 2] - b0, n0 = cap[a * 2], m0 = cap[a * 2 + 1], n1 = cap[b * 2] - n0, m1 = cap[b * 2 + 1] - m0, n2 = cap[c * 2] - n0, m2 = cap[c * 2 + 1] - m0;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const px = x + .5 - x0, py = y + .5 - y0, p = (x2 * py - px * y2) * k, q = (px * y1 - x1 * py) * k; if (p < -1e-5 || q < -1e-5 || p + q > 1.00001) continue; const z = z0 + z1 * p + z2 * q, i = y * W + x; if (z <= Zb[i]) continue; const s = u0 + u1 * p + u2 * q, v = v0 + v1 * p + v2 * q, T = D[((v & m) * n) + (s & m)], K = T >>> 24, kd = K === PLAIN ? 0 : K >> 4; if (SEE[kd] ? !U : U) continue; Zb[i] = z;
      let e = T & 255, h = T >>> 8 & 255, j = T >>> 16 & 255; if (near) { const s0 = s - .5, v3 = v - .5, xx = s0 | 0, yy = v3 | 0, f = s0 - xx, g = v3 - yy, o = yy * n + xx, P = D[o], Q = D[o + 1], M = D[o + n], N = D[o + n + 1], wp = (1 - f) * (1 - g), wq = f * (1 - g), wm = (1 - f) * g, wn = f * g; e = (P & 255) * wp + (Q & 255) * wq + (M & 255) * wm + (N & 255) * wn; h = (P >>> 8 & 255) * wp + (Q >>> 8 & 255) * wq + (M >>> 8 & 255) * wm + (N >>> 8 & 255) * wn; j = (P >>> 16 & 255) * wp + (Q >>> 16 & 255) * wq + (M >>> 16 & 255) * wm + (N >>> 16 & 255) * wn; }
      const lr = r0 + r1 * p + r2 * q, lg = g0 + g1 * p + g2 * q, lb = b0 + b1 * p + b2 * q;
      if (!kd) { let R = e * lr, g = h * lg, u = j * lb; if (shine) { const s = (shine[a] + (shine[b] - shine[a]) * p + (shine[c] - shine[a]) * q) * (.45 + h * .0045); R += s; g += s; u += s; } C[i] = 0xff000000 | TB[u > 1023 ? 1023 : u | 0] << 16 | TG[g > 1023 ? 1023 : g | 0] << 8 | TR[R > 1023 ? 1023 : R | 0]; continue; }
      const F = balls[kd], w = TILT[kd], o = at(n0 + n1 * p + n2 * q + JX[K & 15] * w, m0 + m1 * p + m2 * q + JY[K & 15] * w), f = F[o + 5], add = F[o + 3], R = e * F[o] * (1 - f + f * lr) + add, g = h * F[o + 1] * (1 - f + f * lg) + add, u = j * F[o + 2] * (1 - f + f * lb) + add;
      if (U) C[i] = veil(R, g, u, kd === 8 ? F[o + 4] * (.35 + .65 * (K & 15) / 15) : F[o + 4], U[i]); else C[i] = 0xff000000 | TB[u > 1023 ? 1023 : u | 0] << 16 | TG[g > 1023 ? 1023 : g | 0] << 8 | TR[R > 1023 ? 1023 : R | 0];
    }
  }
}
// Wings, horns, shards: the same stuff on a mesh with a colour per corner. Crystal and ice break into flat facets.
function fillCast({ tri, screen: S, lit: L, cap, twoSided, mat }, Zb, C, U, W, H, F) {
  const w = mat === 4 || mat === 5 ? TILT[mat] * .6 : 0;
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t]; let b = tri[t + 1], c = tri[t + 2]; const A = a * 3; let B = b * 3, E = c * 3; const x0 = S[A], y0 = S[A + 1]; let x1 = S[B] - x0, y1 = S[B + 1] - y0, x2 = S[E] - x0, y2 = S[E + 1] - y0, det = x2 * y1 - x1 * y2; if (det < 0) { if (twoSided === false) continue; let q = b; b = c; c = q; q = B; B = E; E = q; q = x1; x1 = x2; x2 = q; q = y1; y1 = y2; y2 = q; det = -det; } if (!(det > 1e-6) || S[A + 2] <= 0) continue;
    const X0 = Math.max(0, Math.ceil(x0 + Math.min(0, x1, x2) - .5)), X1 = Math.min(W - 1, Math.floor(x0 + Math.max(0, x1, x2) - .5)), Y0 = Math.max(0, Math.ceil(y0 + Math.min(0, y1, y2) - .5)), Y1 = Math.min(H - 1, Math.floor(y0 + Math.max(0, y1, y2) - .5)); if (X0 > X1 || Y0 > Y1) continue; const k = 1 / det, z0 = S[A + 2], z1 = S[B + 2] - z0, z2 = S[E + 2] - z0, r0 = L[A], g0 = L[A + 1], b0 = L[A + 2], r1 = L[B] - r0, g1 = L[B + 1] - g0, b1 = L[B + 2] - b0, r2 = L[E] - r0, g2 = L[E + 1] - g0, b2 = L[E + 2] - b0, j = w ? 1 + (t / 3 >> 1) * 7 % 15 : 0, n0 = cap[a * 2] + JX[j] * w, m0 = cap[a * 2 + 1] + JY[j] * w, n1 = cap[b * 2] - cap[a * 2], m1 = cap[b * 2 + 1] - cap[a * 2 + 1], n2 = cap[c * 2] - cap[a * 2], m2 = cap[c * 2 + 1] - cap[a * 2 + 1];
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const px = x + .5 - x0, py = y + .5 - y0, p = (x2 * py - px * y2) * k, q = (px * y1 - x1 * py) * k; if (p < -1e-5 || q < -1e-5 || p + q > 1.00001) continue; const z = z0 + z1 * p + z2 * q, i = y * W + x; if (z <= Zb[i]) continue; Zb[i] = z; const o = at(n0 + n1 * p + n2 * q, m0 + m1 * p + m2 * q), add = F[o + 3], R = (r0 + r1 * p + r2 * q) * 255 * F[o] + add, g = (g0 + g1 * p + g2 * q) * 255 * F[o + 1] + add, u = (b0 + b1 * p + b2 * q) * 255 * F[o + 2] + add; C[i] = U ? veil(R, g, u, F[o + 4], U[i]) : 0xff000000 | TB[u > 1023 ? 1023 : u | 0] << 16 | TG[g > 1023 ? 1023 : g | 0] << 8 | TR[R > 1023 ? 1023 : R | 0]; }
  }
}
function fillPlain({ tri, screen: S, lit: L, shine, twoSided }, Zb, C, W, H) {
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t]; let b = tri[t + 1], c = tri[t + 2]; const A = a * 3; let B = b * 3, E = c * 3; const x0 = S[A], y0 = S[A + 1]; let x1 = S[B] - x0, y1 = S[B + 1] - y0, x2 = S[E] - x0, y2 = S[E + 1] - y0, det = x2 * y1 - x1 * y2; if (det < 0) { if (twoSided === false) continue; let q = b; b = c; c = q; q = B; B = E; E = q; q = x1; x1 = x2; x2 = q; q = y1; y1 = y2; y2 = q; det = -det; } if (!(det > 1e-6) || S[A + 2] <= 0) continue;
    const X0 = Math.max(0, Math.ceil(x0 + Math.min(0, x1, x2) - .5)), X1 = Math.min(W - 1, Math.floor(x0 + Math.max(0, x1, x2) - .5)), Y0 = Math.max(0, Math.ceil(y0 + Math.min(0, y1, y2) - .5)), Y1 = Math.min(H - 1, Math.floor(y0 + Math.max(0, y1, y2) - .5)), k = 1 / det, z0 = S[A + 2], z1 = S[B + 2] - z0, z2 = S[E + 2] - z0, r0 = L[A], g0 = L[A + 1], b0 = L[A + 2], r1 = L[B] - r0, g1 = L[B + 1] - g0, b1 = L[B + 2] - b0, r2 = L[E] - r0, g2 = L[E + 1] - g0, b2 = L[E + 2] - b0;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const px = x + .5 - x0, py = y + .5 - y0, p = (x2 * py - px * y2) * k, q = (px * y1 - x1 * py) * k; if (p < -1e-5 || q < -1e-5 || p + q > 1.00001) continue; const z = z0 + z1 * p + z2 * q, i = y * W + x; if (z <= Zb[i]) continue; Zb[i] = z; const s = shine ? shine[a] + (shine[b] - shine[a]) * p + (shine[c] - shine[a]) * q : 0; C[i] = 0xff000000 | TB[Math.min(1023, (b0 + b1 * p + b2 * q) * 255 + s) | 0] << 16 | TG[Math.min(1023, (g0 + g1 * p + g2 * q) * 255 + s) | 0] << 8 | TR[Math.min(1023, (r0 + r1 * p + r2 * q) * 255 + s) | 0]; }
  }
}
function fillHair({ tri, screen: S, uv, lit: L }, map, Zb, C, W, H) {
  const { width: w, height: h, data: D } = map;
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t]; let b = tri[t + 1], c = tri[t + 2]; const A = a * 3; let B = b * 3, E = c * 3; const x0 = S[A], y0 = S[A + 1]; let x1 = S[B] - x0, y1 = S[B + 1] - y0, x2 = S[E] - x0, y2 = S[E + 1] - y0, det = x2 * y1 - x1 * y2; if (det < 0) { let q = b; b = c; c = q; q = B; B = E; E = q; q = x1; x1 = x2; x2 = q; q = y1; y1 = y2; y2 = q; det = -det; } if (!(det > 1e-6) || S[A + 2] <= 0) continue;
    const X0 = Math.max(0, Math.ceil(x0 + Math.min(0, x1, x2) - .5)), X1 = Math.min(W - 1, Math.floor(x0 + Math.max(0, x1, x2) - .5)), Y0 = Math.max(0, Math.ceil(y0 + Math.min(0, y1, y2) - .5)), Y1 = Math.min(H - 1, Math.floor(y0 + Math.max(0, y1, y2) - .5)), k = 1 / det, z0 = S[A + 2], z1 = S[B + 2] - z0, z2 = S[E + 2] - z0, u0 = uv[a * 2] * w, v0 = uv[a * 2 + 1] * h, u1 = uv[b * 2] * w - u0, v1 = uv[b * 2 + 1] * h - v0, u2 = uv[c * 2] * w - u0, v2 = uv[c * 2 + 1] * h - v0, r0 = L[A], g0 = L[A + 1], b0 = L[A + 2], r1 = L[B] - r0, g1 = L[B + 1] - g0, b1 = L[B + 2] - b0, r2 = L[E] - r0, g2 = L[E + 1] - g0, b2 = L[E + 2] - b0;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const px = x + .5 - x0, py = y + .5 - y0, p = (x2 * py - px * y2) * k, q = (px * y1 - x1 * py) * k; if (p < 0 || q < 0 || p + q > 1) continue; const z = z0 + z1 * p + z2 * q, i = y * W + x; if (z <= Zb[i]) continue; const o = (Math.min(h - 1, (v0 + v1 * p + v2 * q) | 0) * w + Math.min(w - 1, (u0 + u1 * p + u2 * q) | 0)) * 4; if (D[o + 3] < 118) continue; Zb[i] = z; const l = D[o] * 1.12; C[i] = 0xff000000 | TB[Math.min(1023, (b0 + b1 * p + b2 * q) * l) | 0] << 16 | TG[Math.min(1023, (g0 + g1 * p + g2 * q) * l) | 0] << 8 | TR[Math.min(1023, (r0 + r1 * p + r2 * q) * l) | 0]; }
  }
}
// The six-sided cells of an insect's eye: dark lines between small domes.
const comb = (p, q) => { const row = Math.round(q / .87), x = p - (row & 1) * .5, dx = x - Math.round(x), dy = q - row * .87; return 1.1 - 2.6 * step(.30, .56, Math.hypot(dx, dy)) - .5 * dy; };
// One eye, drawn as a true ball: iris with fibres, pupil, white, the shade of the lid and two wet lights.
const step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function ball({ at: where, r, X: EX, Y: EY, Z: EZ }, { iris, pupil, size, white, mat, made, facets }, { X, Y, Z, eye, focal, cx, cy }, Zb, C, W, H, balls) {
  const o = where.map((v, k) => v - eye[k]), w = -(o[0] * Z[0] + o[1] * Z[1] + o[2] * Z[2]); if (w < r * 1.5) return; const q = 1 / w, sx = cx + (o[0] * X[0] + o[1] * X[1] + o[2] * X[2]) * focal * q, sy = cy - (o[0] * Y[0] + o[1] * Y[1] + o[2] * Y[2]) * focal * q, R = r * focal * q, far = Math.hypot(...o), V = o.map(v => -v / far), half = L => { const h = L.map((v, k) => v + V[k]), l = Math.hypot(...h); return h.map(v => v / l); }, h1 = half([.35, .72, .60]), h2 = half([-.55, .45, .55]), many = clamp(R / 4.5, 5, 9);
  for (let y = Math.max(0, Math.ceil(sy - R)); y <= Math.min(H - 1, sy + R); y++) for (let x = Math.max(0, Math.ceil(sx - R)); x <= Math.min(W - 1, sx + R); x++) {
    const a = (x + .5 - sx) / R, b = -(y + .5 - sy) / R, d = 1 - a * a - b * b; if (d < 0) continue; const c = Math.sqrt(d), i = y * W + x, z = 1 / (w - c * r); if (z <= Zb[i]) continue; Zb[i] = z; const nx = X[0] * a + Y[0] * b + Z[0] * c, ny = X[1] * a + Y[1] * b + Z[1] * c, nz = X[2] * a + Y[2] * b + Z[2] * c, u = nx * EX[0] + ny * EX[1] + nz * EX[2], v = nx * EY[0] + ny * EY[1] + nz * EY[2], f = nx * EZ[0] + ny * EZ[1] + nz * EZ[2], e = f > 0 ? Math.hypot(u, v) / size : 9, an = Math.atan2(v, u), fib = facets ? comb(Math.atan2(u, f) * many, Math.asin(clamp(v, -1, 1)) * many) : .5 + .25 * Math.sin(an * 23 + e * 5) + .25 * Math.sin(an * 41 - e * 9), edge = step(.72, 1, e), core = step(.93, 1.07, Math.hypot(u / size / pupil[0], v / size / pupil[1])), out = step(.96, 1.06, e), lid = .42 + .58 * step(.92, .15, v), s = 2.6 * step(.9935, .9975, nx * h1[0] + ny * h1[1] + nz * h1[2]) + .5 * step(.9925, .9975, nx * h2[0] + ny * h2[1] + nz * h2[2]); let col = 0xff000000;
    if (made) { const F = mat ? balls[mat] : null, o = F ? at(a, b) : 0, k = (.12 + .88 * core) * (.55 + .45 * lid); for (let j = 0; j < 3; j++) col |= TONE[Math.min(1023, F ? 255 * Math.pow(made[j], G) * F[o + j] * k + F[o + 3] : 255 * Math.pow(made[j] * (.35 + .9 * Math.max(0, .5 + .5 * b)) * (.85 + .3 * fib) * k * 1.4, G) + 60 * s) | 0] << (j * 8); C[i] = col; continue; }
    for (let k = 0; k < 3; k++) { let g = iris[k] * (1.25 + .55 * fib + .7 * step(.75, .35, e)); g += (iris[k] * .14 - g) * edge; g = .0015 + (g - .0015) * core; g += (white[k] * .58 - g) * out; g = g * lid * 1.75 + s + .012; col |= TONE[Math.min(1023, 255 * Math.pow(g, G)) | 0] << (k * 8); } C[i] = col;
  }
}
