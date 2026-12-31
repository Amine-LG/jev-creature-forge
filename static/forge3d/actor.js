// One creature on stage: its picture data (soft), its movement, and its corners as they stand right now.
import { inherit } from './dance.js';
import { mood, SUN } from './skin/light.js';
import { Motion, pose, swing, turned } from './motion.js';
import { faceNow, paint } from './machine/lights.js';
import { Surface, hide, matching, sameShape, towards } from './morph.js';
const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), PART_NAMES = ['head', 'muzzle', 'eyes', 'ears', 'neck', 'body', 'legs', 'feet', 'tail', 'coat', 'wings', 'horns', 'arms', 'belly', 'back', 'beak', 'fin', 'mane', 'shell', 'tusks', 'trunk'], EXTRA = [[/wing/, 'wings'], [/horn|antler|crest/, 'horns'], [/beak/, 'beak'], [/tusk/, 'tusks'], [/whisker|teeth/, 'muzzle'], [/sting|tail/, 'tail'], [/fin/, 'fin'], [/ear/, 'ears']];
export const partOf = (e, i) => e.parts ? PART_NAMES[e.parts[i]] : ArrayBuffer.isView(e.part) ? PART_NAMES[e.part[i]] : e.part || EXTRA.find(([k]) => k.test(e.name || ''))?.[1] || 'body';

