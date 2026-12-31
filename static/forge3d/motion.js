// How a creature moves. Nothing is recorded: rest, walk and dance are worked out from the skeleton it happens to have (two
// legs, eight, tentacles, none, wings, fins) and from its manner, which Jev judged: a proud beast and a nervous one share
// no step. Feet stay where they were put down until they are lifted. World axes: +Y up, +Z forward, +X the animal's left.
import { hang, swung } from './drape.js';
import { cue, perform, reprise } from './dance.js';
import { feel, films, fliesOf, fly, hover, hoverOf, ripple, springs, strokes } from './flight.js';
import { ribs } from './swim.js';
import { above, beneath } from './floor.js';
import { arms, carried, faster, first, follow, glide, paceOf, reaching, rolled, soles, step, wayOf } from './gait.js';
import { gears } from './machine/gears.js';
import { balance, carry, cruise } from './machine/ride.js';
import { clearHead, reachOut } from './reach.js';
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); }, mixed = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
const wave = (t, a, b) => Math.sin(t * a) * .6 + Math.sin(t * b + 1.7) * .4;                       // never repeats visibly
const CALM = { energy: .5, pride: .45, nerves: .25, weight: .45, grace: .5, menace: .25, play: .45, droop: 0 };          // droop: how far it hangs its head and shoulders
export const mannerOf = m => Object.fromEntries(Object.entries(CALM).map(([k, v]) => [k, Number.isFinite(m?.[k]) ? clamp(m[k]) : v]));

// --- turning ---------------------------------------------------------------------------------------------------------
export const len = Math.hypot, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = len(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const times = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const about = (n, a) => { const s = Math.sin(a / 2); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(a / 2)]; };
export const euler = (x, y, z) => { const a = Math.cos(x / 2), b = Math.cos(y / 2), c = Math.cos(z / 2), d = Math.sin(x / 2), e = Math.sin(y / 2), f = Math.sin(z / 2); return [d * b * c + a * e * f, a * e * c - d * b * f, a * b * f - d * e * c, a * b * c + d * e * f]; };     // Y, then X, then Z
export const swing = (a, b) => { const w = 1 + dot(a, b); if (w < 1e-6) return [1, 0, 0, 0]; const c = cross(a, b), l = 1 / Math.sqrt(c[0] ** 2 + c[1] ** 2 + c[2] ** 2 + w * w); return [c[0] * l, c[1] * l, c[2] * l, w * l]; };
const part = (q, k) => { const w = q[3] < 0 ? -1 : 1, x = [q[0] * k * w, q[1] * k * w, q[2] * k * w, 1 - k + q[3] * k * w], l = Math.sqrt(x[0] ** 2 + x[1] ** 2 + x[2] ** 2 + x[3] ** 2); return x.map(v => v / l); };
const between = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -k : k, x = a.map((v, i) => v * (1 - k) + b[i] * s), l = Math.hypot(...x) || 1; return x.map(v => v / l); };
export const turned = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };

// --- joints for parts that move by themselves ------------------------------------------------------------------------
// Wings and a scorpion's tail arrive fixed to one bone. They get a short chain of their own, so they can flap and curl.
export function joint(model, { pairs = 1 } = {}) {
  const bones = model.bones.map(b => ({ name: b.name, parent: b.parent, head: [...b.head], tail: [...b.tail] })), rig = model.rig = { ...model.rig, wings: [...(model.rig?.wings || [])], sting: model.rig?.sting || null };
  const hung = new Set(), grown = [], bent = [];
  for (const e of model.extras || []) {
    if (e.drape) { if (!hung.has(e.drape.id)) { hung.add(e.drape.id); (rig.drapes ||= []).push(hang(model.extras.filter(o => o.drape?.id === e.drape.id), bones)); } continue; }
    const n = e.pos.length / 3, P = e.pos, J = e.joints, W = e.weights, base = J[0]; if (n < 12) continue; let one = true; for (let i = 0; i < n && one; i++) if (W[i * 4] < .999 || J[i * 4] !== base) one = false; if (!one) continue; if (/^(moss|flowers|crystals|icicles)$/.test(e.name)) { grown.push([e, base]); continue; } if (/wing|tail|sting/.test(e.name) || e.name === 'feelers') bent.push([e, base]);
    const at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], chain = (name, pts) => pts.slice(0, -1).map((p, k) => { bones.push({ name: `${name}.${k}`, parent: k ? bones.length - 1 : base, head: p, tail: pts[k + 1] }); return bones.length - 1; });
    // half-way between two joints a corner follows both
    const tie = (i, ids, f) => { const k = clamp(Math.floor(f), 0, ids.length - 1), r = f - k, o = i * 4; let b = k, w = 1; if (r > .75 && k < ids.length - 1) { b = k + 1; w = 1 - (r - .75) * 2; } else if (r < .25 && k > 0) { b = k - 1; w = .5 + r * 2; } J[o] = ids[k]; W[o] = w; J[o + 1] = w < 1 ? ids[b] : 0; W[o + 1] = 1 - w; J[o + 2] = J[o + 3] = 0; W[o + 2] = W[o + 3] = 0; };
    if (/wing/.test(e.name)) {
      const half = n >> 1, sets = apart(e.tri, half, half % pairs ? 1 : pairs), per = half / sets; for (const side of [0, 1]) for (let p = 0; p < sets; p++) {
        const from = side * half + p * per, to = from + per; let far = 9e9, sum = 0; for (let i = from; i < to; i++) { far = Math.min(far, Math.abs(P[i * 3])); sum += P[i * 3]; } const s = Math.sign(sum) || 1, near = []; for (let i = from; i < to; i++) if (Math.abs(P[i * 3]) < far + .035 * model.unit) near.push(at(i)); const root = near.reduce((a, b) => plus(a, b), [0, 0, 0]).map(v => v / near.length); let tip = root, d = 0; for (let i = from; i < to; i++) { const q = at(i), l = len(...sub(q, root)); if (l > d) { d = l; tip = q; } }
        const along = sub(tip, root), l2 = dot(along, along) || 1, ids = chain(`wing#${p}.${s > 0 ? 'L' : 'R'}`, [0, .36, .68, 1].map(k => plus(root, along, k))); for (let i = from; i < to; i++) { const t = clamp(dot(sub(at(i), root), along) / l2); tie(i, ids, t < .36 ? t / .36 : t < .68 ? 1 + (t - .36) / .32 : 2 + (t - .68) / .32); } const l1 = Math.sqrt(l2), blade = [0, 0, 0]; for (let i = from; i < to; i++) { const q = sub(at(i), root), t = dot(q, along) / l2; for (let k = 0; k < 3; k++) blade[k] += (q[k] - along[k] * t) / per / l1; } const thin = Math.max(1, per >> 7), mesh = []; for (let i = from; i < to; i += thin) mesh.push(at(i)); rig.wings.push({ side: s, pair: p, bones: ids, blade, mesh });
      }
    } else if (e.name === 'feelers') {
      const half = n >> 1, K = 4; for (const side of [0, 1]) { const from = side * half, root = at(from), far = i => len(...sub(at(i), root)); let long = 0; for (let i = from; i < from + half; i++) long = Math.max(long, far(i)); const pts = Array.from({ length: K + 1 }, (_, k) => { const c = [0, 0, 0]; let m = 0; for (let i = from; i < from + half; i++) if (Math.abs(far(i) / long - k / K) < .05) { m++; for (let j = 0; j < 3; j++) c[j] += P[i * 3 + j]; } return m ? c.map(v => v / m) : root; }), s = Math.sign(pts[K][0]) || 1, ids = chain(`feeler.${s > 0 ? 'L' : 'R'}`, pts); for (let i = from; i < from + half; i++) tie(i, ids, far(i) / long * K); (rig.feelers ||= []).push({ side: s, bones: ids }); }
    } else if (/tail|sting/.test(e.name)) { const K = 6, pts = Array.from({ length: K + 1 }, (_, k) => { const a = clamp(Math.round((k / K - .02) * n), 0, n - 1), b = Math.min(n, Math.max(a + 1, Math.round((k / K + .02) * n))), c = [0, 0, 0]; for (let i = a; i < b; i++) for (let j = 0; j < 3; j++) c[j] += P[i * 3 + j] / (b - a); return c; }), ids = chain('sting', pts); for (let i = 0; i < n; i++) tie(i, ids, i / n * K); rig.sting = ids; }
  }
  // What grows on a wing or a tail bends with the place it grows on, or its leaves would hang in the air when the tail curls.
  for (const [e, base] of grown) for (const [on, b] of bent) { if (b !== base) continue; const m = on.pos.length / 3, step = Math.max(1, m >> 11), P = e.pos, Q = on.pos; for (let i = 0; i < P.length / 3; i++) { let near = (.05 * model.unit) ** 2, k = -1; for (let j = 0; j < m; j += step) { const d = (P[i * 3] - Q[j * 3]) ** 2 + (P[i * 3 + 1] - Q[j * 3 + 1]) ** 2 + (P[i * 3 + 2] - Q[j * 3 + 2]) ** 2; if (d < near) { near = d; k = j; } } if (k >= 0) for (let c = 0; c < 4; c++) { e.joints[i * 4 + c] = on.joints[k * 4 + c]; e.weights[i * 4 + c] = on.weights[k * 4 + c]; } } }
  ribs(model, bones, rig); model.bones = bones; return model;
}

