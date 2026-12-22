// Everything a creature does while it dances, from the feet to the wing tips. motion.js calls perform() once a frame.
// The score (score.js) says when; steps.js says what: big poses, held for a moment, and where every foot is put down. This file gives
// each part of the body its role: hips and torso carry the beat, feet step on it, the head answers between beats, tails and tentacles
// pass a wave along, wings hit the accents. Apart from the way in and out, a pose depends only on the creature, the score and the beat.
import { about, clamp, euler, len, mixed, plus, smooth, sub, swing, TAU, times, turned, unit } from './motion.js';
import { beatAt, score as write, seedOf, styleOf, timeOf } from './score.js';
import { IX, mixInto, phraseOf } from './steps.js';
const AHEAD = 60;                                                                                    // a landing is announced this many milliseconds early

// --- who dances -------------------------------------------------------------------------------------------------------
export function crewOf(mo) {
  if (mo.crew) return mo.crew; const rows = [...new Set(mo.legs.map(g => g.pair))].sort((a, b) => mean(mo.legs, a) - mean(mo.legs, b)), many = mo.legs.length;
  const legs = mo.legs.map((g, i) => ({ i, side: g.side, row: rows.indexOf(g.pair), front: rows.length > 1 && rows.indexOf(g.pair) === rows.length - 1, home: g.home })), busy = new Set([...mo.limb, ...mo.fins.flatMap(f => f.bones), ...mo.soft.flatMap(f => f.bones)]);
  const chains = mo.chains.filter(c => !c.bones.some(b => busy.has(b))), nose = c => c.kind === 'trunk' || /^(nose|trunk)/.test(mo.bones[c.bones[0]].name), plan = mo.kind === 'legs' ? (rows.length === 1 ? 'two' : rows.length === 2 ? 'four' : 'many') : mo.kind === 'ring' ? 'ring' : mo.afloat ? 'swim' : 'crawl';
  return mo.crew = { plan, legs, rows: rows.length, tails: chains.filter(c => c.kind === 'tail').map(c => c.bones), trunks: chains.filter(nose).map(c => c.bones), arms: mo.arms.length, wings: mo.wings.length, upper: !!mo.upper, heads: mo.heads.length, heavy: mo.m.weight, many };
}
const mean = (legs, p) => { const l = legs.filter(g => g.pair === p); return l.reduce((a, g) => a + g.home[2], 0) / l.length; };

// --- in and out --------------------------------------------------------------------------------------------------------
// to: { style, seed, now }. now() is a clock in milliseconds: with it the body keeps to the wall clock, and so to the music.
export function cue(mo, mode, to = {}) {
  const d = mo.dancer; if (mode !== 'dance') { if (d?.playing) { d.out = { s: 0, hop: d.hop || 0, turns: (d.turns || []).map(q => ({ ...q, to: Math.round((q.at + q.rate * .18) / TAU) * TAU })), feet: mo.legs.map(g => [g.x, g.z, Math.max(0, g.up - (d.hop || 0)), g.roll]) }; d.playing = false; mo.hear?.('move', { playing: null, score: null, start: null }); } return; }
  const seed = to.seed ?? d?.seed ?? seedOf(mo.bones.map(b => b.name).join('') + JSON.stringify(mo.m)), style = to.style && to.style !== 'auto' ? to.style : styleOf(mo.manner || mo.m), S = write(style, mo.manner || mo.m, seed);
  if (d?.playing && mo.mode === 'dance') { if (d.score.style === style && !d.next) return; const beat = d.beat, bar = Math.ceil((beat + .25) / 2) * 2, start = d.start === null ? null : timeOf(d.score, bar, d.start); d.next = { score: S, bar, start }; mo.hear?.('move', { playing: 'dance', score: S, start }); return; }
  const now = to.now || null, start = now ? now() + 120 : null; mo.dancer = { score: S, seed, now, start, beat: 0, seen: 0, playing: true, next: null, was: null, ground: mo.travel }; mo.beat = 0; settle(mo); mo.hear?.('move', { playing: 'dance', score: S, start });
}
// The feet are wherever they are: each takes one small step into the dance.
function settle(mo) { mo.legs.forEach((g, i) => { g.off = [g.x - g.home[0], g.z - g.home[2]]; g.off.a = len(...g.off) > .008 * mo.U ? -.12 * (i % 2) - .05 * (i >> 1) : 1; g.hang = 0; }); }
// An edit during a dance puts another body in the same place: it goes on from the same beat.
export function inherit(from, to) { const d = from.dancer; if (!d || from === to) return; const fresh = S => S && Object.assign({}, S, { stages: null }); to.dancer = { ...d, score: fresh(d.score), next: d.next && { ...d.next, score: fresh(d.next.score) }, was: null, out: d.out && { ...d.out } }; to.legs.forEach(g => { g.off = Object.assign([0, 0], { a: 1 }); g.hang = 0; }); }
// For the download: groove, build-up, signature and finish, closed into a loop.
export function reprise(mo) { const d = mo.dancer, k = d.score.phrases.map(p => p.kind), a = k.indexOf('build'), order = [Math.max(0, a - 1), a, k.indexOf('signature'), k.length - 1]; d.pick = order; d.beat = 0; return order.length * 8 * 60 / d.score.bpm; }