export class Actor {
  constructor(soft) { this.soft = soft; this.model = null; this.meshes = []; this.eyes = []; }
  // motion: goes on in the movement of the same creature in another quality.
  load(model, motion = null) {
    const s = this.soft; this.model = model; this.born = this.air = null; s.load(model); this.motion = motion || new Motion(model); this.lit = null; const take = (e, kind) => { const m = { e, kind, tri: e.tri, pos: e.pos, normal: e.normal, joints: e.joints, weights: e.weights, out: new Float32Array(e.pos.length), outN: kind === 'hair' ? null : new Float32Array(e.pos.length) }; e.pos = m.out; if (m.outN) e.normal = m.outN; return m; };
    this.meshes = [take(s.skin, 'skin'), ...(s.hair ? [take(s.hair, 'hair')] : []), ...s.extras.map(e => take(e, 'extra'))]; this.skin = this.meshes[0]; this.eyes = s.eyes.map((e, i) => ({ e, bone: model.eyes[i]?.bone ?? 0, at: [...e.at], r: e.r, X: e.X, Y: e.Y, Z: e.Z, lids: this.lidsOf(e) })); this.pose(0); return this;
  }
  // Skin round each eye that slides over it in a blink: which corners, how far each goes, and how far shut is.
  lidsOf({ at, r, Z }) { const P = this.skin.pos, list = []; let open = 1.4; const X = [Z[2], 0, -Z[0]], l = Math.hypot(...X) || 1; for (let k = 0; k < 3; k++) X[k] /= l; const Y = [Z[1] * X[2] - Z[2] * X[1], Z[2] * X[0] - Z[0] * X[2], Z[0] * X[1] - Z[1] * X[0]]; for (let i = 0; i < P.length; i += 3) { const a = P[i] - at[0], b = P[i + 1] - at[1], c = P[i + 2] - at[2], d = Math.sqrt(a * a + b * b + c * c); if (d > r * 2.3) continue; const h = (a * Y[0] + b * Y[1] + c * Y[2]) / r, near = 1 - smooth((d / r - 1.12) / 1.18), w = near * (h > 0 ? 1 : -.32) * smooth((Math.abs(h) - .02) / .28); if (Math.abs(w) > .02) list.push(i, w); const front = (a * Z[0] + b * Z[1] + c * Z[2]) / r; if (h > .04 && front > .1 && d < r * 1.35 && Math.abs(a * X[0] + b * X[1] + c * X[2]) < .55 * r) open = Math.min(open, Math.atan2(h, front) / Math.max(.35, w)); } list.shut = clamp(open + .40, .4, 1.9); return list; }
  pose(dt) {
    const mo = this.motion, M = mo.update(dt); for (const m of this.meshes) if (m.e.live) paint(m.e, faceNow(this.model, mo), { look: mo.look, lids: mo.lids, time: mo.t, colour: this.model.machine?.glow, at: m.pos, lit: m.e.lit }); for (const m of this.meshes) if (!m.shared) pose(m, M, m.out, m.outN); this.relight(); const L = mo.look, own = mo.dancer && mo.eyeing, gx = own ? clamp(own.x, -.6, .6) : clamp((L.tx - L.x) * .5 + L.x * .12, -.45, .45), gy = own ? clamp(own.y, -.35, .35) : clamp((L.ty - L.y) * .5 + L.y * .12, -.3, .3), blink = mo.lids;
    for (const y of this.eyes) {
      const o = y.bone * 12, at = y.at, e = y.e, R = v => [M[o] * v[0] + M[o + 1] * v[1] + M[o + 2] * v[2], M[o + 4] * v[0] + M[o + 5] * v[1] + M[o + 6] * v[2], M[o + 8] * v[0] + M[o + 9] * v[1] + M[o + 10] * v[2]], p = R(at); e.at = [p[0] + M[o + 3], p[1] + M[o + 7], p[2] + M[o + 11]];
      const X = R(y.X), Y = R(y.Y), Z = R(y.Z); if (Math.abs(gx) + Math.abs(gy) > .003) { const z = [0, 1, 2].map(k => Z[k] + X[k] * gx + Y[k] * gy), l = Math.hypot(...z); e.Z = z.map(v => v / l); const d = X[0] * e.Z[0] + X[1] * e.Z[1] + X[2] * e.Z[2], x = X.map((v, k) => v - e.Z[k] * d), n = Math.hypot(...x); e.X = x.map(v => v / n); e.Y = [e.Z[1] * e.X[2] - e.Z[2] * e.X[1], e.Z[2] * e.X[0] - e.Z[0] * e.X[2], e.Z[0] * e.X[1] - e.Z[1] * e.X[0]]; } else { e.X = X; e.Y = Y; e.Z = Z; }
      if (blink > .01) { const P = this.skin.out, l = y.lids, [ax, ay, az] = X; for (let i = 0; i < l.length; i += 2) { const k = l[i], a = l[i + 1] * blink * l.shut, c = Math.cos(a), s = Math.sin(a), x = P[k] - e.at[0], q = P[k + 1] - e.at[1], z = P[k + 2] - e.at[2], d = (x * ax + q * ay + z * az) * (1 - c); let nx = x * c + (ay * z - az * q) * s + ax * d, ny = q * c + (az * x - ax * z) * s + ay * d, nz = z * c + (ax * q - ay * x) * s + az * d; const g = Math.max(1, y.r * 1.05 / (Math.hypot(nx, ny, nz) || 1)) ; P[k] = e.at[0] + nx * g; P[k + 1] = e.at[1] + ny * g; P[k + 2] = e.at[2] + nz * g; } }
    }
  }
  // The light on the skin was worked out for the pose it was born in. A limb thrown over the head shows a side that has only
  // known shade: the further a corner has turned, the more its light is worked out again, without shadows.
  relight() {
    const s = this.skin, L = s.e.lit; if (this.lit) return; if (!this.motion.dancer) { if (this.born) { L.set(this.born); this.born = null; } return; } const B = this.born ||= L.slice(), M = this.air ||= mood(this.model.scene, this.model.habitat), N = s.normal, O = s.outN, G = 1 / 2.2;
    for (let i = 0; i < N.length; i += 3) { const x = O[i], y = O[i + 1], z = O[i + 2], same = N[i] * x + N[i + 1] * y + N[i + 2] * z; if (same > .86) { L[i] = B[i]; L[i + 1] = B[i + 1]; L[i + 2] = B[i + 2]; continue; } const m = .9 * smooth((.86 - same) / .75), k = Math.max(0, x * SUN[0] + y * SUN[1] + z * SUN[2] + .22) / 1.22 * .72, up = (.5 + .5 * y) * .85, down = (.5 - .5 * y) * .9; for (let j = 0; j < 3; j++) { const t = Math.pow(M.sun[j] * k + M.sky[j] * up + M.ground[j] * down + .08, G); L[i + j] = B[i + j] + (t - B[i + j]) * m; } }
  }
  get surface() { return this.skin.surface ||= new Surface(this.skin.pos, this.skin.e.tri); }
  drop() { this.soft.drop(); this.model = null; this.meshes = []; this.eyes = []; }

