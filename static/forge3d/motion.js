// How a creature moves. Nothing is recorded: rest, walk and dance are worked out from the skeleton it happens to have (two
// legs, eight, tentacles, none, wings, fins) and from its manner, which Jev judged: a proud beast and a nervous one share
// no step. Feet stay where they were put down until they are lifted. World axes: +Y up, +Z forward, +X the animal's left.
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); }, mixed = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
const wave = (t, a, b) => Math.sin(t * a) * .6 + Math.sin(t * b + 1.7) * .4;                       // never repeats visibly
const CALM = { energy: .5, pride: .45, nerves: .25, weight: .45, grace: .5, menace: .25, play: .45 };
export const mannerOf = m => Object.fromEntries(Object.entries(CALM).map(([k, v]) => [k, Number.isFinite(m?.[k]) ? clamp(m[k]) : v]));

// --- turning ---------------------------------------------------------------------------------------------------------
const len = Math.hypot, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = len(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const times = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const about = (n, a) => { const s = Math.sin(a / 2); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(a / 2)]; };
const euler = (x, y, z) => { const a = Math.cos(x / 2), b = Math.cos(y / 2), c = Math.cos(z / 2), d = Math.sin(x / 2), e = Math.sin(y / 2), f = Math.sin(z / 2); return [d * b * c + a * e * f, a * e * c - d * b * f, a * b * f - d * e * c, a * b * c + d * e * f]; };     // Y, then X, then Z
export const swing = (a, b) => { const w = 1 + dot(a, b); if (w < 1e-6) return [1, 0, 0, 0]; const c = cross(a, b), l = 1 / Math.sqrt(c[0] ** 2 + c[1] ** 2 + c[2] ** 2 + w * w); return [c[0] * l, c[1] * l, c[2] * l, w * l]; };
export const turned = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };

// --- joints for parts that move by themselves ------------------------------------------------------------------------
// Wings and a scorpion's tail arrive fixed to one bone. They get a short chain of their own, so they can flap and curl.
export function joint(model, { pairs = 1 } = {}) {
  const bones = model.bones.map(b => ({ name: b.name, parent: b.parent, head: [...b.head], tail: [...b.tail] })), rig = model.rig = { ...model.rig, wings: [...(model.rig?.wings || [])], sting: model.rig?.sting || null };
  for (const e of model.extras || []) {
    const n = e.pos.length / 3, P = e.pos, J = e.joints, W = e.weights, base = J[0]; if (n < 12) continue; let one = true; for (let i = 0; i < n && one; i++) if (W[i * 4] < .999 || J[i * 4] !== base) one = false; if (!one) continue;
    const at = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], chain = (name, pts) => pts.slice(0, -1).map((p, k) => { bones.push({ name: `${name}.${k}`, parent: k ? bones.length - 1 : base, head: p, tail: pts[k + 1] }); return bones.length - 1; });
    // half-way between two joints a corner follows both
    const tie = (i, ids, f) => { const k = clamp(Math.floor(f), 0, ids.length - 1), r = f - k, o = i * 4; let b = k, w = 1; if (r > .75 && k < ids.length - 1) { b = k + 1; w = 1 - (r - .75) * 2; } else if (r < .25 && k > 0) { b = k - 1; w = .5 + r * 2; } J[o] = ids[k]; W[o] = w; J[o + 1] = w < 1 ? ids[b] : 0; W[o + 1] = 1 - w; J[o + 2] = J[o + 3] = 0; W[o + 2] = W[o + 3] = 0; };
    if (/wing/.test(e.name)) {
      const half = n >> 1, sets = half % pairs ? 1 : pairs, per = half / sets; for (const side of [0, 1]) for (let p = 0; p < sets; p++) {
        const from = side * half + p * per, to = from + per; let far = 9e9, sum = 0; for (let i = from; i < to; i++) { far = Math.min(far, Math.abs(P[i * 3])); sum += P[i * 3]; } const s = Math.sign(sum) || 1, near = []; for (let i = from; i < to; i++) if (Math.abs(P[i * 3]) < far + .035 * model.unit) near.push(at(i)); const root = near.reduce((a, b) => plus(a, b), [0, 0, 0]).map(v => v / near.length); let tip = root, d = 0; for (let i = from; i < to; i++) { const q = at(i), l = len(...sub(q, root)); if (l > d) { d = l; tip = q; } }
        const along = sub(tip, root), l2 = dot(along, along) || 1, ids = chain(`wing#${p}.${s > 0 ? 'L' : 'R'}`, [0, .36, .68, 1].map(k => plus(root, along, k))); for (let i = from; i < to; i++) { const t = clamp(dot(sub(at(i), root), along) / l2); tie(i, ids, t < .36 ? t / .36 : t < .68 ? 1 + (t - .36) / .32 : 2 + (t - .68) / .32); } rig.wings.push({ side: s, pair: p, bones: ids });
      }
    } else if (/tail|sting/.test(e.name)) { const K = 6, pts = Array.from({ length: K + 1 }, (_, k) => { const a = clamp(Math.round((k / K - .02) * n), 0, n - 1), b = Math.min(n, Math.max(a + 1, Math.round((k / K + .02) * n))), c = [0, 0, 0]; for (let i = a; i < b; i++) for (let j = 0; j < 3; j++) c[j] += P[i * 3 + j] / (b - a); return c; }), ids = chain('sting', pts); for (let i = 0; i < n; i++) tie(i, ids, i / n * K); rig.sting = ids; }
  }
  model.bones = bones; return model;
}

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
const LOOP = 6, MOVES = ['strut', 'jitter', 'bounce', 'stomp', 'waltz'];
export class Motion {
  // steady: no chance and no looking about, so that a loop closes (for the download).
  constructor(model, manner = model.manner, { steady = false } = {}) {
    this.steady = steady; this.m = mannerOf(manner); const B = this.bones = model.bones, n = this.n = B.length, rig = model.rig || {}; this.U = model.unit || 1; this.H = B.map(b => [...b.head]); this.parent = B.map((b, i) => b.parent !== i && b.parent < n ? b.parent : -1); this.name = Object.fromEntries(B.map((b, i) => [b.name, i]).reverse());
    this.L = B.map(() => [0, 0, 0, 1]); this.R = B.map(() => [0, 0, 0, 1]); this.P = B.map((_, i) => this.H[i]); this.M = new Float32Array(n * 12); this.swell = new Float32Array(n);
    const deep = i => { let d = 0; for (let p = this.parent[i]; p >= 0 && d < 200; p = this.parent[p]) d++; return d; }; this.order = B.map((_, i) => [deep(i), i]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
    this.all = rig.legs || legsByName(B); this.arms = (rig.arms || []).filter(a => !a.soft); this.fins = (rig.arms || []).filter(a => a.soft); this.soft = this.all.filter(l => l.soft); const tail = B.map((b, i) => /^tail/.test(b.name) ? i : -1).filter(i => i >= 0); this.chains = rig.chains || (tail.length ? [{ kind: 'tail', bones: tail }] : []); this.upper = rig.upper || null; this.wings = rig.wings || []; this.sting = rig.sting || null;
    const named = r => B.map((b, i) => r.test(b.name) ? i : -1).filter(i => i >= 0); this.heads = named(/^head/); this.ears = named(/^ear/); this.spine = ['spine1', 'spine2', 'chest'].map(k => this.name[k]).filter(i => i !== undefined); this.necks = ['neck1', 'neck2'].map(k => this.name[k]).filter(i => i !== undefined); this.limb = new Set(); this.setLegs();
    this.span = sub(this.H[this.name.chest ?? 0], this.H[0]); this.span = len(...this.span) > .05 * this.U ? unit(this.span) : [0, 0, 1]; this.kind = this.legs.length ? 'legs' : this.soft.length > 2 ? 'ring' : 'none'; this.afloat = this.kind === 'none' && ((model.box?.min?.[1] ?? 0) > .06 * this.U || this.fins.length > 0);
    this.t = 0; this.w = { walk: 0, dance: 0, calm: 1 }; this.mode = 'rest'; this.settle = false; this.phase = 0; this.travel = 0; this.beat = 0; this.yaw = 0; this.look = { x: 0, y: 0, tx: 0, ty: 0, until: -9 }; this.glance = { x: 0, y: 0, next: 1 }; this.lids = 0; this.blinkAt = 1.4; this.blinkFrom = -9; this.flick = [0, 0]; this.flickAt = [1.8, 3.1]; this.poked = null; this.seed = 7; this.centre = [0, this.legs.length ? this.legs.reduce((a, g) => a + g.home[2], 0) / this.legs.length : ((model.box?.min?.[2] ?? 0) + (model.box?.max?.[2] ?? 0)) / 2]; this.update(0);
  }
  // Legs, arms, tentacles, tail and heads, each with where it starts and ends: so an edit can tell which ones are new.
  get limbs() { const seen = new Set(), out = []; for (const [kind, list] of [['leg', this.all], ['arm', [...this.arms, ...this.fins]], ['tail', this.chains]]) for (const l of list) { if (l.bones.some(b => seen.has(b))) continue; l.bones.forEach(b => seen.add(b)); const a = this.H[l.bones[0]], b = this.bones[l.bones[l.bones.length - 1]].tail; out.push({ kind, soft: !!l.soft, bones: l.bones, root: a, tip: b }); }
    for (const h of this.heads) { if (seen.has(h)) continue; const on = new Set([h]); for (const i of this.order) if (on.has(this.parent[i]) && !seen.has(i)) on.add(i); out.push({ kind: 'head', soft: false, bones: [...on], root: this.H[h], tip: this.bones[h].tail }); } return out; }
  random() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  setLegs() {
    const hard = this.all.filter(l => !l.soft && l.bones.length >= 3), at = p => hard.find(l => l.pair === p).at, order = [...new Set(hard.map(l => l.pair))].sort((a, b) => at(a) - at(b)), N = this.rows = order.length || 1, m = this.m;        // back to front, as every animal from cat to beetle sets them down
    this.legs = hard.map(l => {
      const b = l.bones, pts = b.map(i => this.H[i]), home = pts[pts.length - 1], row = order.indexOf(l.pair), lag = N === 1 ? 0 : N === 2 ? mixed(.25, .47, smooth((m.energy + m.pride - m.weight - .2) / .9)) : N > 3 ? .45 : .5; let reach = 0; for (let i = 1; i < (pts.length === 4 ? 3 : pts.length); i++) reach += len(...sub(pts[i], pts[i - 1])); b.forEach(i => this.limb.add(i));
      return { ...l, home, reach, tall: Math.max(.05, pts[0][1] - home[1]), wait: (row * lag + (l.side > 0 ? 0 : .5)) % 1, x: home[0], z: home[2], up: 0, roll: 0, down: true, from: null, step: null, tuck: 0 };
    }); this.hip = this.legs.length ? this.legs.reduce((a, l) => a + l.tall, 0) / this.legs.length : .4 * this.U;
  }
  // What the page asks for.
  play(mode) { if (mode === 'dance' && this.mode !== 'dance') this.beat = 0; this.mode = mode; }
  gaze(x, y, hold = 2.5) { this.look.gx = clamp(x, -1.15, 1.15); this.look.gy = clamp(y, -.6, .6); this.look.until = this.t + hold; }
  poke(side = 0) { const m = this.m, kind = [['hop', m.play * 1.1 + m.energy * .3], ['flinch', m.nerves * 1.5], ['lunge', m.menace * 1.35], ['huff', m.pride * 1.2], ['lean', m.weight * .8 + m.grace * .2]].sort((a, b) => b[1] - a[1])[0][0]; this.poked = { at: this.t, kind, side: Math.sign(side) || 1 }; return kind; }
  get busy() { return !!this.poked || this.w.walk > 0 || this.w.dance > 0 || this.w.calm > 0 || Math.abs(this.look.x - this.look.tx) + Math.abs(this.look.y - this.look.ty) > .004 || this.legs.some(g => g.step); }
  // Speeds that close a six second loop, and the clock of slow waves: free on the page, tied to the step or the beat in a loop.
  whole(rate) { return this.steady ? Math.max(1, Math.round(rate * LOOP / TAU)) * TAU / LOOP : rate; }
  clock(rate, times = 1) { return !this.steady ? this.t * rate : this.mode === 'walk' ? this.phase * TAU * times : this.mode === 'dance' ? this.beat / 4 * TAU * times : this.t * this.whole(rate); }
  turn(i, q) { this.L[i] = times(this.L[i], q); }
  bend(i, x, y = 0, z = 0) { if (i !== undefined) this.turn(i, euler(x, y, z)); }

  update(dt) {
    const m = this.m, U = this.U, w = this.w, t = this.t += dt, k = r => 1 - Math.exp(-dt * r), goal = { walk: [+(this.mode === 'walk'), 3.4], dance: [+(this.mode === 'dance'), 3.8], calm: [+!this.settle, this.settle ? 2.4 : 4] };
    for (const q in goal) { w[q] += (goal[q][0] - w[q]) * k(goal[q][1]); if (w[q] < .004 && !goal[q][0]) w[q] = 0; else if (w[q] > .996 && goal[q][0]) w[q] = 1; }
    for (let i = 0; i < this.n; i++) { const l = this.L[i]; l[0] = l[1] = l[2] = 0; l[3] = 1; this.swell[i] = 0; } const walk = smooth(w.walk), dance = smooth(w.dance), calm = w.calm, still = calm * (1 - walk) * (1 - dance), root = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, air: 0 }; this.yaw = 0; this.flare = 0; this.jab = 0; this.wingbeat = 0;
    const live = this.steady ? 0 : 1; this.breathe(t, dt, calm, walk, dance); this.watch(t, dt, still, live, walk, dance); this.posture(root, 1 - dance * .5);
    // Rest: the weight goes from one side to the other.
    const lean = still * (live ? wave(t, .29 + .3 * m.nerves, .47) : Math.sin(t * TAU / LOOP)) * (.012 + .012 * m.play); root.x += lean * U; root.rz += lean * .9; this.spine.forEach(i => this.bend(i, 0, 0, -lean * .5));
    const ph = this.gait(root, dt, walk, live); if (dance > 0) this.dancing(root, dt, dance); if (this.poked) this.react(root, t); this.tails(t, still, walk, dance, ph); this.flap(t, still * live, walk, dance, ph); if (this.kind === 'none') this.glide(root, t, calm, walk, dance); if (this.soft.length) this.crawl(root, t, calm, walk, dance);
    this.solve(root); return this.M;
  }
  breathe(t, dt, calm, walk, dance) { const m = this.m, rate = (1.5 + 1.5 * m.nerves + .8 * m.energy - .6 * m.weight) * (1 + .5 * walk + .5 * dance); this.air = (this.air ?? 0) + dt * rate; const b = (Math.sin(this.steady ? t * this.whole(rate) : this.air) * .5 + .5) * calm * (this.steady ? 1 - Math.max(walk, dance) : 1), chest = this.upper ? this.upper.ids.slice(1, 4) : this.spine; chest.forEach((i, n) => { if (this.steady) this.bend(i, -.012 * b); else this.swell[i] = b * [.014, .026, .022][n] * (1 + .5 * m.weight); }); if (!this.upper) this.bend(this.necks[0], -.018 * b); }
  watch(t, dt, still, live, walk, dance) {
    const m = this.m, L = this.look, g = this.glance, jumpy = m.nerves > .5; if (t > g.next && live) { g.next = t + (jumpy ? .5 + this.random() * 1.4 : 1.8 + this.random() * 3.4 + 2 * m.weight); g.x = (this.random() - .5) * (jumpy ? 1.7 : 1.0 - .4 * m.menace); g.y = (this.random() - .45) * .3; }
    const own = t < L.until, wide = own ? 1 - .5 * walk - .8 * dance : still; if (!live) { g.x = .32 * Math.sin(t * TAU / LOOP + .6) + .2 * Math.sin(t * TAU / LOOP * 2); g.y = .06 * Math.sin(t * TAU / LOOP * 3); } L.tx = (own ? L.gx : g.x) * wide; L.ty = (own ? L.gy : g.y) * wide; const r = !live ? 1 : 1 - Math.exp(-dt * (own ? 5 : jumpy ? 11 : 2.2 + 2 * m.energy)); L.x += (L.tx - L.x) * r; L.y += (L.ty - L.y) * r;
    const neck = this.upper ? this.upper.ids.slice(4, 6) : this.necks, share = neck.length ? .27 : 0; neck.forEach(i => this.bend(i, -L.y * .2, L.x * share)); this.heads.forEach((h, i) => { const mine = i ? .12 * wave(t + i * 4, .5, .8) * still * live : 0; this.bend(h, -L.y * .45 + mine * .4, L.x * (1 - share * 2) * .8 + mine, -L.x * .10); });
    this.lids = 0; if (live) { if (t > this.blinkAt && !this.settle) { this.blinkFrom = t; this.blinkAt = t + (.9 + this.random() * (jumpy ? 2 : 4.5)); } const q = (t - this.blinkFrom) / .20; if (q < 1 && q >= 0) this.lids = Math.sin(q * Math.PI) ** .7; }
    this.ears.forEach((i, n) => { const s = this.bones[i].name.includes('.R') ? -1 : 1, e = n % 2; let f = 0; if (live) { if (t > this.flickAt[e] && !this.settle) { this.flick[e] = 1; this.flickAt[e] = t + 1.2 + this.random() * (7 - 5 * m.nerves); } this.flick[e] *= Math.exp(-dt * 7); f = this.flick[e]; } this.bend(i, -.10 * f - .15 * m.menace, s * (.25 * f + .3 * f * Math.sin(t * 40)), s * -(.12 * f + .16 * m.nerves)); });
  }
  // How it holds itself, even when it does nothing.
  posture(root, k) {
    const m = this.m, p = (m.pride - .45) * k, n = Math.max(0, m.nerves - .35) * k, a = Math.max(0, m.menace - .35) * k, neck = this.upper ? this.upper.ids.slice(4, 6) : this.necks, some = this.kind === 'legs' ? 1 : .5; root.y -= (.10 * n + .06 * a) * this.hip; root.rx += (this.rows > 1 ? -.05 * p + .03 * n : .07 * n - .05 * p) * some;
    neck.forEach((i, j) => this.bend(i, (-.20 * p + .26 * n + .30 * a) * (j ? .8 : 1) * some)); this.heads.forEach(h => this.bend(h, (.20 * p - .32 * n - .46 * a) * some)); this.spine.forEach(i => this.bend(i, (-.03 * p + .05 * n) * some)); this.high = .55 * p - .75 * n + .10 * a;
  }
  // Every foot has a place on the ground. It stays there until its turn to swing, whatever the body does above it.
  gait(root, dt, walk, live) {
    const m = this.m, U = this.U; let go = 1; if (live && walk > .9 && m.nerves > .55) { this.wary = (this.wary ?? 2) - dt; if (this.wary < -1.1) this.wary = 1.6 + this.random() * 2.6; go = this.wary > 0 ? 1 : 0; } this.speed = (this.speed ?? 1) + (go - (this.speed ?? 1)) * (1 - Math.exp(-dt * 9));      // a nervous one stops to listen
    const cycle = this.cycle = clamp(1.16 - .42 * m.energy - .38 * m.nerves + .55 * m.weight + .08 * m.pride, .52, 1.7) * Math.sqrt(Math.max(.35, this.hip / (.56 * U))), duty = this.duty = clamp(.60 + .10 * m.weight - .06 * m.energy + (this.rows > 2 ? .02 : 0), .52, .74), stride = this.stride = this.hip * clamp(.84 + .24 * m.energy + .10 * m.pride - .46 * m.nerves - .10 * m.weight, .32, 1.05) * (this.rows > 2 ? .62 : 1), high = this.hip * clamp(.13 + .16 * m.pride + .08 * m.play - .06 * m.weight - .03 * m.menace, .05, .34);
    const dp = walk > 0 ? dt * this.speed / cycle * Math.max(.35, walk) : 0, move = dp * stride / duty * walk; this.phase += dp; const ph = this.phase * TAU; if (this.legs.length) this.travel += move; else if (walk > 0) this.travel += dt * walk * U * (.22 + .35 * m.energy) * (this.kind === 'ring' ? .45 : 1);
    for (const g of this.legs) {
      const p = (this.phase + g.wait) % 1; g.roll = 0; g.up = 0; g.tuck = 0; if (g.down) g.z -= move;                    // the ground, and the foot on it, go back under the body
      if (this.mode === 'walk') {
        g.step = null; if (p < duty) { if (!g.down) { g.down = true; g.z = g.home[2] + stride / 2 * walk; g.x = g.home[0] * (this.rows > 2 ? 1 : .9); } g.roll = smooth((p / duty - .76) / .24) * .6 * walk; }
        else { if (g.down) { g.down = false; g.from = [g.x, g.z]; } const s = (p - duty) / (1 - duty), e = s - Math.sin(s * TAU) / TAU, back = g.from[1] -= move * (1 - e); g.z = back + (g.home[2] + stride / 2 * walk - back) * e; g.x = g.from[0] + (g.home[0] * (this.rows > 2 ? 1 : .9) - g.from[0]) * e; g.up = Math.sin(Math.PI * s ** .8) * high * walk; g.roll = (.6 * (1 - smooth(s * 1.5)) + Math.sin(s * Math.PI) * (g.front ? .9 + .5 * m.pride : .55) - .14 * smooth((s - .7) / .3)) * walk; }
      } else {                                                                                                      // standing again: any foot left behind takes one step home
        if (!g.down) { g.down = true; g.step ||= { a: 0, from: [g.x, g.z] }; } if (!g.step && len(g.x - g.home[0], g.z - g.home[2]) > .012 * U && !this.legs.some(o => o.step && (o.pair === g.pair || this.rows < 3))) g.step = { a: 0, from: [g.x, g.z] };
        if (g.step) { const s = g.step.a = Math.min(1, g.step.a + dt / (.20 + .12 * m.weight)), e = smooth(s); g.x = mixed(g.step.from[0], g.home[0], e); g.z = mixed(g.step.from[1], g.home[2], e); g.up = Math.sin(Math.PI * s) * this.hip * .10; g.roll = Math.sin(Math.PI * s) * .5; if (s >= 1) g.step = null; }
      }
    }
    if (walk > 0) {
      const q = walk, two = this.rows === 1, soft = this.rows > 2 ? .35 : 1, bob = Math.cos(ph * 2 + (two ? .3 : 0)), sway = Math.sin(ph), heavy = .7 + .9 * m.weight, prance = .7 + .8 * m.pride + .5 * m.play; if (this.legs.length) { root.y += (-.035 + bob * .028 * heavy * prance) * this.hip * q * soft; root.x += sway * .028 * (two ? 1.5 : .6) * heavy * this.hip * q * soft; root.rz += sway * (two ? .045 : .035) * heavy * q * soft; root.ry += Math.cos(ph) * (two ? .10 : .05) * q * soft; root.rx += Math.sin(ph * 2) * .014 * q * soft + (two ? .05 * m.energy + .10 * m.menace - .05 * m.pride : 0) * q; }
      this.spine.forEach(i => this.bend(i, 0, -Math.cos(ph) * (two ? .055 : .03) * q * soft, -sway * (two ? .025 : .012) * heavy * q)); if (this.upper) this.upper.ids.slice(0, 4).forEach(i => this.bend(i, -.012 * Math.cos(ph * 2) * q, .03 * Math.sin(ph) * q));
      const nod = Math.cos(ph * 2 + .7) * (.022 + .05 * m.pride + .03 * m.play - .02 * m.menace) * q; (this.upper ? this.upper.ids.slice(4, 6) : this.necks).forEach(i => this.bend(i, nod)); this.heads.forEach(h => this.bend(h, -nod * 1.3, 0, sway * .02 * q));
      this.arms.forEach(a => { const s = Math.sin(ph + (a.side > 0 ? 0 : Math.PI) + (a.pair || 0) * .9), k = (.30 + .40 * m.energy + .16 * m.pride - .18 * m.nerves) * q * (this.rows > 1 ? .4 : 1); this.bend(a.bones[0], s * k, 0, a.side * (.05 + .06 * m.weight) * q); this.bend(a.bones[1], Math.min(0, s * k * .7) - .14 * q); });
    }
    return ph;
  }
  tails(t, still, walk, dance, ph) {
    const m = this.m, wag = (.05 + .16 * m.play + .05 * m.energy) * (1 - .8 * m.menace * (1 - m.play)), fast = this.whole(1.2 + 5.5 * m.play * m.energy + 2 * m.nerves), slow = this.whole(.9), beat = this.beat * Math.PI, chains = this.chains.filter(c => c.kind === 'tail' && !c.bones.some(b => this.limb.has(b))).map(c => c.bones); if (this.sting) chains.push(this.sting);
    for (const c of chains) {
      const n = c.length, d = unit(sub(this.H[c[n - 1]], this.H[c[0]])), side = unit([0, -d[2], d[1]]), lift = clamp(this.high * 1.1, -.6, .7) * (c === this.sting ? .15 : 1), L = 4 / Math.max(4, n); if (this.kind === 'none' && c !== this.sting) continue;        // a legless body is all tail: glide() moves it
      c.forEach((b, j) => { const q = j / n; this.bend(b, lift / Math.max(3, n) * 1.6 + (.018 * Math.sin(t * slow - j * .7) * still + .035 * Math.cos(ph * 2 - j * .8) * walk) * L); this.turn(b, about(side, (wag * Math.sin(t * fast - j * .55) * still + (.07 + .10 * m.play) * Math.sin(ph - j * .6) * walk + (.10 + .22 * m.play + .10 * m.energy) * Math.sin(beat * (m.play > .5 ? 2 : 1) - j * .5) * dance) * L * (.6 + q * .7))); });
      if (c === this.sting) this.bend(c[0], this.jab);
    }
  }
  // Wings: half folded and shuffling at rest, opened on the beat, beating when nothing else carries the body.
  flap(t, still, walk, dance, ph) {
    if (!this.wings.length) return; const m = this.m, fly = this.kind === 'none' ? 1 : 0, shuffle = still * Math.max(0, Math.sin(t * .55 + 1)) ** 18, A = this.span, p = this.clock(5 + 3 * m.energy, 2);
    for (const g of this.wings) {
      const s = g.side, lag = (g.pair || 0) * .6, fold = (.30 + .22 * m.nerves - .30 * m.pride) * (1 - fly) * (1 - .6 * dance), a = -fold + fly * (.5 + .2 * walk) * Math.sin(p - lag) + shuffle * .28 * Math.sin(t * 13 - lag) + .03 * wave(t, .8, 1.3) * still + walk * (1 - fly) * .07 * Math.sin(ph * 2 - lag) + this.wingbeat * dance + this.flare;
      g.bones.forEach((b, j) => { this.turn(b, about(A, s * (j ? a * .28 + fly * .35 * Math.sin(p - lag - j * .8) + this.wingbeat * dance * .4 : a))); if (j) this.bend(b, 0, s * fold * .55, 0); });
    }
  }
  // No legs: the body itself is the wave, from the neck to the end of the tail.
  glide(root, t, calm, walk, dance) {
    const m = this.m, tail = this.chains.filter(c => c.kind === 'tail').flatMap(c => c.bones), line = [...this.spine.slice().reverse(), ...tail], amp = (.05 * calm + .16 * walk + .10 * dance) * (.7 + .7 * m.energy), p = this.steady ? this.clock(1.3 + 2.2 * m.energy) : (this.wavelet = (this.wavelet ?? 0) + (t - (this.last ?? t)) * (1.3 + 2.2 * m.energy + 1.6 * m.nerves - .7 * m.weight) * (1 + walk * .8)); this.last = t;
    const k = 1 / Math.max(1, Math.sqrt(line.length / 6)); line.forEach((b, j) => this.bend(b, 0, amp * k * (.35 + 1.3 * j / line.length) * Math.sin(p - j * .62) * (j < this.spine.length ? -1 : 1), 0)); root.ry += amp * .5 * Math.sin(p + .5); this.necks.forEach(i => this.bend(i, 0, -amp * .35 * Math.sin(p + .3)));
    if (this.afloat) { const q = this.steady ? p : p * .5; root.y += (.030 * Math.sin(q) * calm + .02 * walk * Math.sin(p)) * this.U; root.rz += .05 * Math.sin(q + 1) * calm; root.rx += .04 * Math.cos(q) * calm; }
    for (const f of this.fins) f.bones.forEach((b, j) => this.turn(b, about(this.span, f.side * ((.05 * calm + .16 * walk + .22 * dance) * Math.sin(p - j * .5 + (f.pair || 0)) - .03))));
  }
  // Tentacles: a slow wave runs outwards, each arm a little later than its neighbour; walking lifts and reaches in turn.
  crawl(root, t, calm, walk, dance) {
    const m = this.m, p = this.clock(1.0 + 1.1 * m.energy + 1.2 * m.nerves - .4 * m.weight), r = this.steady ? 1 : 1.5, beat = this.beat * Math.PI, many = this.soft.length; this.soft.forEach((g, a) => {
      const n = g.bones.length, e = this.H[g.bones[Math.min(n - 1, 5)]], o = this.H[g.bones[0]], d = unit([e[0] - o[0] || .01 * g.side, 0, e[2] - o[2]]), over = [d[2], 0, -d[0]], own = a * TAU * 3 / many;      // `over` lifts an arm, Y turns it round
      g.bones.forEach((b, j) => { const free = smooth((j / n - .08) / .45), up = walk * .16 * Math.max(0, Math.sin(p * r - j * .35 + own)) * (j < 3 ? 1 : -.45) + dance * .17 * Math.max(0, Math.sin(beat - j * .30 + own)) * (j < 4 ? 1 : -.30) + .035 * calm * free * Math.sin(p - j * .6 + own * 1.7); this.turn(b, about([0, 1, 0], free * (.07 * calm * Math.sin(p - j * .5 + own) + .12 * walk * Math.sin(p * r - j * .55 + own) + .13 * dance * Math.sin(beat - j * .55 + own)))); this.turn(b, about(over, -up)); });
    }); if (this.kind === 'ring') { root.y += (.012 * Math.sin(p) * calm + .035 * walk * (.5 + .5 * Math.sin(p * r))) * this.U; root.rz += .025 * Math.sin(p) * Math.max(calm, walk); }
  }