// Fore and hind wings drawn one after the other in the same way are wings of their own, and may beat apart.
function apart(tri, half, sets) { const per = half / sets / 2; if (!tri || per % 1) return sets; let k = 0; while (k < tri.length && tri[k] < per && tri[k + 1] < per && tri[k + 2] < per) k += 3; if (k < 3 || k * 4 * sets !== tri.length) return sets; for (let i = 0; i < k; i++) if (tri[k + i] !== tri[i] + per) return sets; return sets * 2; }
// --- corners follow bones ----------------------------------------------------------------------------------------------
export function pose({ pos: P, normal: N, joints: J, weights: W }, M, outP, outN) {
  const n = P.length / 3; for (let i = 0; i < n; i++) {
    const o = i * 3, q = i * 4, w = W[q]; let m = J[q] * 12, a = M[m], b = M[m + 1], c = M[m + 2], d = M[m + 3], e = M[m + 4], f = M[m + 5], g = M[m + 6], h = M[m + 7], r = M[m + 8], s = M[m + 9], t = M[m + 10], u = M[m + 11];
    if (w < .999) { let sum = w; a *= w; b *= w; c *= w; d *= w; e *= w; f *= w; g *= w; h *= w; r *= w; s *= w; t *= w; u *= w; for (let k = 1; k < 4; k++) { const v = W[q + k]; if (v <= 0) continue; m = J[q + k] * 12; sum += v; a += M[m] * v; b += M[m + 1] * v; c += M[m + 2] * v; d += M[m + 3] * v; e += M[m + 4] * v; f += M[m + 5] * v; g += M[m + 6] * v; h += M[m + 7] * v; r += M[m + 8] * v; s += M[m + 9] * v; t += M[m + 10] * v; u += M[m + 11] * v; } if (sum < .999 || sum > 1.001) { if (!(sum > 0)) { outP[o] = P[o]; outP[o + 1] = P[o + 1]; outP[o + 2] = P[o + 2]; if (outN) { outN[o] = N[o]; outN[o + 1] = N[o + 1]; outN[o + 2] = N[o + 2]; } continue; } sum = 1 / sum; a *= sum; b *= sum; c *= sum; d *= sum; e *= sum; f *= sum; g *= sum; h *= sum; r *= sum; s *= sum; t *= sum; u *= sum; } }
    const x = P[o], y = P[o + 1], z = P[o + 2]; outP[o] = a * x + b * y + c * z + d; outP[o + 1] = e * x + f * y + g * z + h; outP[o + 2] = r * x + s * y + t * z + u;
    if (outN) { const nx = N[o], ny = N[o + 1], nz = N[o + 2]; outN[o] = a * nx + b * ny + c * nz; outN[o + 1] = e * nx + f * ny + g * nz; outN[o + 2] = r * nx + s * ny + t * nz; }
  }
}