// The straight clock to the written beat, and back: the second half of a swung beat comes late.
const late = S => .5 + S.swing / 6, writtenOf = (S, b) => { const i = Math.floor(b), f = b - i, m = late(S); return i + (f < m ? f * .5 / m : .5 + (f - m) * .5 / (1 - m)); }, clockOf = (S, b) => { const i = Math.floor(b), f = b - i, m = late(S); return i + (f < .5 ? f * m / .5 : m + (f - .5) * (1 - m) / .5); };

// --- one frame ----------------------------------------------------------------------------------------------------------
export function perform(mo, root, dt, k) {
  const d = mo.dancer; if (!d) return; const crew = crewOf(mo); mo.bpm = d.score.bpm; if (d.playing) mo.travel = d.ground;           // the ground stops where the dance begins
  const before = d.beat;
  if (d.now && d.playing) d.beat = beatAt(d.score, d.now(), d.start); else d.beat += dt * d.score.bpm / 60 * (d.playing ? 1 : Math.max(0, 1 - d.out.s / .25) ** 2);          // at the end the beat runs out, it is not cut
   if (Math.abs(d.beat - before) > 1.5 && d.playing) settle(mo);
  if (d.next && d.beat >= d.next.bar) { d.was = { score: d.score, lead: d.next.bar, k: 0 }; const over = d.beat - d.next.bar; Object.assign(d, { score: d.next.score, start: d.next.start, beat: over * d.next.score.bpm / d.score.bpm, seen: 0, next: null }); settle(mo); }
  mo.beat = d.beat; const now = poseAt(mo, d.score, d.beat, d.pick), v = now.v;
  if (d.was) { d.was.k += dt * d.score.bpm / 60; const f = smooth(d.was.k); if (f >= 1) d.was = null; else { const old = poseAt(mo, d.was.score, d.was.lead + d.was.k); mixInto(v, old.v, 1 - f); } }
  if (!mo.twinned && !mo.steady) mo.stage = d.playing ? stage(mo, d) : null; if (d.playing) { const old = d.turns; d.turns = [now.roll, now.flip, now.spin].map((a, i) => { const at = i === 2 && mo.legs.length ? a : a * k, was = old?.[i].at ?? at, step = at - was; return { at, rate: dt > 0 && Math.abs(step) < 1 ? step / dt : 0 }; }); now.turns = d.turns.map(q => q.at); } else { d.out.s += dt; now.turns = [0, 1, 2].map(i => d.out.turns[i] ? home(d.out.turns[i], d.out.s / OUT) : 0); }
  body(mo, crew, root, v, now, k); feet(mo, crew, root, v, now, dt, k, d); if (d.playing) tell(mo, d, k); if (!d.playing && d.out.s >= OUT && k < .01) mo.dancer = null;
}
// A turn that is broken off swings on to the nearest whole turn, with the speed it had.
const OUT = .5, home = (q, u) => { if (u >= 1) return 0; const a = u * u * (3 - 2 * u), b = u * (1 - u) * (1 - u) * OUT; return q.at + (q.to - q.at) * a + q.rate * b; };
export function poseAt(mo, S, clock, pick) {
  const crew = crewOf(mo), P = S.phrases.length, wrap = pick ? pick.length : 0, of = q => pick ? [0, pick[((q % wrap) + wrap) % wrap]] : [Math.floor(q / P), q % P], b = writtenOf(S, Math.max(0, clock)), blend = t => smooth((t - 7.6) / .4);
  // The last bit of a phrase already leans into the next one: its first pose is hit on the count, and its first step is on its way.
  const whole = (c, light) => { const n = Math.floor(c / 8), t = c - n * 8, now = phraseOf(crew, S, ...of(n)), out = now.at(t, light); if (t > 7.6) { const next = phraseOf(crew, S, ...of(n + 1)).at(t - 8, light); mixInto(out.v, next.v, blend(t)); if (out.ripple || next.ripple) { const A = out.ripple, B = next.ripple, w = blend(t); out.ripple = o => (A ? A(o) : 0) * (1 - w) + (B ? B(o) : 0) * w; } out.feet = out.feet.map((q, i) => { const w = next.feet[i]; return w.on ? { x: q.x * (1 - w.e) + w.x, z: q.z * (1 - w.e) + w.z, up: Math.max(q.up, w.up), roll: Math.max(q.roll, w.roll) } : q; }); } return out; };
  const out = whole(b), late = new Map(); out.lag = q => { const id = Math.round(q * 40); if (late.has(id)) return late.get(id); const c = b - id / 40, v = c < 0 && !pick ? whole(0, true).v : whole(c, true).v; late.set(id, v); return v; }; return out;
}
// How much room the camera should leave, a little ahead of time: { k: how much further away, up: how much higher it looks }.
function stage(mo, d) {
  const S = d.score, P = S.phrases.length, all = (S.stages ||= new Map()), id = n => d.pick ? n % d.pick.length : n % (P * 2), n = Math.floor(d.beat / 8), t = d.beat - n * 8; for (const q of [id(n), id(n + 1)]) { if (!all.has(q)) all.set(q, { t: -1, top: 0, side: 0, k: 1.15, up: .04 * mo.U }); const it = all.get(q); if (it.t < 8) { look(mo, d, q, it); break; } }           // one look a frame, so that it never costs a picture
  // Room is made before it is needed, and taken back only when the pose is over.
  const a = all.get(id(n)), b = all.get(id(n + 1)), c = n && all.get(id(n - 1)); let { k, up } = a; if (c && c.k > k && t < 2.5) { const w = 1 - smooth(t / 2.5); k = mixed(k, c.k, w); up = mixed(up, c.up, w); } if (b && b.k > a.k && t > 5) { const w = smooth((t - 5) / 2.5); k = mixed(k, b.k, w); up = mixed(up, b.up, w); } return { k, up };
}
// A twin that is never drawn dances the phrase in advance; its highest and widest moments are measured.
function look(mo, d, q, it) {
  const twin = mo.twin ||= Object.assign(new mo.constructor({ bones: mo.bones, unit: mo.U, rig: { legs: mo.all, arms: [...mo.arms, ...mo.fins], chains: mo.chains, upper: mo.upper, wings: mo.wings, sting: mo.sting } }, mo.m, { steady: true }), { afloat: mo.afloat, crew: crewOf(mo), twinned: true, mode: 'dance' }), size = () => { let top = 0, side = 0; for (let i = 0; i < twin.n; i++) { const o = i * 12, M = twin.M, t = twin.bones[i].tail, x = M[o] * t[0] + M[o + 1] * t[1] + M[o + 2] * t[2] + M[o + 3], y = M[o + 4] * t[0] + M[o + 5] * t[1] + M[o + 6] * t[2] + M[o + 7], z = M[o + 8] * t[0] + M[o + 9] * t[1] + M[o + 10] * t[2] + M[o + 11] - twin.centre[1]; top = Math.max(top, y); side = Math.max(side, Math.hypot(x, z)); } return [top, side]; };
  if (!twin.born) { twin.w.dance = 0; twin.dancer = null; twin.update(0); twin.born = size(); twin.legs.forEach(g => { g.off = Object.assign([0, 0], { a: 1 }); }); } const [T, W] = twin.born; if (it.t < 0) { it.t = 0; it.top = T; it.side = W; }
  twin.w.dance = 1; twin.dancer = { score: d.score, beat: clockOf(d.score, q * 8 + it.t + .02), seen: 0, playing: true, next: null, was: null, start: null, now: null, ground: 0, pick: d.pick }; twin.update(0); const [a, b] = size(); it.top = Math.max(it.top, a); it.side = Math.max(it.side, b); it.t += .5; const edge = .06 * mo.U; if (it.t >= 8) { it.k = Math.min(2.1, Math.max((it.top + edge) / (T + edge), .8 * it.side / W, 1.06)); it.up = (it.top - T) / 2; }
}
// Tells the page about every foot that is about to land.
function tell(mo, d, k) {
  if (!mo.hear) return; const S = d.score, ahead = d.beat + AHEAD / 60000 * S.bpm; if (ahead < d.seen) d.seen = ahead; const P = S.phrases.length; for (let q = Math.floor(d.seen / 8); q * 8 <= ahead; q++) for (const l of phraseOf(crewOf(mo), S, Math.floor(q / P), q % P).lands) { const at = clockOf(S, q * 8 + l.beat); if (at > d.seen && at <= ahead) mo.hear('step', { limb: l.leg, side: l.side, weight: clamp(l.weight * (.35 + .65 * mo.m.weight)), in: Math.max(0, (at - d.beat) * 60000 / S.bpm) }); } d.seen = ahead;
}