  // --- dancing -------------------------------------------------------------------------------------------------------
  // The two moves that suit the creature best, taking turns: eight beats, eight beats, then the other one.
  dancing(root, dt, k) {
    const m = this.m, bpm = this.bpm = clamp(98 + 46 * m.energy + 34 * m.nerves + 16 * m.play - 46 * m.weight - 14 * m.grace, 62, 176), score = [m.pride * 1.25, m.nerves * 1.35, (m.play + m.energy) * .60, (m.menace + m.weight) * .62, m.grace * 1.05], best = this.moves = MOVES.map((n, i) => [score[i], n]).sort((a, b) => b[0] - a[0]).map(a => a[1]).slice(0, 2);
    this.beat += dt * bpm / 60; const b = this.beat, bar = Math.floor(b / 8), pick = q => best[q >= 0 && q % 3 === 2 ? 1 : 0], now = pick(bar), was = pick(bar - 1), f = smooth((b % 8) / .6), a = this.move(now, b), o = f < 1 && was !== now ? this.move(was, b) : null; if (o) { for (const q in a) if (typeof a[q] === 'number' && q !== 'spin') a[q] = mixed(o[q], a[q], f); a.lift = a.lift.map((v, i) => mixed(o.lift[i], v, f)); a.kick = a.kick.map((v, i) => mixed(o.kick[i], v, f)); }
    const h = this.hip, neck = this.upper ? this.upper.ids.slice(4, 6) : this.necks, body = this.upper ? [...this.spine, ...this.upper.ids.slice(0, 4)] : this.spine, share = 3 / Math.max(3, body.length); root.y += (a.y - .07) * h * k; root.x += a.x * h * k; root.z += a.z * h * k; root.rx += a.pitch * k; root.ry += a.yaw * k; root.rz += a.roll * k; this.yaw = a.spin; this.wingbeat = a.wing;
    body.forEach(i => this.bend(i, a.curl * k * share, a.twist * k * share, -a.roll * .5 * k * share)); neck.forEach(i => this.bend(i, a.nod * .5 * k, a.shake * .3 * k, a.tilt * .3 * k)); this.heads.forEach((q, i) => this.bend(q, a.nod * .35 * k, (i % 2 ? -1 : 1) * a.shake * .5 * k, a.tilt * .7 * k));
    this.legs.forEach((g, i) => { const v = a.lift[i] * k; g.up += v * h * .34; g.roll += v * .9; g.tuck = a.kick[i] * h * .3 * k; }); this.lift(root, a.hop * h * k);
    this.arms.forEach(g => { const left = g.side > 0, r = left ? a.armL : a.armR, flex = left ? a.flexL : a.flexR; this.bend(g.bones[0], a.armS * g.side * k, 0, g.side * r * k); this.bend(g.bones[1], -flex * k, 0, g.side * r * .25 * k); if (g.bones[2] !== undefined) this.bend(g.bones[2], .3 * Math.sin(b * TAU) * k); });
  }
  move(name, b) {
    const n = this.legs.length, i = Math.floor(b), f = b - i, side = i % 2 ? 1 : -1, v = { x: 0, y: 0, z: 0, hop: 0, pitch: 0, yaw: 0, roll: 0, curl: 0, twist: 0, nod: 0, shake: 0, tilt: 0, spin: 0, wing: 0, armL: .2, armR: .2, armS: 0, flexL: .3, flexR: .3, lift: new Array(n).fill(0), kick: new Array(n).fill(0) }, hit = Math.exp(-f * 5.5), s = Math.sin(b * Math.PI), c = Math.cos(b * Math.PI), eight = b % 8, two = this.rows === 1, leg = (g, o) => (this.legs[g].side > 0 ? 0 : 1) + (two ? 0 : this.legs[g].pair) + o;
    const snap = (x, r = 7) => Math.tanh(Math.sin(x) * r * .5);                          // goes to one side, holds, goes to the other
    if (name === 'bounce') {                                                               // jumping about, twisting, four quarter turns in the air at the end
      const last = eight >= 4, j = last ? Math.sin(Math.PI * clamp((f - .15) / .7)) : 0; v.y = -.13 * (1 - Math.abs(s)) - (last ? .06 * hit : 0); v.hop = j * .34; v.spin = last ? (Math.floor(eight) - 4 + smooth((f - .15) / .7)) * Math.PI / 2 : 0; v.roll = .13 * s * side * (last ? .2 : 1); v.x = .10 * snap(b * Math.PI) * (last ? 0 : 1); v.pitch = two ? .05 * c : .09 * Math.sin(b * Math.PI + .6) * (last ? .3 : 1); v.twist = .10 * snap(b * Math.PI); v.nod = .34 * Math.cos(b * TAU); v.tilt = .22 * snap(b * Math.PI); v.wing = .55 * Math.sin(b * TAU); v.armL = 1.5 + .5 * s; v.armR = 1.5 - .5 * s; v.flexL = v.flexR = .5 + .4 * Math.cos(b * TAU);
      if (!last) for (let g = 0; g < n; g++) if (leg(g, i) % 2 === 0) { v.lift[g] = Math.sin(Math.PI * f) * .9; v.kick[g] = Math.sin(Math.PI * f) * .4; }
    } else if (name === 'strut') {                                                         // slow, tall, posing: one leg lifted and held, a toss of the head on the fourth beat
      const h = b / 2, p = Math.floor(h), r = h - p, hold = smooth(r / .22) * (1 - smooth((r - .72) / .2)), who = [0, 3, 1, 2][p % 4] % Math.max(1, n), toss = eight % 4 >= 3 ? Math.sin(Math.PI * f) : 0, up = p % 2; v.y = .02 - .03 * hit; v.x = .09 * snap(b * Math.PI / 2, 9); v.yaw = .16 * snap(b * Math.PI / 4, 8); v.roll = -.05 * snap(b * Math.PI / 2, 9); v.pitch = two ? -.05 : -.07; v.curl = -.05; v.nod = -.16 - .34 * toss + .06 * hit; v.shake = .55 * snap(b * Math.PI / 4 + .6, 9); v.tilt = .10 * snap(b * Math.PI / 2, 9); v.wing = .55 + .28 * snap(b * Math.PI / 2, 6); v.armL = up ? 2.3 * hold + .3 : .55; v.armR = up ? .55 : 2.3 * hold + .3; v.flexL = up ? .1 : 1.1; v.flexR = up ? 1.1 : .1; if (n) { v.lift[who] = hold * 1.05; v.kick[who] = hold * .55; }
    } else if (name === 'jitter') {                                                        // tiny quick steps, eyes everywhere, then frozen, then a start
      const frozen = eight >= 6 && eight < 7.5, jump = eight >= 7.5 ? Math.sin(Math.PI * (eight - 7.5) * 2) : 0, on = frozen ? 0 : 1, q = b * 2, u = q - Math.floor(q); v.y = -.14 + on * .035 * Math.cos(q * TAU) - (frozen ? .06 : 0) + .06 * jump; v.hop = jump * .20; v.x = on * .035 * Math.sin(q * Math.PI) + (frozen ? .006 * Math.sin(b * 60) : 0); v.roll = on * .035 * Math.sin(q * Math.PI); v.shake = frozen ? .75 : .75 * snap(b * Math.PI + .4, 12); v.nod = .02 + on * .10 * Math.cos(q * TAU); v.curl = .10; v.tilt = .10 * snap(b * TAU, 5); v.wing = -.15 + on * .22 * Math.sin(b * TAU * 2) + jump * .7; v.armL = v.armR = .25 + jump * 1.6; v.flexL = v.flexR = 1.5; v.armS = on * .12 * Math.sin(q * TAU); if (on) for (let g = 0; g < n; g++) if (leg(g, Math.floor(q)) % 2 === 0) v.lift[g] = Math.sin(Math.PI * u) * .42;
    } else if (name === 'stomp') {                                                         // heavy: lift, wait, slam, and the head goes down with it
      const h = b / 2, p = Math.floor(h), r = h - p, up = smooth(r / .5) * (r < .72 ? 1 : 1 - smooth((r - .72) / .06)), slam = r > .78 ? Math.exp(-(r - .78) * 14) : r < .1 ? Math.exp(-(r + .22) * 14) : 0, w = p % 2 ? 1 : -1; v.y = -.04 - .17 * slam + .02 * up; v.x = -.10 * w * up; v.roll = .10 * w * up - .03 * w * slam; v.nod = -.20 * up + .75 * slam; v.curl = .10 * slam - .04 * up; v.shake = .22 * w * up; v.tilt = -.16 * w * up; v.twist = .08 * w * up; v.wing = .5 * up - .5 * slam; v.armL = w > 0 ? 1.9 * up : .4; v.armR = w < 0 ? 1.9 * up : .4; v.flexL = v.flexR = .5 + .7 * up; this.legs.forEach((g, q) => { if (g.side === w && (two || (g.pair + (p >> 1)) % 2 === 0)) { v.lift[q] = up * .95; v.kick[q] = up * .3; } });
    } else {                                                                               // waltz: everything flows, nothing stops
      const a = b * Math.PI / 2, q = b * Math.PI / 4; v.x = .13 * Math.sin(q * 2); v.y = -.05 + .045 * Math.cos(a * 2); v.roll = -.09 * Math.sin(q * 2 + .3); v.yaw = .30 * Math.sin(q); v.twist = .10 * Math.sin(q * 2 + .9); v.pitch = .03 * Math.sin(a); v.curl = .06 * Math.sin(q * 2 + 1.2); v.nod = -.10 + .20 * Math.sin(q * 4 + .8); v.shake = .45 * Math.sin(q * 2 + 1.1); v.tilt = .26 * Math.sin(q * 2 + .5); v.wing = .30 + .38 * Math.sin(a); v.armL = 1.25 + .75 * Math.sin(q * 2); v.armR = 1.25 - .75 * Math.sin(q * 2); v.flexL = .35 + .3 * Math.sin(a); v.flexR = .35 - .3 * Math.sin(a); for (let g = 0; g < n; g++) { const r = (b / 4 + (leg(g, 0) % 2 ? .5 : 0) + (this.legs[g].pair ? .12 : 0)) % 1; if (r < .36) { v.lift[g] = Math.sin(Math.PI * r / .36) * .55; v.kick[g] = Math.sin(Math.PI * r / .36) * .35; } }
    }
    return v;
  }
  // Touched: what it does depends on who it is.
  react(root, t) {
    const { at, kind, side } = this.poked, u = (t - at) / { hop: .62, flinch: .75, lunge: .8, huff: 1.1, lean: 1.0 }[kind], h = this.hip, neck = this.upper ? this.upper.ids.slice(4, 6) : this.necks; if (u >= 1) { this.poked = null; return; } const pop = Math.sin(Math.PI * clamp(u)), quick = smooth(u / .14) * (1 - smooth((u - .4) / .6)), nod = (x, y = 0, z = 0) => { neck.forEach(i => this.bend(i, x * .5, y * .3, z * .3)); this.heads.forEach(i => this.bend(i, x * .3, y * .5, z * .6)); };
    if (kind === 'hop') { const j = Math.sin(Math.PI * clamp((u - .18) / .6)); root.y -= .16 * h * pop * (Math.exp(-(((u - .1) / .09) ** 2)) + Math.exp(-(((u - .85) / .09) ** 2))); this.lift(root, j * .42 * h); nod(-.35 * j, .3 * side * pop, .25 * side * pop); this.flare = .6 * j; }
    else if (kind === 'flinch') { root.y -= .20 * h * quick; root.x -= .08 * h * side * quick; root.z -= .10 * h * quick; root.rz += .05 * side * quick; nod(.55 * quick, -.7 * side * quick, 0); this.lift(root, .10 * h * Math.sin(Math.PI * clamp(u / .22))); this.flare = .35 * quick; this.lids = Math.max(this.lids, u < .3 ? 1 : 0); }
    else if (kind === 'lunge') { root.z += .16 * h * quick; root.y -= .10 * h * quick; root.rx += .06 * quick; nod(-.10 * quick, .35 * side * quick, .10 * side * quick); this.flare = .8 * quick; this.jab = -.5 * quick; }
    else if (kind === 'huff') { nod(-.60 * pop, -.55 * side * pop, .12 * side * pop); root.y += .02 * h * pop; root.ry -= .06 * side * pop; this.flare = .45 * pop; this.lids = Math.max(this.lids, .75 * pop); }
    else { root.x -= .12 * h * side * pop; root.rz += .10 * side * pop; nod(.12 * pop, .55 * side * pop, .22 * side * pop); }
  }
  // Off the ground, feet and all.
  lift(root, y) { root.air += y; for (const g of this.legs) g.up += y; }