  // --- a warm light on some parts while an answer is awaited --------------------------------------------------------
  light(parts) {
    this.dim(); if (!parts?.length) return; const want = new Set(parts), all = want.has('all') || want.has('coat'); this.lit = this.meshes.filter(m => m.kind !== 'hair').map(m => { const n = m.pos.length / 3, w = new Float32Array(n); let on = 0; for (let i = 0; i < n; i++) if (all || want.has(partOf(m.e, i))) { w[i] = 1; on++; } if (!on) return null; if (m.kind === 'skin' && !all) this.soften(w, m.e.tri, m.pos); const idx = []; for (let i = 0; i < n; i++) if (w[i] > .02) idx.push(i); return { m, w, idx, was: m.e.lit.slice() }; }).filter(Boolean);
    const h = this.soft.hair; if (h && this.lit.some(l => l.m.kind === 'skin')) { const s = this.lit.find(l => l.m.kind === 'skin'), S = this.surface, m = this.meshes.find(m => m.kind === 'hair'), n = m.pos.length / 3, w = new Float32Array(n), idx = []; let k = -1; for (let i = 0; i < n; i++) { if (i % 8 === 0) k = S.corner(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]); if (k >= 0 && s.w[k] > .02) { w[i] = s.w[k]; idx.push(i); } } this.lit.push({ m, w, idx, was: h.lit.slice() }); }
  }
  // No hard edge where the part ends.
  soften(w, tri, P) { const key = new Map(), n = w.length, id = new Int32Array(n); for (let i = 0; i < n; i++) { const k = `${P[i * 3].toFixed(4)},${P[i * 3 + 1].toFixed(4)},${P[i * 3 + 2].toFixed(4)}`; let v = key.get(k); if (v === undefined) key.set(k, v = i); id[i] = v; } const s = new Float32Array(n), c = new Float32Array(n); for (let go = 0; go < 5; go++) { s.fill(0); c.fill(0); for (let t = 0; t < tri.length; t += 3) { const a = id[tri[t]], b = id[tri[t + 1]], d = id[tri[t + 2]], v = w[a] + w[b] + w[d]; s[a] += v; s[b] += v; s[d] += v; c[a] += 3; c[b] += 3; c[d] += 3; } for (let i = 0; i < n; i++) if (id[i] === i && c[i]) w[i] = s[i] / c[i]; } for (let i = 0; i < n; i++) w[i] = w[id[i]]; }
  pulse(k) { for (const { m, w, idx, was } of this.lit || []) { const L = m.e.lit, a = .34 * k, r = .17 * k, g = .095 * k, b = .02 * k; for (const i of idx) { const o = i * 3, v = w[i], q = 1 + a * v; L[o] = was[o] * q + r * v; L[o + 1] = was[o + 1] * q + g * v; L[o + 2] = was[o + 2] * q + b * v; } } }
  dim() { for (const { m, was } of this.lit || []) m.e.lit.set(was); this.lit = null; }
  // Middle and size of the lit parts, for the halo.
  get lamp() { let n = 0; const c = [0, 0, 0], q = [0, 0, 0]; for (const { m, idx } of this.lit || []) if (m.kind !== 'hair') for (let j = 0; j < idx.length; j += 7) { const o = idx[j] * 3; for (let k = 0; k < 3; k++) { const v = m.out[o + k]; c[k] += v; q[k] += v * v; } n++; } if (!n) return null; let r = 0; for (let k = 0; k < 3; k++) { c[k] /= n; r += Math.max(0, q[k] / n - c[k] * c[k]); } return { at: c, r: Math.sqrt(r) }; }
}