// --- the mover -----------------------------------------------------------------------------------------------------------
const LOOP = 6;
export class Motion {
  // steady: no chance and no looking about, so that a loop closes (for the download).
  constructor(model, manner = model.manner, { steady = false } = {}) {
    this.steady = steady; this.model = model; this.m = mannerOf(manner); const B = this.bones = model.bones, n = this.n = B.length, rig = model.rig || {}; this.U = model.unit || 1; this.H = B.map(b => [...b.head]); this.parent = B.map((b, i) => b.parent !== i && b.parent < n ? b.parent : -1); this.name = Object.fromEntries(B.map((b, i) => [b.name, i]).reverse());
    this.L = B.map(() => [0, 0, 0, 1]); this.R = B.map(() => [0, 0, 0, 1]); this.P = B.map((_, i) => this.H[i]); this.M = new Float32Array(n * 12); this.swell = new Float32Array(n);
    const deep = i => { let d = 0; for (let p = this.parent[i]; p >= 0 && d < 200; p = this.parent[p]) d++; return d; }; this.order = B.map((_, i) => [deep(i), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
    this.all = rig.legs || legsByName(B); this.arms = (rig.arms || []).filter(a => !a.soft); this.held = model.extras; this.crouched = !!model.phenotype?.plan?.limbs?.some(l => /_rabbit$/.test(l.part)); this.fins = (rig.arms || []).filter(a => a.soft); this.drapes = (rig.drapes || []).map(D => ({ ...D, legs: D.legs.map(l => ({ ...l, rest: l.bones.map(i => this.H[i]) })) })); this.soft = this.all.filter(l => l.soft); this.feathers = model.phenotype?.cover === 'feathers'; const tail = B.map((b, i) => /^tail/.test(b.name) ? i : -1).filter(i => i >= 0); this.chains = rig.chains || (tail.length ? [{ kind: 'tail', bones: tail }] : []); this.upper = rig.upper || null; this.wings = rig.wings || []; this.sting = rig.sting || null; this.rays = [0, 1, 2, 3, 4].map(n => B.map((b, i) => b.name.startsWith(`ray#${n}.`) ? i : -1).filter(i => i >= 0)).filter(r => r.length > 1); this.feelers = [...(rig.feelers || []), ...(rig.chains || []).filter(c => c.kind === 'feeler' && /antenna|lure/.test(c.of)).map(c => ({ side: Math.sign(this.H[c.bones.at(-1)][0]) || 1, bones: c.bones }))]; this.veils = rig.veils || []; this.bell = rig.bell || null; this.give = rig.give ?? .30; this.girth = null; this.heading = 0;
    const named = r => B.map((b, i) => r.test(b.name) ? i : -1).filter(i => i >= 0); this.heads = named(/^head/); this.ears = named(/^ear/); this.spine = ['spine1', 'spine2', 'chest'].map(k => this.name[k]).filter(i => i !== undefined); this.necks = ['neck1', 'neck2'].map(k => this.name[k]).filter(i => i !== undefined); this.limb = new Set(); this.setLegs(); this.paddles = []; if (model.phenotype?.plan?.swims) { this.paddles = this.all.filter(l => !l.soft); this.all = this.all.filter(l => l.soft); this.setLegs(); this.limb.clear(); } soles(this, model); this.pace = this.legs.length ? paceOf(this, model) : null; this.ground = model.ground ??= groundOf(this, model); this.carry = []; this.hover = this.pace ? hoverOf(this, model) : null; if (model.phenotype?.flies) { this.film ||= model.phenotype.parts?.wings?.kind === 'insect' ? 'clear' : null; this.flies = fliesOf(this, model); } if (this.flies) this.hover = null; this.soar = +!!this.flies; this.sail = this.flaps = 0; this.springy = !!this.pace && !this.hover && springs(this); this.aloft = 0;
    this.span = sub(this.H[this.name.chest ?? 0], this.H[0]); this.span = len(...this.span) > .05 * this.U ? unit(this.span) : [0, 0, 1]; this.kind = this.legs.length ? 'legs' : this.soft.length > 2 ? 'ring' : 'none'; this.afloat = this.kind === 'none' && (!!model.phenotype?.plan?.swims || (model.box?.min?.[1] ?? 0) > .06 * this.U || this.fins.length > 0); this.lidless = model.eyes?.length > 0 && model.eyes.every(e => e.facets);
    this.gear = rig.gear || null; for (const [short, long] of Object.entries(this.gear?.names || {})) this.name[short] = this.name[long]; this.run = this.running = 0; this.way = wayOf(this, model); this.lidless ||= !!this.way?.gills; this.carry = carried(this, model); this.t = 0; this.w = { walk: 0, dance: 0, calm: 1 }; this.mode = 'rest'; this.settle = false; this.phase = 0; this.travel = 0; this.beat = 0; this.yaw = 0; this.look = { x: 0, y: 0, tx: 0, ty: 0, until: -9 }; this.glance = { x: 0, y: 0, next: 1 }; this.lids = 0; this.blinkAt = 1.4; this.blinkFrom = -9; this.flick = [0, 0]; this.flickAt = [1.8, 3.1]; this.poked = null; this.seed = 7; this.centre = [0, this.legs.length ? this.legs.reduce((a, g) => a + g.home[2], 0) / this.legs.length : ((model.box?.min?.[2] ?? 0) + (model.box?.max?.[2] ?? 0)) / 2]; this.update(0);
  }
  // Legs, arms, tentacles, tail and heads, each with where it starts and ends: so an edit can tell which ones are new.
  get limbs() { const seen = new Set(), out = []; for (const [kind, list] of [['leg', [...this.all, ...this.paddles]], ['arm', [...this.arms, ...this.fins]], ['tail', this.chains]]) for (const l of list) { if (l.bones.some(b => seen.has(b))) continue; l.bones.forEach(b => seen.add(b)); const a = this.H[l.bones[0]], b = this.bones[l.bones[l.bones.length - 1]].tail; out.push({ kind, soft: !!l.soft, bones: l.bones, root: a, tip: b }); }
    for (const h of this.heads) { if (seen.has(h)) continue; const on = new Set([h]); for (const i of this.order) if (on.has(this.parent[i]) && !seen.has(i)) on.add(i); out.push({ kind: 'head', soft: false, bones: [...on], root: this.H[h], tip: this.bones[h].tail }); } return out; }
  random() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  setLegs() {
    const hard = this.all.filter(l => !l.soft && l.bones.length >= 3); this.rows = new Set(hard.map(l => l.pair)).size || 1;
    this.legs = hard.map(l => {
      const b = l.bones, pts = b.map(i => this.H[i]), stiff = l.hard && b.length >= 4 ? this.hinges(b) : null, home = stiff ? stiff.toe : pts[pts.length - 1]; let reach = 0; for (let i = 1; i < (pts.length === 4 ? 3 : pts.length); i++) reach += len(...sub(pts[i], pts[i - 1])); b.forEach(i => this.limb.add(i));
      return { ...l, stiff, home, reach: stiff ? stiff.a + stiff.c : reach, tall: Math.max(.05, pts[0][1] - home[1]), wait: 0, x: home[0], z: home[2], up: 0, roll: 0, mu: 0, rho: 0, flown: 0, down: true, from: null, step: null, tuck: 0 };
    }); this.hip = this.legs.length ? this.legs.reduce((a, l) => a + l.tall, 0) / this.legs.length : .4 * this.U;
  }
  // A leg in a hard skin: it fans about its root as one piece, and folds at two hinges only, all in one upright plane. The foot of an insect is a piece of its own: it lies where it was set down and is peeled off over its claws.
  hinges(b) {
    const H = this.H, end = this.bones[b[b.length - 1]].tail, foot = b.length === 4 ? sub(H[b[3]], end) : null, toe = foot ? H[b[3]] : end, A = H[b[0]], F = H[b[1]], at = Math.min(3, b.length - 2), K = H[b[at]], flat = Math.atan2(toe[0] - A[0], toe[2] - A[2]), o = [Math.sin(flat), 0, Math.cos(flat)], out = p => [dot(sub(p, A), o), p[1] - A[1]], [fx, fy] = out(F), [kx, ky] = out(K), [tx, ty] = out(toe);
    return { toe: end, foot, over: foot && unit([-foot[2], 0, foot[0]]), at, flat, fx, fy, a: len(kx - fx, ky - fy), c: len(tx - kx, ty - ky), up: Math.atan2(ky - fy, kx - fx), down: Math.atan2(ty - ky, tx - kx) };
  }
  // An arm in a hard skin turns in its own upright plane, and sweeps from the shoulder.
  stiffArm(b, lift, sweep, fold) { const d = unit(sub(this.H[b[1]], this.H[b[0]])), n = unit(cross(d, [0, 1, 0])); this.turn(b[0], times(about([0, 1, 0], sweep), about(n, lift))); if (b[2] !== undefined) this.turn(b[2], about(n, fold)); }
  // What the page asks for.
  // to: { style, start, seed } for a dance (dance.js); { run: 1 } for a walk on two legs that is a run, and anything between 0 and 1. hear(event, detail), when set, is told of 'step' and 'move'.
  play(mode, to) { if (mode === 'dance' || this.mode === 'dance') cue(this, mode, to); if (mode === 'walk' && this.mode !== 'walk' && !this.w.walk && !this.steady && this.legs.length) this.phase = Math.floor(this.phase) + first(this); if (mode === 'walk' && to?.run !== undefined) this.run = clamp(to.run); this.mode = mode; }
  gaze(x, y, hold = 2.5) { this.look.gx = clamp(x, -1.15, 1.15); this.look.gy = clamp(y, -.6, .6); this.look.until = this.t + hold; }
  poke(side = 0) { const m = this.m, kind = [['hop', m.play * 1.1 + m.energy * .3], ['flinch', m.nerves * 1.5], ['lunge', m.menace * 1.35], ['huff', m.pride * 1.2], ['lean', m.weight * .8 + m.grace * .2]].sort((a, b) => b[1] - a[1])[0][0]; this.poked = { at: this.t, kind, side: Math.sign(side) || 1 }; return kind; }
  // Also when it only just has to begin: whoever has fallen asleep still gets up for a walk.
  get busy() { return !!this.poked || this.mode !== 'rest' || !this.settle || this.w.walk > 0 || this.w.dance > 0 || this.w.calm > 0 || Math.abs(this.look.x - this.look.tx) + Math.abs(this.look.y - this.look.ty) > .004 || this.legs.some(g => g.step); }
  // Moving fast enough to need many pictures a second: after a poke, on the way in or out of a walk, following the cursor.
  get brisk() { const L = this.look; return !!this.poked || this.w.walk > 0 || this.w.dance > 0 || this.soar > 0 && this.w.calm > 0 || this.legs.some(g => g.step) || this.t < L.until && Math.abs(L.x - L.tx) + Math.abs(L.y - L.ty) > .05; }
  // Speeds that close a six second loop, and the clock of slow waves: free on the page, tied to the step or the beat in a loop.
  whole(rate) { return this.steady ? Math.max(1, Math.round(rate * LOOP / TAU)) * TAU / LOOP : rate; }
  clock(rate, times = 1) { return !this.steady ? this.t * rate : this.mode === 'walk' ? this.phase * TAU * times : this.mode === 'dance' ? this.beat / 4 * TAU * times : this.t * this.whole(rate); }
  turn(i, q) { this.L[i] = times(this.L[i], q); }
  bend(i, x, y = 0, z = 0) { if (i !== undefined) this.turn(i, euler(x, y, z)); }

  update(dt) {
    const m = this.m, U = this.U, w = this.w, t = this.t += dt, k = r => 1 - Math.exp(-dt * r), goal = { walk: [+(this.mode === 'walk'), 3.4], dance: [+(this.mode === 'dance'), 3.8], calm: [+!this.settle, this.settle ? 2.4 : 4] };
    for (const q in goal) { w[q] += (goal[q][0] - w[q]) * k(goal[q][1]); if (w[q] < .004 && !goal[q][0]) w[q] = 0; else if (w[q] > .996 && goal[q][0]) w[q] = 1; }
    for (let i = 0; i < this.n; i++) { const l = this.L[i]; l[0] = l[1] = l[2] = 0; l[3] = 1; this.swell[i] = 0; } const walk = smooth(w.walk), dance = smooth(w.dance), calm = w.calm, still = calm * (1 - walk) * (1 - dance), root = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, air: 0 }; this.yaw = 0; this.flare = 0; this.jab = 0; for (const [b, x] of this.carry) this.bend(b, x);
    const live = this.steady ? 0 : 1; this.breathe(t, dt, calm, walk, dance); this.watch(t, dt, still, live, walk, dance); this.posture(root, 1 - dance * .5);
    this.stand(root, t, dt, still, live);
    if (this.run !== this.running) faster(this, dt); const ph = this.gait(root, dt, walk, live); arms(this, walk, dance, still); if (dance > 0) perform(this, root, dt, dance); if (!this.dancer) for (const g of this.legs) g.flown = 0; if (this.aloft) this.lift(root, this.aloft); if (this.poked) this.react(root, t);           // all of the dance, from the feet to the wing tips, is in dance.js; what follows fades out for it
    this.tails(t, still, walk, ph); if (this.film) films(this, t, dt, still, walk, dance); else this.flap(t, still * live, walk, dance, ph); if (this.feelers.length) feel(this, t, dt, still, walk, dance); if (this.gear) gears(this, dt, walk, dance); if (this.rays.length) ripple(this, t, walk, dance); if (this.soft.length && (this.kind !== 'ring' || walk < 1)) this.crawl(root, t, calm * (1 - dance), walk);
    if (this.gear?.ride) balance(this, root, dt, walk, dance); this.solve(root, dt, walk, dance); return this.M;
  }
  // Rest: now and then the weight settles on the other side, stays there for a while, and the free hip sinks; a heavy beast rests a hind foot on its toe.
  stand(root, t, dt, still, live) {
    const m = this.m, two = this.rows === 1, h = this.legs.length ? this.hip : .4 * this.U; if (!live) { const lean = still * Math.sin(t * TAU / LOOP) * (.012 + .012 * m.play); root.x += lean * this.U; root.rz += lean * .9; this.spine.forEach(i => this.bend(i, 0, 0, -lean * .5)); return; }
    const p = this.poise ||= { at: 0, v: 0, to: .5, next: 1.5 }; if (t > p.next) { p.next = t + (3 + this.random() * 5) * (1.25 - .75 * m.nerves + .4 * m.weight); p.to = this.random() < .22 ? 0 : (p.to > 0 ? -1 : 1) * (.55 + .45 * this.random()); } const w = 1.7 + 2.2 * m.nerves + .8 * m.energy - .6 * m.weight, e = Math.exp(-w * dt), d = p.at - p.to, c = p.v + w * d; p.at = p.to + (d + c * dt) * e; p.v = (p.v - w * c * dt) * e;
    const x = (p.at + .10 * wave(t, .7, 1.13)) * still, wide = this.legs.length ? Math.min(Math.abs(this.legs[0].home[0]), .16 * h) : 0, lean = x * (this.legs.length ? (two ? .34 : .20) * wide : .012 * h), roll = x * (two ? .040 : .014) * (1 - .4 * m.nerves); root.x += lean; root.rz += roll; root.y -= Math.abs(x) * .008 * h; root.ry += x * (two ? .03 : .008); this.spine.forEach(i => this.bend(i, 0, -x * (two ? .012 : 0), -roll * .42)); this.necks.forEach(i => this.bend(i, 0, 0, roll * .12));
    this.idle = this.rows < 3 ? x * smooth((m.weight - .3) / .4) * (1 - m.nerves) * still : 0;
  }
  breathe(t, dt, calm, walk, dance) { const m = this.m, rate = (1.5 + 1.5 * m.nerves + .8 * m.energy - .6 * m.weight) * (1 + .5 * walk + .5 * dance); this.air = (this.air ?? 0) + dt * rate; const q = this.steady ? t * this.whole(rate) : this.air, b = (.5 - .5 * Math.cos(q + .45 * Math.sin(q))) * calm * (this.steady ? 1 - Math.max(walk, dance) : 1), chest = this.upper ? this.upper.ids.slice(1, 4) : this.spine; if (this.way?.gills) return; chest.forEach((i, n) => { if (this.steady) this.bend(i, -.012 * b); else this.swell[i] = b * [.018, .034, .026][n] * (1 + .5 * m.weight); }); if (!this.upper) this.bend(this.necks[0], -.018 * b); }
  watch(t, dt, still, live, walk, dance) {
    const m = this.m, L = this.look, g = this.glance, jumpy = m.nerves > .5; if (t > g.next && live) { g.next = t + (jumpy ? .5 + this.random() * 1.4 : 1.8 + this.random() * 3.4 + 2 * m.weight); g.x = (this.random() - .5) * (jumpy ? 1.7 : 1.0 - .4 * m.menace); g.y = (this.random() - .45) * .3; }
    const own = t < L.until, wide = (this.way?.swim ? .35 : 1) * (own ? 1 - .5 * walk - .8 * dance : still); if (!live) { g.x = .32 * Math.sin(t * TAU / LOOP + .6) + .2 * Math.sin(t * TAU / LOOP * 2); g.y = .06 * Math.sin(t * TAU / LOOP * 3); } L.tx = (own ? L.gx : g.x) * wide; L.ty = (own ? L.gy : g.y) * wide; const r = !live ? 1 : 1 - Math.exp(-dt * (own ? 5 : jumpy ? 11 : 2.2 + 2 * m.energy)); L.x += (L.tx - L.x) * r; L.y += (L.ty - L.y) * r;
    const neck = this.upper ? this.upper.ids.slice(4, 6) : this.necks, share = neck.length ? .27 : 0; neck.forEach(i => this.bend(i, -L.y * .2, L.x * share)); this.heads.forEach((h, i) => { const mine = i ? .12 * wave(t + i * 4, .5, .8) * still * live : 0; this.bend(h, -L.y * .45 + mine * .4, L.x * (1 - share * 2) * .8 + mine, -L.x * .10); });
    this.lids = 0; if (live) { if (t > this.blinkAt && !this.settle) { this.blinkFrom = t; this.blinkAt = t + (.9 + this.random() * (jumpy ? 2 : 4.5)); } const q = (t - this.blinkFrom) / .20; if (q < 1 && q >= 0 && !this.lidless) this.lids = Math.sin(q * Math.PI) ** .7; }
    this.ears.forEach((i, n) => { const s = this.bones[i].name.includes('.R') ? -1 : 1, e = n % 2; let f = 0; if (live) { if (t > this.flickAt[e] && !this.settle) { this.flick[e] = 1; this.flickAt[e] = t + 1.2 + this.random() * (7 - 5 * m.nerves); } this.flick[e] *= Math.exp(-dt * 7); f = this.flick[e]; } this.bend(i, -.10 * f - .15 * m.menace, s * (.25 * f + .3 * f * Math.sin(t * 40)), s * -(.12 * f + .16 * m.nerves)); });
  }
  // How it holds itself, even when it does nothing.
  posture(root, k) {
    const m = this.m, p = (m.pride - .45) * k, n = Math.max(0, m.nerves - .35) * k, a = Math.max(0, m.menace - .35) * k, neck = this.upper ? this.upper.ids.slice(4, 6) : this.necks, some = this.kind === 'legs' ? 1 : this.way?.swim ? .15 : .5; root.y -= (.10 * n + .06 * a) * this.hip; root.rx += (this.rows > 1 ? -.05 * p + .03 * n : .07 * n - .05 * p) * some;
    neck.forEach((i, j) => this.bend(i, (-.20 * p + .26 * n + .30 * a) * (j ? .8 : 1) * some)); this.heads.forEach(h => this.bend(h, (.20 * p - .32 * n - .46 * a) * some)); this.spine.forEach(i => this.bend(i, (-.03 * p + .05 * n) * some)); this.high = .55 * p - .75 * n + .10 * a;
    if (m.droop) { const d = m.droop * k * some, up = !!this.upper || this.rows < 2; if (up) { this.spine.forEach(i => this.bend(i, .03 * d)); } neck.forEach(i => this.bend(i, (up ? .07 : .18) * d)); this.heads.forEach(h => this.bend(h, (up ? .10 : .14) * d)); this.ears.forEach(i => this.bend(i, .30 * d)); this.high -= .8 * d; }
  }
  // Every foot has a place on the ground and stays there until its turn to swing, whatever the body does above it (gait.js).
  gait(root, dt, walk, live) {
    this.aloft = 0; if (this.gear?.ride) cruise(this, dt, walk); else if (this.flies || this.soar > 0) { if (!this.legs.length) glide(this, root, dt, this.w.calm * (1 - smooth(this.w.dance)), walk); fly(this, root, dt, walk, live); } else if (this.hover && walk > 0) hover(this, root, dt, walk, live); else if (this.legs.length) step(this, root, dt, walk, live); else glide(this, root, dt, this.w.calm * (1 - smooth(this.w.dance)), walk); return this.phase * TAU;
  }
  tails(t, still, walk, ph) {
    const m = this.m, wag = (.05 + .16 * m.play + .05 * m.energy) * (1 - .8 * m.menace * (1 - m.play)), airy = this.steady ? 1 : .35 + .65 * clamp(.5 + 1.1 * wave(t, .31, .53)), fast = this.whole(1.2 + 5.5 * m.play * m.energy + 2 * m.nerves), slow = this.whole(.9), chains = this.chains.filter(c => c.kind === 'tail' && !c.bones.some(b => this.limb.has(b))).map(c => c.bones); if (this.sting) chains.push(this.sting);
    for (const c of chains) {
      const n = c.length, d = unit(sub(this.H[c[n - 1]], this.H[c[0]])), side = unit([0, -d[2], d[1]]), lift = clamp(this.high * 1.1, -.6, .7) * (c === this.sting ? .15 : 1), L = 4 / Math.max(4, n); if (this.kind === 'none' && c !== this.sting) continue;        // a legless body is all tail: glide() moves it
      c.forEach((b, j) => { const q = j / n; this.bend(b, lift / Math.max(3, n) * 1.6 + (.018 * Math.sin(t * slow - j * .7) * still + .035 * Math.cos(ph * 2 - j * .8) * walk) * L); this.turn(b, about(side, (wag * airy * Math.sin(t * fast - j * .55) * still + (.07 + .10 * m.play) * Math.sin(ph - j * .6) * walk) * L * (.6 + q * .7))); });
      if (c === this.sting) this.bend(c[0], this.jab);
    }
  }
  // Wings: half folded and shuffling at rest, opened on the beat, beating when nothing else carries the body.
  flap(t, still, walk, dance, ph) {
    if (!this.wings.length) return; const down = 1 - smooth(this.soar); if (this.flies) strokes(this, walk); if (!down) return; const m = this.m, fly = this.kind === 'none' && !this.flies ? 1 - dance : 0, shuffle = still * Math.max(0, Math.sin(t * .55 + 1)) ** 18, A = this.span, p = this.clock(5 + 3 * m.energy, 2);
    const away = walk * (1 - fly) * (1 - dance); for (const g of this.wings) {
      const s = g.side, lag = (g.pair || 0) * .6, fold = (.30 + .22 * m.nerves - .30 * m.pride) * (1 - fly) * (1 - dance), a = -fold + fly * (.5 + .2 * walk) * Math.sin(p - lag) + shuffle * .28 * Math.sin(t * 13 - lag) + .03 * wave(t, .8, 1.3) * still + walk * (1 - fly) * .07 * Math.sin(ph * 2 - lag) + this.flare;
      if (away > 0) this.turn(g.bones[0], part(g.fold ||= folded(this, g), away * down * .95));      // carried along the body on a walk
      g.bones.forEach((b, j) => { this.turn(b, about(A, s * down * (j ? a * .28 + fly * .35 * Math.sin(p - lag - j * .8) : a))); if (j) this.bend(b, 0, s * fold * down * .55, 0); });
    }
  }
  // Tentacles: a slow wave runs outwards, each arm a little later than its neighbour; walking lifts and reaches in turn.
  crawl(root, t, calm, walk) {
    const m = this.m, mood = this.way?.mood, wide = mood ? mood.wide : 1, p = this.clock(1.0 + 1.1 * m.energy + 1.2 * m.nerves - .4 * m.weight), r = this.steady ? 1 : 1.5, many = this.soft.length, rise = (this.way?.rise || 0) * Math.max(calm, walk); this.soft.forEach((g, a) => {
      const n = g.bones.length, e = this.H[g.bones[Math.min(n - 1, 5)]], o = this.H[g.bones[0]], d = unit([e[0] - o[0] || .01 * g.side, 0, e[2] - o[2]]), over = [d[2], 0, -d[0]], own = a * TAU * 3 / many, c = this.way?.arms?.[a]?.c || 0, down = rise && c ? Math.asin(clamp(rise / Math.max(.05, len(this.H[g.bones[c]][0] - o[0], this.H[g.bones[c]][2] - o[2])), -.6, .6)) : 0;      // `over` lifts an arm, Y turns it round
      g.bones.forEach((b, j) => { const free = smooth((j / n - .08) / .45), up = walk * .16 * Math.max(0, Math.sin(p * r - j * .35 + own)) * (j < 3 ? 1 : -.45) + .05 * calm * free * Math.sin(p - j * .6 + own * 1.7); this.turn(b, about([0, 1, 0], free * wide * (.10 * calm * Math.sin(p - j * .5 + own) + .12 * walk * Math.sin(p * r - j * .55 + own)))); this.turn(b, about(over, -up * wide + (j ? 0 : down) - (j === c ? down : 0))); });
    });
  }

  // Touched: what it does depends on who it is.
  react(root, t) {
    const { at, kind, side } = this.poked, u = (t - at) / { hop: .62, flinch: .75, lunge: .8, huff: 1.1, lean: 1.0 }[kind], h = this.hip, neck = this.upper ? this.upper.ids.slice(4, 6) : this.necks; if (u >= 1) { this.poked = null; return; } const pop = Math.sin(Math.PI * clamp(u)), quick = smooth(u / .14) * (1 - smooth((u - .4) / .6)), nod = (x, y = 0, z = 0) => { neck.forEach(i => this.bend(i, x * .5, y * .3, z * .3)); this.heads.forEach(i => this.bend(i, x * .3, y * .5, z * .6)); };
    if (kind === 'hop') { const j = Math.sin(Math.PI * clamp((u - .18) / .6)); root.y -= .16 * h * pop * (Math.exp(-(((u - .1) / .09) ** 2)) + Math.exp(-(((u - .85) / .09) ** 2))); this.lift(root, j * .27 * h); nod(-.35 * j, .3 * side * pop, .25 * side * pop); this.flare = .6 * j; }
    else if (kind === 'flinch') { root.y -= .20 * h * quick; root.x -= .08 * h * side * quick; root.z -= .10 * h * quick; root.rz += .05 * side * quick; nod(.55 * quick, -.7 * side * quick, 0); this.lift(root, .10 * h * Math.sin(Math.PI * clamp(u / .22))); this.flare = .35 * quick; this.lids = Math.max(this.lids, u < .3 ? 1 : 0); }
    else if (kind === 'lunge') { root.z += .16 * h * quick; root.y -= .10 * h * quick; root.rx += .06 * quick; nod(-.10 * quick, .35 * side * quick, .10 * side * quick); this.flare = .8 * quick; this.jab = -.5 * quick; }
    else if (kind === 'huff') { nod(-.60 * pop, -.55 * side * pop, .12 * side * pop); root.y += .02 * h * pop; root.ry -= .06 * side * pop; this.flare = .45 * pop; this.lids = Math.max(this.lids, .75 * pop); }
    else { root.x -= .12 * h * side * pop; root.rz += .10 * side * pop; nod(.12 * pop, .55 * side * pop, .22 * side * pop); }
  }
  // Off the ground, feet and all.
  lift(root, y) { root.air += y; for (const g of this.legs) g.up += y; }

  // --- bones -----------------------------------------------------------------------------------------------------------
  solve(root, dt, walk, dance) {
    const { R, P, H, L, parent } = this, turn = euler(root.rx, root.ry, root.rz), base = [root.x, root.y + root.air, root.z], place = drop => { for (const i of this.order) { if (this.limb.has(i)) continue; const p = parent[i]; if (p < 0) { R[i] = times(turn, L[i]); P[i] = plus(H[i], [base[0], base[1] - drop, base[2]]); } else { R[i] = times(R[p], L[i]); const o = sub(H[i], H[p]), wide = this.girth?.[p]; if (wide) for (let k = 0; k < 3; k++) o[k] *= wide[k]; P[i] = plus(turned(R[p], o), P[p]); } } };
    place(0); let drop = 0;
    // A planted foot never leaves its place: if a leg is too short for the pose, the body comes down to it.
    const hipOf = g => { const u = g.bones[0], p = parent[u]; return p < 0 ? H[u] : plus(turned(R[p], sub(H[u], H[p])), P[p]); }; for (let go = 0; go < 3 && this.legs.length && !this.gear?.ride; go++) { let more = 0; for (const g of this.legs) { const a = this.root(g, hipOf(g)), e = this.ankle(g), x = a[0] - e[0], z = a[2] - e[2], y = a[1] - e[1], most = g.reach * .992, room = Math.sqrt(Math.max(0, most * most - x * x - z * z)); if (y > room) more = Math.max(more, Math.min(y - room, .5 * g.tall)); } if (more < 1e-4) break; drop += more; place(drop); }
    { const up = dance < 1 && !this.aloft && !this.gear?.ride ? beneath(this) * (1 - dance) : 0; if (up > 0) { drop -= up; place(drop); } } this.dropped = drop; for (const g of this.legs) this.leg(g, hipOf(g)); if (this.gear?.ride) carry(this, root); if (this.kind === 'ring' && walk > 0) reaching(this, walk); follow(this, dt, walk, dance); if (this.reach) reachOut(this); if (this.gear?.skull) clearHead(this); if (!root.air || this.aloft) above(this, 1 - dance, dt); this.drape(); if (this.yaw) this.spin(this.yaw);
    // A limb that is only just growing (or on its way out) is drawn small, from its own root.
    const g = this.sprout, at = g ? [] : P; if (g) for (const i of this.order) { const p = parent[i], k = p < 0 || !g.on.has(p) ? 1 : g.size; at[i] = p < 0 ? P[i] : plus(at[p], sub(P[i], P[p]), k); }
    for (let i = 0; i < this.n; i++) { const [x, y, z, w] = R[i], h = H[i], p = at[i], s = (1 + this.swell[i]) * (g && g.on.has(i) ? Math.max(.01, g.size) : 1), o = i * 12, M = this.M, a = (1 - 2 * (y * y + z * z)) * s, b = 2 * (x * y - z * w) * s, l = g && g.on.has(i) ? s : 1, c = 2 * (x * z + y * w) * l, d = 2 * (x * y + z * w) * s, e = (1 - 2 * (x * x + z * z)) * s, f = 2 * (y * z - x * w) * l, q = 2 * (x * z - y * w) * s, r = 2 * (y * z + x * w) * s, u = (1 - 2 * (x * x + y * y)) * l; M[o] = a; M[o + 1] = b; M[o + 2] = c; M[o + 3] = p[0] - a * h[0] - b * h[1] - c * h[2]; M[o + 4] = d; M[o + 5] = e; M[o + 6] = f; M[o + 7] = p[1] - d * h[0] - e * h[1] - f * h[2]; M[o + 8] = q; M[o + 9] = r; M[o + 10] = u; M[o + 11] = p[2] - q * h[0] - r * h[1] - u * h[2]; const wide = this.girth?.[i]; if (wide) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { const v = M[o + r * 4 + c], n = v * wide[c]; M[o + r * 4 + c] = n; M[o + r * 4 + 3] += (v - n) * h[c]; } }
  }
  // Hanging cloth, after the legs have found their places (drape.js).
  drape() {
    for (const D of this.drapes) {
      const p = D.root, [x, y, z, w] = this.R[p], back = [-x, -y, -z, w], seen = i => plus(this.H[p], turned(back, sub(this.P[i], this.P[p])));
      const angles = swung(D, D.legs.map(l => l.bones.map(seen)));
      D.sides.forEach((s, k) => { const out = [-s.out[2], 0, s.out[0]], hinge = this.P[s.bone] = plus(turned(this.R[p], sub(s.head, this.H[p])), this.P[p]); this.R[s.bone] = times(this.R[p], about(out, angles[k].up)); this.R[s.low] = times(this.R[p], about(out, angles[k].low)); this.P[s.low] = plus(turned(this.R[s.bone], sub(s.knee, s.head)), hinge); });
    }
  }
  spin(a) { const q = about([0, 1, 0], a), c = [this.centre[0], 0, this.centre[1]]; for (let i = 0; i < this.n; i++) { this.R[i] = times(q, this.R[i]); this.P[i] = plus(turned(q, sub(this.P[i], c)), c); } }
  // Where the part of the leg that folds begins: the hip, or in a hard leg the end of its first segment.
  root(g, A) { const q = g.stiff; if (!q) return A; const T = this.aim(g), x = T[0] - A[0], z = T[2] - A[2], l = len(x, z) || 1; return [A[0] + x / l * q.fx, A[1] + q.fy, A[2] + z / l * q.fx]; }
  // Where the hinged part of a hard leg has to reach.
  aim(g) { const q = g.stiff; if (!q.foot) return this.footOf(g); g.grip = about(q.over, g.rho); return plus(this.footOf(g), turned(g.grip, q.foot)); }
  stiffLeg(g, A) {
    if (g.stiff.foot) { const c = g.stiff.tip, t = c && g.rho ? turned(about(g.stiff.over, g.rho), c) : c; g.lean = t ? [c[0] - t[0], c[1] - t[1], c[2] - t[2]] : null; const T = this.footOf(g); this.stiffly(g, A); const b = g.bones[3]; this.R[b] = g.grip; this.P[b] = plus(T, turned(g.grip, g.stiff.foot)); return; }
    const c = g.stiff.tip; if (!c || !(c[0] || c[1] || c[2])) g.lean = null; else for (let go = 0; go < 4; go++) { this.stiffly(g, A); const t = turned(this.R[g.bones.at(-1)], c), was = g.lean; g.lean = [c[0] - t[0], c[1] - t[1], c[2] - t[2]]; if (was && len(was[0] - g.lean[0], was[1] - g.lean[1], was[2] - g.lean[2]) < .0012 * this.U) break; } this.stiffly(g, A);
  }
  stiffly(g, A) {
    const q = g.stiff, { H, R, P } = this, b = g.bones, T = this.aim(g), F = this.root(g, A), flat = Math.atan2(T[0] - A[0], T[2] - A[2]), fan = about([0, 1, 0], flat - q.flat), n = [-Math.cos(flat), 0, Math.sin(flat)], x = (T[0] - F[0]) * Math.sin(flat) + (T[2] - F[2]) * Math.cos(flat), y = T[1] - F[1], D = clamp(len(x, y), Math.abs(q.a - q.c) * 1.02 + 1e-4, (q.a + q.c) * .9995), knee = Math.acos(clamp((D * D + q.a * q.a - q.c * q.c) / (2 * D * q.a), -1, 1)), dir = Math.atan2(y, x), up = dir + knee, kx = Math.cos(up) * q.a, ky = Math.sin(up) * q.a, down = Math.atan2(Math.sin(dir) * D - ky, Math.cos(dir) * D - kx);
    const one = times(about(n, up - q.up), fan), two = times(about(n, down - q.down), fan); b.forEach((i, j) => { R[i] = j === 0 ? fan : j < q.at ? one : two; P[i] = j === 0 ? A : plus(turned(R[b[j - 1]], sub(H[i], H[b[j - 1]])), P[b[j - 1]]); });
  }
  // The ball of the foot, when the sole rolls by `rho` over the ground: it neither slides nor sinks.
  footOf(g) { const a = g.rho + (g.roll > 0 ? .75 : 1) * g.roll, t = g.roller ? rolled(g.roller, a) : [Math.max(0, a) * .037 * this.U, 0]; const l = g.lean; return l ? [g.x + l[0], g.home[1] + g.up + l[1], g.z + g.tuck + l[2]] : [g.x, g.home[1] + g.up + t[0] - (g.gap ? g.gap * Math.max(.55 * smooth(this.w.walk), smooth((g.mu + g.roll) * 5)) : 0), g.z + g.tuck + t[1]]; }
  // Where the leg proper has to reach: the ankle above a paw or hoof, or the foot itself.
  ankle(g) { if (g.stiff) return this.aim(g); const f = this.footOf(g); if (g.bones.length !== 4) return f; const [, , m, p] = g.bones; return plus(f, turned(euler(g.mu + (g.front ? 1 : .8) * g.roll, 0, 0), sub(this.H[m], this.H[p]))); }
  // What a leg turns with. On the ground it stands in the world; a body that rolls over, or a limb in the air, takes the limb along, or it would be wrung at the hip.
  frame(g) { const p = this.parent[g.bones[0]], B = p < 0 ? null : this.R[p]; if (!B) return [0, 0, 0, 1]; const tilt = Math.acos(clamp(1 - 2 * (B[0] * B[0] + B[2] * B[2]), -1, 1)), w = Math.max(this.loose(g), smooth((tilt - .30) / .45)); return w >= 1 ? B : w > 0 ? part(B, w) : [0, 0, 0, 1]; }
  // How far a foot is off the ground and belongs to its limb, not to the floor.
  loose(g) { return g.flown > 0 ? g.flown * smooth((g.up - .02 * this.hip) / (.16 * this.hip)) : 0; }
  // From the hip to a foot that is already placed: the leg keeps the bend it was born with.
  leg(g, A) {
    if (g.stiff) return this.stiffLeg(g, A);
    const { H, R, P } = this, b = g.bones, n = b.length, foot = this.footOf(g), last = b[n - 1], F = this.frame(g), own = v => turned(F, v);
    if (n === 4) {
      const [u, l, m, p] = b, uR = own(sub(H[l], H[u])), lR = own(sub(H[m], H[l])), a = len(...uR), c = len(...lR), soft = (a + c) * .03, rest = unit(own(sub(H[m], H[u]))), foreleg = sub(H[p], H[m]);
      // An elbow points back and a knee forward. A limb that was born nearly straight says nothing about that: what it bends beyond its first shape goes the way of the joint, not to the side its bones happen to stand.
      const born = plus(uR, rest, -dot(uR, rest)), born0 = len(...born), way = own([.22 * g.side, 0, g.front ? -1 : 1]), bends = unit(plus(way, rest, -dot(way, rest))), high = own([0, 1, 0]), out = own([.8 * g.side, 0, -.6]), plain = 1 - smooth((born0 / (a + c) - .14) / .10);
      const reach = target => {
        const d = sub(target, A), far = len(...d), D = Math.max(Math.abs(a - c) * 1.05 + .001, far > a + c - soft ? a + c - soft * Math.exp((a + c - soft - far) / soft) * .97 - soft * .03 : far), dir = unit(d); const x = (D * D + a * a - c * c) / (2 * D), h = Math.sqrt(Math.max(0, a * a - x * x)); const more = plain * 3 * Math.max(0, h - born0), first = turned(swing(rest, dir), born), flat = v => plus(v, dir, -dot(v, dir)); let pole = unit(flat(plus(first, turned(swing(rest, dir), bends), more)));
        // No shoulder lets an elbow stand up behind the back: close to the floor it goes out to the side, as in a press-up.
        if (g.front && more > 0) { const rise = q => dot(unit(plus(plus([0, 0, 0], dir, x), q, h)), high), over = smooth((rise(pole) - .25) / .5); if (over > 0) { const to = plus(pole, flat(out), 1.4 * over); if (len(...to) > .1) pole = unit(to); } }
        const knee = plus(plus(A, dir, x), pole, h), end = plus(A, dir, D); R[u] = times(swing(unit(uR), unit(sub(knee, A))), F); P[u] = A; R[l] = times(swing(unit(lR), unit(sub(end, knee))), F); P[l] = knee; return P[m] = end;
      };
      let end = reach(this.ankle(g)); R[m] = swing(unit(foreleg), unit(sub(foot, end))); P[p] = foot; R[p] = euler(g.rho + (g.roll > 0 ? .75 : 1) * g.roll, 0, 0);
      // In the air a hand goes where its forearm goes, and a foot where its shin goes; the wrist only gives a little.
      const w = this.loose(g); if (w > 0) {
        const flat = R[p], stand = euler(g.mu + (g.front ? 1 : .8) * g.roll, 0, 0), give = (g.front ? .55 : .30) * clamp(g.roll), toe = sub(this.bones[p].tail, H[p]), low = H[p][1] + toe[1];
        for (let go = 0; go < 4; go++) { R[m] = between(stand, times(R[l], euler(.35 * give, 0, 0)), w); end = reach(sub(foot, turned(R[m], foreleg))); } P[p] = plus(end, turned(R[m], foreleg));
        if (P[p][1] < H[p][1]) { const loose = R[m], direct = swing(unit(foreleg), unit(sub(foot, end))), at = k => (P[p] = plus(end, turned(R[m] = between(loose, direct, k), foreleg)))[1] - H[p][1]; let a = 0, c = 1; if (at(1) > 0) for (let i = 0; i < 9; i++) { const k = (a + c) / 2; if (at(k) < 0) a = k; else c = k; } if (at(c) < 0) P[p][1] = H[p][1]; }           // out of reach: it stretches for its place and does not sink
        const hand = times(R[l], euler(give, 0, 0)), put = k => { R[p] = between(flat, hand, k); return P[p][1] + turned(R[p], toe)[1] - low; };
        if (put(w) < 0) { let a = 0, c = w; for (let i = 0; i < 9; i++) { const k = (a + c) / 2; if (put(k) < 0) c = k; else a = k; } put(a); }           // no claw goes through the floor
      }
      return;
    }
    const rest = b.map(i => plus(H[b[0]], own(sub(H[i], H[b[0]])))), S = rest.slice(1).map((p, i) => len(...sub(p, rest[i]))), pts = rest.map((p, i) => { const k = i / (n - 1); return plus(plus(p, sub(A, rest[0]), 1 - k), sub(foot, rest[n - 1]), k); }); for (let go = 0; go < 9; go++) { pts[n - 1] = foot; for (let i = n - 2; i >= 0; i--) pts[i] = plus(pts[i + 1], unit(sub(pts[i], pts[i + 1])), S[i]); pts[0] = A; for (let i = 1; i < n; i++) pts[i] = plus(pts[i - 1], unit(sub(pts[i], pts[i - 1])), S[i - 1]); }
    for (let i = 0; i < n - 1; i++) { R[b[i]] = times(swing(unit(sub(rest[i + 1], rest[i])), unit(sub(pts[i + 1], pts[i]))), F); P[b[i]] = pts[i]; } P[last] = foot; R[last] = between(euler(g.roll * .4, 0, 0), R[b[n - 2]], this.loose(g));
  }
}
// How a wing is put away: it goes back along the flank and hangs down. One too broad for that would drag on the ground and wrap the legs, so it stays up, a little closed.
function folded(mo, g) {
  const s = g.side, H = mo.H, O = H[g.bones[0]], arm = unit(sub(H[g.bones[1]], O)), to = unit([s * .26, .10 - .10 * (g.pair || 0), -1]); let q = swing(arm, to); const on = turned(q, g.blade || [0, 0, 0]), flat = plus(on, to, -dot(on, to)), down = plus([0, -1, 0], to, to[1]); if (len(...flat) > .02) q = times(swing(unit(flat), unit(down)), q);
  return (g.mesh || []).some(p => O[1] + turned(q, sub(p, O))[1] < mo.ground + .16 * mo.U) ? swing(arm, unit(plus(arm, [-s * .16, .10, -.22]))) : q;
}
// The height of the ground: where the soles are when it stands.
function groundOf(mo, model) { const S = model.skin; if (!mo.legs.length || !S?.joints) return Math.min(0, model.box?.min?.[1] ?? 0); const feet = new Set(mo.legs.flatMap(g => g.bones.slice(-2))); let y = 9; for (let i = 0; i < S.pos.length / 3; i++) { let b = i * 4; for (let k = b + 1; k < i * 4 + 4; k++) if (S.weights[k] > S.weights[b]) b = k; if (feet.has(S.joints[b])) y = Math.min(y, S.pos[i * 3 + 1]); } return y < 9 ? y : 0; }
function legsByName(B) { const out = [], id = new Map(B.map((b, i) => [b.name, i])); for (const [name, i] of id) { const q = /^(humerus|femur)#(\d+)\.([LR])$/.exec(name); if (!q) continue; const front = q[1] === 'humerus', rest = (front ? ['radius', 'metacarpus', 'forepaw'] : ['tibia', 'metatarsus', 'hindpaw']).map(k => id.get(`${k}#${q[2]}.${q[3]}`)); if (rest.every(v => v !== undefined) && B[rest[2]].head[1] < .25 * B[i].head[1]) out.push({ bones: [i, ...rest], front, side: q[3] === 'L' ? 1 : -1, pair: +q[2], at: front ? 1 : 0 }); } return out; }

// --- the same movements as loops, for the download ---------------------------------------------------------------------
// -> [{ name, times, turns: [per bone: [x,y,z,w] per frame], places: [per bone: [x,y,z] per frame, from its parent] }]
export function loops(model, manner = model.manner, fps = 24) {
  return ['rest', 'walk', 'dance'].map(mode => {
    const mo = new Motion(model, manner, { steady: true }); if (mo.flies && mode === 'dance') mo.legs.forEach(g => { g.x = g.home[0]; g.z = g.home[2]; g.up = g.mu = g.rho = g.hang = 0; }); mo.play(mode);          // it dances on the ground from the first picture
    mo.w = { walk: +(mode === 'walk'), dance: +(mode === 'dance'), calm: 1 }; const step = 1 / 60, lead = mode === 'walk' ? Math.max(3, Math.ceil(4 / (mo.pace?.cycle || 1.3))) : 0; let time = LOOP; mo.update(0);
    if (mo.flies && mode === 'rest') for (let i = 0; i < LOOP * 60; i++) mo.update(step); if (mode === 'walk') { while (mo.phase < lead) mo.update(Math.min(step, (lead - mo.phase) * mo.cycle + 1e-9)); time = mo.cycle; } else if (mode === 'dance') time = reprise(mo);
    const n = Math.max(8, Math.round(time * fps)), dt = time / n, name = mode[0].toUpperCase() + mode.slice(1), clip = { name, times: new Float32Array(n + 1), turns: mo.bones.map(() => []), places: mo.bones.map(() => []) };
    for (let f = 0; f <= n; f++) { mo.update(f ? dt : 0); clip.times[f] = f * dt; for (let i = 0; i < mo.n; i++) { const p = mo.parent[i], back = p < 0 ? [0, 0, 0, 1] : [-mo.R[p][0], -mo.R[p][1], -mo.R[p][2], mo.R[p][3]], T = clip.turns[i]; let q = times(back, mo.R[i]); const l = Math.hypot(...q), last = T[f - 1], sign = last && last[0] * q[0] + last[1] * q[1] + last[2] * q[2] + last[3] * q[3] < 0 ? -1 : 1; T.push(q.map(v => v * sign / l)); clip.places[i].push(p < 0 ? [...mo.P[i]] : turned(back, sub(mo.P[i], mo.P[p]))); } }
    return clip;
  });
}