// --- the parts and their roles --------------------------------------------------------------------------------------------
const back = q => [-q[0], -q[1], -q[2], q[3]], some = (q, k) => { const s = q[3] < 0 ? -1 : 1, x = q[0] * s * k, y = q[1] * s * k, z = q[2] * s * k, w = 1 + (q[3] * s - 1) * k, l = 1 / Math.hypot(x, y, z, w); return [x * l, y * l, z * l, w * l]; };
const RAD = Math.PI / 180, aim = (side, a, e) => { a *= RAD; e *= RAD; return [side * Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; };
export const rearing = (mo, crew) => crew.upper ? .42 : mixed(1.02, .50, smooth((mo.m.weight - .45) / .5));

function body(mo, crew, root, v, now, k) {
  const h = mo.hip, g = n => v[IX[n]] * k, U = mo.U, turnAll = (list, x, y, z) => list.forEach(i => mo.bend(i, x / list.length, y / list.length, z / list.length)), neck = mo.upper ? mo.upper.ids.slice(4, 6) : mo.necks, line = mo.upper ? mo.upper.ids.slice(0, 4) : mo.spine, four = crew.plan === 'four' || crew.plan === 'many', rear = g('rear') * rearing(mo, crew) * (crew.plan === 'many' ? .72 : 1), none = !four && crew.plan !== 'two', bow = g('bow') * (four ? .34 : none ? .20 : .75), buck = g('buck') * .46;
  root.x += g('x') * Math.max(h, crew.plan === 'many' ? .26 * U : 0); root.y += g('y') * h; root.z += g('z') * h; root.rx += g('pitch') + (four ? bow + buck - rear : bow * .35); root.ry += g('turn'); root.rz += g('lean') + now.turns[0];
  if (rear) { root.y -= Math.abs(rear) * .10 * h; root.z -= rear * .34 * h; } if (buck) root.y += buck * .85 * h; if (now.turns[1]) { root.rx += now.turns[1]; root.y += Math.abs(Math.sin(now.turns[1] / 2)) * .55 * U; }
  // The torso answers the hips: shoulders go the other way, so the middle of the body bends.
  turnAll(line, g('curl') * (none ? .4 : 1) + (four ? 0 : bow * .7), g('twist'), g('side')); if (mo.upper) { turnAll(mo.spine, 0, g('twist') * .3, g('side') * .3); if (four) turnAll(line, rear * .85 - buck * .8, 0, 0); }
  const level = four && !mo.upper ? rear * .62 - buck * .7 - bow * .9 : crew.plan === 'two' ? -bow * .5 : 0; turnAll(neck, g('nod') * .5 + level * .6, g('shake') * .35, g('tilt') * .4);
  mo.heads.forEach((b, i) => { if (!i) { mo.bend(b, g('nod') * .5 + level * .4, g('shake') * .65, g('tilt') * .6); return; } const w = now.lag(i * .5); mo.bend(b, w[IX.nod] * .8 * k, -w[IX.shake] * .7 * k, -w[IX.tilt] * .8 * k); });
  mo.eyeing = { x: g('gx'), y: g('gy'), k }; mo.lids = Math.max(mo.lids * (1 - k), g('lid'));
  arms(mo, v, now, k); wings(mo, v, k); if (crew.plan === 'crawl' || crew.plan === 'swim') { coil(mo, crew, root, v, now, k); above(mo, root, crew, k); } tails(mo, crew, v, now, k); if (crew.plan === 'ring') tentacles(mo, root, v, now, k); if (mo.legs.length || crew.plan === 'ring') clear(mo, root, crew);
  mo.ears.forEach((i, n) => { const s = mo.bones[i].name.includes('.R') ? -1 : 1, w = now.lag(.18 + .05 * n); mo.bend(i, -.6 * (w[IX.nod] - v[IX.nod]) * k, 0, s * -.5 * Math.abs(w[IX.y] - v[IX.y]) * k); });      // ears follow late
}
// Arms are aimed, not swung: where the upper arm points and where the forearm points, seen from the chest.
function arms(mo, v, now, k) {
  mo.arms.forEach(a => {
    const w = a.pair ? now.lag(.5 * a.pair) : v, other = a.pair % 2 === 1 ? -1 : 1, s = a.side * other > 0 ? 'L' : 'R', q = n => w[IX[n + s]], [b0, b1, b2] = a.bones, H = mo.H, f = k * clamp(v[IX.arms]); if (a.hard) { mo.stiffArm(a.bones, clamp(q('e') / 90 * .8 + .25, -.3, .85) * f, clamp((q('a') - 60) / 90 * .5, -.4, .4) * a.side * f, clamp(.6 - q('f') / 150, -.2, .8) * f); return; }
    const up = aim(a.side, q('a'), q('e')), fore = aim(a.side, q('b'), q('f')), one = some(swing(unit(sub(H[b1], H[b0])), up), f), d = turned(one, unit(sub(H[b2] || mo.bones[b1].tail, H[b1]))), two = some(swing(d, fore), f); mo.turn(b0, one); mo.turn(b1, times(times(back(one), two), one)); if (b2 !== undefined) { const all = times(two, one), n = unit(cross(fore, a.side > 0 ? [0, 0, 1] : [0, 0, -1])); mo.turn(b2, times(times(back(all), about(n, q('h') * f)), all)); }
  });
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function wings(mo, v, k) {
  for (const g of mo.wings) { const s = g.side, a = (clamp(v[IX.open] - .72, -.85, .55) * 1.05 + (g.pair % 2 ? -1 : 1) * v[IX.flap] * .36) * k, tuck = Math.max(0, .5 - v[IX.open]) * .9 * k; g.bones.forEach((b, j) => { mo.turn(b, about(mo.span, s * a * (j ? .34 : 1))); if (j) mo.bend(b, 0, s * tuck, 0); }); }
}
// The wave runs from the root to the tip, each joint a little later than the one before.
function tails(mo, crew, v, now, k) {
  const all = crew.plan === 'crawl' || crew.plan === 'swim' ? [] : crew.tails.map(c => c), H = mo.H, n = all.length; if (mo.sting) all.push(mo.sting);
  all.forEach((c, i) => { const L = c.length, sting = c === mo.sting, d = unit(sub(H[c[L - 1]], H[c[0]])), side = unit([0, -d[2], d[1]]), fan = n > 1 && !sting ? (i / (n - 1) - .5) * .5 * v[IX.open] : 0; c.forEach((b, j) => { const w = now.lag(.10 + j * .12 + (n > 1 ? (i % 3) * .08 : 0)), q = (.5 + j / L) / L * 1.7; mo.bend(b, clamp(w[IX.tailUp], -.4, 1.1) * (sting ? .35 : 1) * q * k); mo.turn(b, about(side, (w[IX.tailSide] * .8 * q + (j ? 0 : fan)) * k)); }); });
  for (const c of crew.trunks) c.forEach((b, j) => { const w = now.lag(j * .10), n = c.length, up = [0, .1, .2, .3].reduce((a, q) => a + now.lag(j * .10 + q)[IX.trunk] / 4, 0); mo.bend(b, (-up * (j < n * .4 ? 1.35 : .85) * 2.0 / n + .5 * w[IX.y]) * k, 0, w[IX.tailSide] * .55 / n * k); });
}
// No legs: the front of the body rises like a cobra, or a swimmer stands on its tail; what is left of the body carries the wave.
function coil(mo, crew, root, v, now, k) {
  const tail = crew.tails.flat(), rise = v[IX.rise] * k, swim = crew.plan === 'swim', neck = mo.upper ? [] : mo.necks, U = mo.U;
  if (swim) { const s = rise * (mo.upper ? .28 : mo.heads.length > 1 ? .55 : 1.12); root.rx -= s; root.y += Math.sin(s) * .42 * U; neck.forEach(b => mo.bend(b, s * .36)); mo.heads.forEach(b => mo.bend(b, mo.upper ? 0 : s * .30)); if (mo.upper) mo.upper.ids.slice(0, 3).forEach(b => mo.bend(b, s * .3)); tail.forEach((b, j) => mo.bend(b, -s * 1.1 / Math.max(3, tail.length) * (j / tail.length + .3))); mo.fins.forEach(f => f.bones.forEach((b, j) => { const w = now.lag(j * .10), e = w[IX['e' + (f.side > 0 ? 'L' : 'R')]] / 90; mo.turn(b, about(mo.span, f.side * clamp(e * .42 + .1, -.35, .5) * (j ? .55 : 1) * k)); })); }
  else { const s = rise * 1.25, n = mo.spine.length; mo.spine.forEach((b, j) => mo.bend(b, -s * [.42, .36, .22][j] * 3 / Math.max(3, n))); neck.forEach(b => mo.bend(b, s * .10)); mo.heads.forEach(b => mo.bend(b, s * .74)); }
  mo.spine.forEach((b, j) => { const w = now.lag((mo.spine.length - j) * .10); mo.bend(b, 0, w[IX.tailSide] * .10 * k, w[IX.x] * -.5 * k); }); tail.forEach((b, j) => { const w = now.lag(.15 + j * .16), n = Math.max(3, tail.length), tip = Math.max(0, j / tail.length - .4); mo.bend(b, tip * clamp(w[IX.tailUp], 0, 1) * (swim ? .5 : 1.9) * 4 / n * k, w[IX.tailSide] * 2.0 / n * k); });
}
// A body without legs lies on the ground or floats above it; no pose may push it into the ground.
function above(mo, root, crew) {
  const { order, parent, H, L } = mo, R = [], P = [], turn = euler(root.rx, root.ry, root.rz), fins = new Set(mo.fins.flatMap(f => f.bones)); let need = 0; for (const i of order) { const p = parent[i]; if (p < 0) { R[i] = times(turn, L[i]); P[i] = [H[i][0] + root.x, H[i][1] + root.y, H[i][2] + root.z]; } else { R[i] = times(R[p], L[i]); P[i] = plus(turned(R[p], sub(H[i], H[p])), P[p]); } const t = mo.bones[i].tail, end = plus(turned(R[i], sub(t, H[i])), P[i]); if (!/^(ear|eye|jaw)/.test(mo.bones[i].name)) need = Math.max(need, Math.min(t[1] * .85, (fins.has(i) ? .06 : crew.plan === 'crawl' ? .20 : .15) * mo.U) - end[1], Math.min(H[i][1] * .85, (fins.has(i) ? .06 : crew.plan === 'crawl' ? .22 : .15) * mo.U) - P[i][1]); } root.y += need;
}
// On legs: head and belly stay above the floor, and whatever hangs (a trunk, a tail, the tip of a tentacle) curls up just enough to clear it.
function clear(mo, root, crew) {
  const { parent, H, L, U } = mo, floor = .02 * mo.U, R = [], P = [], turn = euler(root.rx, root.ry, root.rz), find = i => { if (R[i]) return; const p = parent[i]; if (p < 0) { R[i] = times(turn, L[i]); P[i] = [H[i][0] + root.x, H[i][1] + root.y, H[i][2] + root.z]; return; } find(p); R[i] = times(R[p], L[i]); P[i] = plus(turned(R[p], sub(H[i], H[p])), P[p]); }, tip = i => turned(R[i], sub(mo.bones[i].tail, H[i]))[1] + P[i][1];
  let need = 0; for (const i of [...mo.spine, ...mo.necks, ...mo.heads]) { find(i); need = Math.max(need, Math.min(mo.bones[i].tail[1] * .8, .05 * mo.U) - tip(i)); } root.y += need; for (const p of P) if (p) p[1] += need;
  const hang = (c, from, axis, gap = floor) => {
    const p = parent[c[0]], n = c.length - from, share = j => (j < from ? 0 : 1.7 - 1.4 * (j - from) / Math.max(1, n - 1)) / n; if (p >= 0) find(p); const low = a => { let r = p < 0 ? turn : R[p], o = p < 0 ? [H[c[0]][0] + root.x, H[c[0]][1] + root.y, H[c[0]][2] + root.z] : plus(turned(r, sub(H[c[0]], H[p])), P[p]), y = 9e9; c.forEach((b, j) => { r = times(times(r, L[b]), about(axis, a * share(j))); const end = c[j + 1] === undefined ? mo.bones[b].tail : H[c[j + 1]]; o = plus(turned(r, sub(end, H[b])), o); y = Math.min(y, o[1] - Math.min(end[1], gap)); }); return y; };
    if (low(0) >= 0) return; let a = 0, b = 4; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (low(m) >= 0) b = m; else a = m; } c.forEach((i, j) => mo.turn(i, about(axis, b * share(j))));
  };
  for (const c of crew.trunks) { const head = parent[c[0]], neck = parent[head]; hang([...(mo.necks.includes(neck) ? [neck] : []), head, ...c].filter(i => i >= 0), 0, [-1, 0, 0], .08 * U); }           // the head comes up with its trunk
  for (const c of crew.tails) hang(c, 0, [1, 0, 0]);
  if (crew.plan === 'ring') for (const g of mo.soft) { const o = H[g.bones[0]], e = H[g.bones[Math.min(g.bones.length - 1, 5)]], out = unit([e[0] - o[0] || .01 * g.side, 0, e[2] - o[2]]); hang(g.bones, Math.min(3, g.bones.length - 1), [-out[2], 0, out[0]]); }
}
// Tentacles stand on the ground while the body moves above them; raised ones curl up from the root and wave at the tip.
function tentacles(mo, root, v, now, k) {
  const H = mo.H, turn = euler(root.rx, root.ry, root.rz), away = back(turn), O = H[0];
  mo.soft.forEach((g, i) => {
    const c = g.bones, L = c.length, o = H[c[0]], e = H[c[Math.min(L - 1, 5)]], out = unit([e[0] - o[0] || .01 * g.side, 0, e[2] - o[2]]), over = [out[2], 0, -out[0]], face = Math.atan2(out[0], out[2]), ahead = Math.cos(face), left = out[0] > 0, order = ((face / TAU) + 1) % 1, place = plus(turned(turn, sub(o, O)), [O[0] + root.x, O[1] + root.y, O[2] + root.z]), dy = place[1] - o[1], span = len(...sub(H[c[3]] || e, o)) || .1, fall = Math.asin(clamp(dy / span, -.75, .75));
    mo.turn(c[0], some(away, k)); mo.turn(c[0], about(over, fall)); if (c[3] !== undefined) mo.turn(c[3], about(over, -fall)); const aside = Math.abs(ahead) < .75, conduct = aside ? v[IX[left ? 'pawL' : 'pawR']] * (ahead > 0 ? 1 : .75) : v[IX.lift] * (ahead > 0 ? .22 : .8), ring = now.ripple ? now.ripple(order) : 0;
    c.forEach((b, j) => { const w = now.lag(j * .09), q = j / L, high = clamp(conduct + ring * .7), beat = w[IX.y] * .5, up = high * (j < 4 ? .37 : j < 6 ? .04 : -.26) + (j > 1 ? beat * .16 : 0); mo.turn(b, about(over, -up * k)); mo.turn(b, about([0, 1, 0], (w[IX.tailSide] * .16 * smooth((q - .1) / .4) + high * w[IX.shake] * .10 * q) * k)); });
  });
}
// Feet: on the ground they stay where they were put; in the air they go to the next place, or wave.
function feet(mo, crew, root, v, now, dt, k, d) {
  const h = mo.hip, spin = now.turns[2], high = crew.plan === 'many' ? Math.max(h, mo.U) : h, turn = euler(root.rx, root.ry, root.rz), O = mo.H[0]; mo.spun = 0; if (!mo.legs.length) { if (spin) mo.yaw = spin; root.y += now.hop * h * k; return; }
  if (!d.playing) {
    // Out of the dance: feet in the air come down, and for a rest each one goes home in a small step. A walk takes them over at once.
    const { s, feet: was } = d.out; mo.legs.forEach((g, i) => { const [x, z, up, roll] = was[i], u = clamp((s - .05 * (i % 2)) / .34), e = smooth(u), away = len(x - g.home[0], z - g.home[2]); if (mo.mode !== 'rest') { g.up = Math.max(g.up, up * (1 - smooth(s / .32))); return; } g.x = mixed(x, g.home[0], e); g.z = mixed(z, g.home[2], e); g.up = Math.max(up * (1 - e), away > .008 * mo.U ? Math.sin(Math.PI * u) * Math.min(.12 * h, away) : 0); g.roll = roll * (1 - e); g.tuck = 0; g.down = true; g.step = null; });
    if (d.out.hop && s < .26) mo.lift(root, d.out.hop * (1 - (s / .26) ** 2)); if (spin) { mo.yaw = mo.spun = spin; mo.lift(root, Math.sin(Math.PI * clamp(s / OUT)) * .14 * h); } return;
  }
  const paw = [v[IX.pawR], v[IX.pawL]], rear = clamp(v[IX.rear] * 3.2), kick = clamp(v[IX.buck] * 3.2); mo.legs.forEach((g, i) => {
    const c = crew.legs[i], f = now.feet[i], o = g.off || (g.off = Object.assign([0, 0], { a: 1 })); let hold = 1, lift = 0; if (o.a < 1) { o.a += dt / .24; const s = clamp(o.a); hold = 1 - smooth(s); lift = Math.sin(Math.PI * s) * .13 * h; } else hold = 0;
    let x = g.home[0] + f.x * h + o[0] * hold, y = f.up * high * k + lift, z = g.home[2] + f.z * h + o[1] * hold, roll = f.roll * k;
    // A paw that has left the ground belongs to the body: it hangs from the shoulder and gestures.
    const raise = c.front && crew.plan !== 'two' ? clamp(paw[c.side > 0 ? 1 : 0]) : crew.plan === 'many' && c.row === crew.rows - 2 ? clamp(v[IX.lift]) : 0, wave = crew.plan === 'many' ? .24 * Math.sin(TAU * (d.beat / 2 - (c.side > 0 ? 0 : .5) + c.row * .22)) : 0, loose = c.front ? Math.max(rear, smooth(raise * 1.6)) : c.row === 0 && crew.rows > 1 ? kick : smooth(raise * 1.6);
    if (loose > 0 && crew.rows > 1) { const hip = plus(turned(turn, sub(mo.H[g.bones[0]], O)), [O[0] + root.x, O[1] + root.y, O[2] + root.z]), R = g.reach, lifted = clamp(raise * (.76 + wave)), tall = smooth(rear), at = g.stiff ? [c.side * R * mixed(.62, .42, lifted), R * mixed(.05, .86, lifted), R * (c.front ? .52 : .12)] : c.front ? [c.side * R * (.10 + mixed(.34, .22, tall) * raise), R * mixed(-.62, mixed(.02, .52, tall), raise), R * mixed(.42, mixed(.74, .66, tall), raise)] : [c.side * R * .12, -R * .25, -R * .86], to = plus(hip, turned(g.stiff ? [0, 0, 0, 1] : some(turn, .8), at)), w = loose * k, e = w * (2 - w), q = smooth((w - .06) / .94); x = mixed(x, to[0], q); z = mixed(z, to[2], q); y = mixed(y, Math.max(y, to[1] - g.home[1], .10 * h), e); roll = mixed(roll, c.front ? .9 - .5 * raise : 1.1, q); }
    g.x = x; g.z = z; g.up = Math.max(0, y); g.roll = roll; g.tuck = 0; g.step = null; g.down = true;
  });
  d.hop = now.hop * h * k; if (d.hop) mo.lift(root, d.hop); if (spin) { mo.yaw = mo.spun = spin; if (now.pivot !== undefined) { const g = mo.legs[now.pivot]; mo.centre = [g.x, g.z]; } else mo.centre = middle(mo); }
}
const middle = mo => [0, mo.legs.reduce((a, g) => a + g.home[2], 0) / mo.legs.length];