// The change from one creature to the next. Both keep moving; `at` runs from 0 to 1.
export class Change {
  constructor(from, to) {
    this.from = from; this.to = to; this.at = 0; inherit(from.motion, to.motion); const twin = (m, others) => others.find(o => o.kind === m.kind && (m.kind !== 'extra' || o.e.name === m.e.name)); this.still = true; this.plan = [];
    for (const m of to.meshes) { const o = twin(m, from.meshes); if (o && !o.mate && sameShape(m, o)) { m.mate = o; o.mate = m; } }
    for (const [a, b] of [[to, from], [from, to]]) for (const m of a.meshes) if (!m.mate) { this.still = false; const o = twin(m, b.meshes); this.plan.push({ m, on: o && m.kind === 'extra' ? o : b.skin, away: a === from }); }
    this.eyes = to.eyes.map((y, i) => [y, from.eyes[i]]); if (from.eyes.length > to.eyes.length) for (const y of from.eyes.slice(to.eyes.length)) this.eyes.push([null, y]);
    // Limbs that both have turn into each other. One that only one of them has sprouts from the body, or draws back into it, whole.
    if (!this.still) {
      const U = to.motion.U, A = from.motion.limbs, B = to.motion.limbs, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), pairs = [], ka = new Map(), kb = new Map(); A.forEach((a, i) => B.forEach((b, j) => { const d = far(a.root, b.root), e = far(a.tip, b.tip); if (a.kind === 'head' || b.kind === 'head' ? a.kind === b.kind : a.soft === b.soft && a.root[0] * b.root[0] >= -1e-6 && d < .22 * U && e < .5 * U) pairs.push([d * 2 + e + (a.kind === b.kind ? 0 : .3 * U), i, j]); })); for (const [, i, j] of pairs.sort((x, y) => x[0] - y[0])) if (!ka.has(i) && !kb.has(j)) { ka.set(i, ka.size + 1); kb.set(j, ka.size); }
      // How each piece of one lies in the other: the same leg on a taller body, the same head on a longer neck.
      const chest = o => ({ root: o.motion.H[0], tip: o.motion.H[o.motion.name.chest ?? 0] }), both = [[chest(from), chest(to)]]; for (const [i, id] of ka) both[id] = [A[i]]; for (const [j, id] of kb) both[id].push(B[j]); this.lies = both.map(([a, b]) => [this.lie(a, b, U), this.lie(b, a, U)]);
      for (const [actor, limbs, kept] of [[from, A, ka], [to, B, kb]]) {
        const limb = new Map(), on = new Set(); limbs.forEach((l, i) => l.bones.forEach(b => { if (kept.has(i)) limb.set(b, kept.get(i)); else on.add(b); })); if (on.size) actor.motion.sprout = { on, size: actor === to ? 0 : 1 };
        for (const m of actor.meshes) { const { joints: J, weights: W } = m, n = J.length / 4, group = m.group = new Uint8Array(n), own = on.size ? new Float32Array(n) : null; for (let i = 0; i < n; i++) { let id = 0, most = .5; for (let k = i * 4; k < i * 4 + 4; k++) if (W[k]) { if (own && on.has(J[k])) own[i] += W[k]; if (W[k] >= most) { most = W[k]; id = limb.get(J[k]) || 0; } } group[i] = id; } const p = this.plan.find(p => p.m === m); if (p) p.own = own; }
      }
    }
    this.time = this.still ? .6 : .95; for (const m of [...to.meshes, ...from.meshes]) m.mate = null;
  }
  // From the frame of `a` to the frame of `b`, or nothing when they agree.
  lie(a, b, U) { const x = a.tip.map((v, k) => v - a.root[k]), y = b.tip.map((v, k) => v - b.root[k]), l = Math.hypot(...x), n = Math.hypot(...y); if (Math.hypot(...a.root.map((v, k) => v - b.root[k])) < .02 * U && Math.hypot(...a.tip.map((v, k) => v - b.tip[k])) < .03 * U) return null; return { from: a.root, to: b.root, size: l > .01 && n > .01 ? clamp(n / l, .3, 3) : 1, turn: l > .01 && n > .01 ? swing(x.map(v => v / l), y.map(v => v / n)) : [0, 0, 0, 1] }; }
  laid({ m, away }) { const P = m.pos, G = m.group, L = this.lies.map(l => l[away ? 0 : 1]); if (!G || !L.some(Boolean)) return P; const out = P.slice(); for (let i = 0; i < G.length; i++) { const l = L[G[i]]; if (!l) continue; const o = i * 3, q = turned(l.turn, [(P[o] - l.from[0]) * l.size, (P[o + 1] - l.from[1]) * l.size, (P[o + 2] - l.from[2]) * l.size]); out[o] = q[0] + l.to[0]; out[o + 1] = q[1] + l.to[1]; out[o + 2] = q[2] + l.to[2]; } return out; }
  // The costly part as plain data, so that a worker can do it; or here, cut into slices.
  job() { const surfaces = [], on = []; return { items: this.plan.map(p => { let k = on.indexOf(p.on); if (k < 0) { k = on.push(p.on) - 1; surfaces.push({ pos: p.on.pos, tri: p.on.tri, group: p.on.group }); } const e = p.m.e, hair = p.m.kind === 'hair'; p.lists = hair ? null : e.plain ? [e.plain, e.stuff, e.through].filter(l => l?.length) : [e.tri]; return { pos: p.m.pos, laid: this.laid(p), group: p.m.group, lock: hair && p.m.pos.length % 24 === 0 ? 8 : 1, on: k, lists: p.lists, big: .045 * this.to.motion.U }; }), surfaces }; }
  take(found) { found.forEach((m, i) => { this.plan[i].match = m; this.plan[i].room = new Float32Array(this.plan[i].m.pos.length); }); this.ready = true; }
  *prepare() { this.take(yield* matching(this.job())); }
  // Called when both are posed: every moving mesh is drawn from its own room.
  shape() {
    const k = smooth(this.at), grow = smooth(this.at / .65), go = smooth((this.at - .35) / .65);      // the new coat is up before the old one lies down
    for (const { m, on, match, room, away, own, lists } of this.plan) { const hair = m.kind === 'hair'; towards(room, m.out, match, on.out, away ? (hair ? go : k) : 1 - (hair ? grow : k), own); if (lists) hide(lists, match.torn, room); m.e.pos = room; }
    for (const [a, q] of [[this.to, k], [this.from, 1 - k]]) if (a.motion.sprout) a.motion.sprout.size = q;
   
    // An eye travels from where the old one was to where the new one goes; an extra one opens or closes.
    for (const [y, o] of this.eyes) { if (y && o) { const p = [0, 1, 2].map(c => o.e.at[c] + (y.e.at[c] - o.e.at[c]) * k), r = o.r + (y.r - o.r) * k; y.e.at = o.e.at = p; y.e.r = o.e.r = r; } else if (y) y.e.r = y.r * Math.max(.02, k); else o.e.r = o.r * Math.max(.02, 1 - k); }
  }
  get colour() { return smooth(this.at * 1.1); }
  end() { this.to.motion.sprout = this.from.motion.sprout = null; for (const { m, match, lists } of this.plan) { if (match && lists) hide(lists, match.torn, null); m.e.pos = m.out; } for (const y of this.to.eyes) y.e.r = y.r; }
}