  // --- bones -----------------------------------------------------------------------------------------------------------
  solve(root) {
    const { R, P, H, L, parent } = this, turn = euler(root.rx, root.ry, root.rz), base = [root.x, root.y + root.air, root.z], place = drop => { for (const i of this.order) { if (this.limb.has(i)) continue; const p = parent[i]; if (p < 0) { R[i] = times(turn, L[i]); P[i] = plus(H[i], [base[0], base[1] - drop, base[2]]); } else { R[i] = times(R[p], L[i]); P[i] = plus(turned(R[p], sub(H[i], H[p])), P[p]); } } };
    place(0); let drop = 0;
    // A planted foot never leaves its place: if a leg is too short for the pose, the body comes down to it.
    const hipOf = g => { const u = g.bones[0], p = parent[u]; return p < 0 ? H[u] : plus(turned(R[p], sub(H[u], H[p])), P[p]); }; for (let go = 0; go < 3 && this.legs.length; go++) { let more = 0; for (const g of this.legs) { const a = hipOf(g), e = this.ankle(g), x = a[0] - e[0], z = a[2] - e[2], y = a[1] - e[1], most = g.reach * .992, room = Math.sqrt(Math.max(0, most * most - x * x - z * z)); if (y > room) more = Math.max(more, Math.min(y - room, .5 * g.tall)); } if (more < 1e-4) break; drop += more; place(drop); }
    for (const g of this.legs) this.leg(g, hipOf(g)); if (this.yaw) this.spin(this.yaw);
    // A limb that is only just growing (or on its way out) is drawn small, from its own root.
    const g = this.sprout, at = g ? [] : P; if (g) for (const i of this.order) { const p = parent[i], k = p < 0 || !g.on.has(p) ? 1 : g.size; at[i] = p < 0 ? P[i] : plus(at[p], sub(P[i], P[p]), k); }
    for (let i = 0; i < this.n; i++) { const [x, y, z, w] = R[i], h = H[i], p = at[i], s = (1 + this.swell[i]) * (g && g.on.has(i) ? Math.max(.01, g.size) : 1), o = i * 12, M = this.M, a = (1 - 2 * (y * y + z * z)) * s, b = 2 * (x * y - z * w) * s, l = g && g.on.has(i) ? s : 1, c = 2 * (x * z + y * w) * l, d = 2 * (x * y + z * w) * s, e = (1 - 2 * (x * x + z * z)) * s, f = 2 * (y * z - x * w) * l, q = 2 * (x * z - y * w) * s, r = 2 * (y * z + x * w) * s, u = (1 - 2 * (x * x + y * y)) * l; M[o] = a; M[o + 1] = b; M[o + 2] = c; M[o + 3] = p[0] - a * h[0] - b * h[1] - c * h[2]; M[o + 4] = d; M[o + 5] = e; M[o + 6] = f; M[o + 7] = p[1] - d * h[0] - e * h[1] - f * h[2]; M[o + 8] = q; M[o + 9] = r; M[o + 10] = u; M[o + 11] = p[2] - q * h[0] - r * h[1] - u * h[2]; }
  }
  spin(a) { const q = about([0, 1, 0], a), c = [this.centre[0], 0, this.centre[1]]; for (let i = 0; i < this.n; i++) { this.R[i] = times(q, this.R[i]); this.P[i] = plus(turned(q, sub(this.P[i], c)), c); } }
  footOf(g) { return [g.x, g.home[1] + g.up + Math.max(0, g.roll) * .028 * this.U, g.z + g.tuck]; }
  // Where the leg proper has to reach: the ankle above a paw or hoof, or the foot itself.
  ankle(g) { const f = this.footOf(g); if (g.bones.length !== 4) return f; const [, , m, p] = g.bones; return plus(f, turned(euler((g.front ? 1 : .8) * g.roll, 0, 0), sub(this.H[m], this.H[p]))); }
  // From the hip to a foot that is already placed: the leg keeps the bend it was born with.
  leg(g, A) {
    const { H, R, P } = this, b = g.bones, n = b.length, foot = this.footOf(g), last = b[n - 1];
    if (n === 4) {
      const [u, l, m, p] = b, target = this.ankle(g), uR = sub(H[l], H[u]), lR = sub(H[m], H[l]), a = len(...uR), c = len(...lR), d = sub(target, A), D = clamp(len(...d), Math.abs(a - c) * 1.05 + .001, (a + c) * .9985), dir = unit(d), rest = unit(sub(H[m], H[u])); let pole = turned(swing(rest, dir), plus(uR, rest, -dot(uR, rest))); pole = unit(plus(pole, dir, -dot(pole, dir)));
      const x = (D * D + a * a - c * c) / (2 * D), h = Math.sqrt(Math.max(0, a * a - x * x)), knee = plus(plus(A, dir, x), pole, h), end = plus(A, dir, D); R[u] = swing(unit(uR), unit(sub(knee, A))); P[u] = A; R[l] = swing(unit(lR), unit(sub(end, knee))); P[l] = knee; R[m] = swing(unit(sub(H[p], H[m])), unit(sub(foot, end))); P[m] = end; P[p] = foot; R[p] = euler(Math.max(0, g.roll) * .75 + Math.min(0, g.roll), 0, 0); return;
    }
    const rest = b.map(i => H[i]), S = rest.slice(1).map((p, i) => len(...sub(p, rest[i]))), pts = rest.map((p, i) => { const k = i / (n - 1); return plus(plus(p, sub(A, rest[0]), 1 - k), sub(foot, rest[n - 1]), k); }); for (let go = 0; go < 9; go++) { pts[n - 1] = foot; for (let i = n - 2; i >= 0; i--) pts[i] = plus(pts[i + 1], unit(sub(pts[i], pts[i + 1])), S[i]); pts[0] = A; for (let i = 1; i < n; i++) pts[i] = plus(pts[i - 1], unit(sub(pts[i], pts[i - 1])), S[i - 1]); }
    for (let i = 0; i < n - 1; i++) { R[b[i]] = swing(unit(sub(rest[i + 1], rest[i])), unit(sub(pts[i + 1], pts[i]))); P[b[i]] = pts[i]; } P[last] = foot; R[last] = euler(g.roll * .4, 0, 0);
  }
}
function legsByName(B) { const out = [], id = new Map(B.map((b, i) => [b.name, i])); for (const [name, i] of id) { const q = /^(humerus|femur)#(\d+)\.([LR])$/.exec(name); if (!q) continue; const front = q[1] === 'humerus', rest = (front ? ['radius', 'metacarpus', 'forepaw'] : ['tibia', 'metatarsus', 'hindpaw']).map(k => id.get(`${k}#${q[2]}.${q[3]}`)); if (rest.every(v => v !== undefined) && B[rest[2]].head[1] < .25 * B[i].head[1]) out.push({ bones: [i, ...rest], front, side: q[3] === 'L' ? 1 : -1, pair: +q[2], at: front ? 1 : 0 }); } return out; }

// --- the same movements as loops, for the download ---------------------------------------------------------------------
// -> [{ name, times, turns: [per bone: [x,y,z,w] per frame], places: [per bone: [x,y,z] per frame, from its parent] }]
export function loops(model, manner = model.manner, fps = 24) {
  return ['rest', 'walk', 'dance'].map(mode => {
    const mo = new Motion(model, manner, { steady: true }); mo.play(mode); mo.w = { walk: +(mode === 'walk'), dance: +(mode === 'dance'), calm: 1 }; const step = 1 / 60, lead = mode === 'walk' ? 3 : 0; let time = LOOP; mo.update(0);
    if (mode === 'walk') { while (mo.phase < lead) mo.update(Math.min(step, (lead - mo.phase) * mo.cycle + 1e-9)); time = mo.cycle; } else if (mode === 'dance') { mo.beat = 24; time = 24 * 60 / mo.bpm; }
    const n = Math.max(8, Math.round(time * fps)), dt = time / n, name = mode[0].toUpperCase() + mode.slice(1), clip = { name, times: new Float32Array(n + 1), turns: mo.bones.map(() => []), places: mo.bones.map(() => []) };
    for (let f = 0; f <= n; f++) { mo.update(f ? dt : 0); clip.times[f] = f * dt; for (let i = 0; i < mo.n; i++) { const p = mo.parent[i], back = p < 0 ? [0, 0, 0, 1] : [-mo.R[p][0], -mo.R[p][1], -mo.R[p][2], mo.R[p][3]], T = clip.turns[i]; let q = times(back, mo.R[i]); const l = Math.hypot(...q), last = T[f - 1], sign = last && last[0] * q[0] + last[1] * q[1] + last[2] * q[2] + last[3] * q[3] < 0 ? -1 : 1; T.push(q.map(v => v * sign / l)); clip.places[i].push(p < 0 ? [...mo.P[i]] : turned(back, sub(mo.P[i], mo.P[p]))); } }
    return clip;
  });
}
