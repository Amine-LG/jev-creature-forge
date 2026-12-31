// Who walks how. What a gait needs is worked out once: which foot lands when, from the legs it has; how long a step takes and how far it goes, from its real
// size and weight (small ones hurry, big ones take their time); how it is done, from its manner. A step is then a function of the phase alone, so it looks the
// same at every picture rate and closes as a loop. A foot on the ground is fixed in the world and rolls over its own sole, measured on the finished skin.
import { bound, leap, leaps } from './flight.js';
import { swim, swimOf } from './swim.js';
import { going, moodOf, pushed, quiver } from './temper.js';
import { about, clamp, cross, dot, euler, len, mixed, plus, smooth, sub, swing, TAU, times, turned, unit } from './motion.js';
const wrap = v => v - Math.floor(v), bump = s => Math.sin(Math.PI * clamp(s)) ** 2;

// --- feet: how a sole rolls ---------------------------------------------------------------------------------------------------
// For every angle of the foot (toe down is positive): how far the ball of the foot rises and moves on, when the sole neither slides nor sinks.
const STEP = .1, LO = -7, HI = 17;
function rolling(front, back) {
  const out = new Float64Array((HI - LO + 1) * 2), y = (p, a) => p[0] * Math.cos(a) - p[1] * Math.sin(a), z = (p, a) => p[0] * Math.sin(a) + p[1] * Math.cos(a), lowest = (pts, a) => pts.reduce((m, p) => y(p, a) < y(m, a) ? p : m);
  for (const dir of [1, -1]) { const pts = dir > 0 ? front : back, base = y(lowest(pts, 0), 0); let on = 0; for (let k = 0; k <= (dir > 0 ? HI : -LO); k++) { const a = dir * k * STEP, o = (dir * k - LO) * 2; out[o] = base - y(lowest(pts, a), a); out[o + 1] = on; const c = lowest(pts, a + dir * STEP / 2); on += z(c, a) - z(c, a + dir * STEP); } }
  return out;
}
export const rolled = (t, a) => { const f = clamp(a / STEP, LO, HI - 1e-6) - LO, k = Math.min(Math.floor(f), HI - LO - 1), r = f - k; return [t[k * 2] + (t[k * 2 + 2] - t[k * 2]) * r, t[k * 2 + 1] + (t[k * 2 + 3] - t[k * 2 + 1]) * r]; };
export function soles(mo, model) {
  const S0 = model.skin; for (const g of mo.legs) if (g.stiff) { const b = g.bones.at(-1), T = g.stiff.toe, near = []; g.stiff.tip = [0, 0, 0]; if (S0?.joints && S0.weights && !model.tips?.has(b)) { for (let i = 0, n = S0.pos.length / 3; i < n; i++) if (S0.joints[i * 4] === b && S0.weights[i * 4] > .6) near.push([S0.pos[i * 3], S0.pos[i * 3 + 1], S0.pos[i * 3 + 2]]); near.sort((a, b) => a[1] - b[1]); const few = near.slice(0, 5); if (few.length > 2) (model.tips ||= new Map()).set(b, few.reduce((a, p) => plus(a, p, 1 / few.length), [0, 0, 0]).map((v, k) => v - T[k])); } g.stiff.tip = model.tips?.get(b) || g.stiff.tip; }      // the very end of a hard leg, a little below its last bone
  { const hard = mo.legs.filter(g => g.stiff && g.stiff.tip[1] < 0), low = Math.min(...hard.map(g => g.home[1] + g.stiff.tip[1])); for (const g of hard) { const down = g.home[1] + g.stiff.tip[1] - low; if (down < .05 * mo.U) g.home[1] -= down; } }      // legs of different length all reach the ground
  for (const g of mo.legs) { g.free = g.heel = 1; g.gap = 0; } const legs = mo.legs.filter(g => g.bones.length === 4 && !g.stiff), kept = model.soles; if (!legs.length) return; if (kept?.length === legs.length) { legs.forEach((g, i) => Object.assign(g, kept[i])); return; }
  const at = new Map(legs.flatMap(g => [[g.bones[3], [g, 0]], [g.bones[2], [g, 1]]])), pts = new Map(legs.map(g => [g, [[], []]])), S = model.skin;
  if (S?.joints && S.weights) { const { pos: P, joints: J, weights: W } = S; for (let i = 0; i < P.length / 3; i++) { let b = i * 4; for (let k = b + 1; k < i * 4 + 4; k++) if (W[k] > W[b]) b = k; const hit = at.get(J[b]); if (hit) { const h = mo.H[hit[0].bones[3]]; pts.get(hit[0])[hit[1]].push([P[i * 3 + 1] - h[1], P[i * 3 + 2] - h[2]]); } } }
  model.soles = legs.map(g => {
    let [paw, shin] = pts.get(g); const h = mo.H[g.bones[3]], tail = mo.bones[g.bones[3]].tail; if (paw.length < 4) { paw = [[-h[1], 0], [-h[1], Math.max(.02 * mo.U, tail[2] - h[2])]]; shin = []; } const low = Math.min(...paw.map(p => p[0]), ...shin.map(p => p[0])), under = shin.filter(p => p[0] < low + .03 * mo.U), toe = Math.max(...paw.filter(p => p[0] < low + .03 * mo.U).map(p => p[1]));
    const heel = under.reduce((m, p) => Math.min(m, p[1]), 0), flat = heel < -.035 * mo.U && -heel > .45 * toe && under.length > 6; const roller = rolling(paw, flat ? [...paw, ...under] : paw), up = sub(mo.H[g.bones[2]], h), room = Math.max(.01, mo.H[g.bones[0]][1] - mo.H[g.bones[2]][1]), rise = Math.max(...[.3, .55, .8].map(a => up[1] * Math.cos(a) - up[2] * Math.sin(a) - up[1])) + rolled(roller, .36)[0]; return { flat, roller, gap: flat ? Math.max(0, Math.min(...paw.map(p => p[0])) - low) : 0, heel: smooth((h[1] - low + room) / mo.U * 3.2 - .55), free: clamp(.40 * room / Math.max(.001, rise)) };      // flat: it walks on its heel too, as we do
  }); legs.forEach((g, i) => Object.assign(g, model.soles[i]));
}

// A tail or a trunk that is longer than the legs are tall is carried: the tail is lifted, the trunk curls forward at its end, so that neither goes into the ground.
export function carried(mo, model) {
  if (model.carried) return model.carried; const S = model.skin, out = []; if (mo.kind !== 'legs' || !S?.joints) return out; const ground = mo.ground + (mo.feathers ? .055 : model.phenotype?.cover === 'fur' ? .030 : .012) * mo.U;
  for (const c of mo.chains) if ((c.kind === 'tail' || c.kind === 'trunk') && !c.bones.some(b => mo.limb.has(b))) {
    const n = c.bones.length, id = new Map(c.bones.map((b, j) => [b, j])), pts = []; for (let i = 0; i < S.pos.length / 3; i += 2) { let b = i * 4; for (let k = b + 1; k < i * 4 + 4; k++) if (S.weights[k] > S.weights[b]) b = k; const j = id.get(S.joints[b]); if (j !== undefined) pts.push([j, S.pos[i * 3 + 1], S.pos[i * 3 + 2]]); } if (!pts.length) continue;
    const trunk = c.kind === 'trunk', share = c.bones.map((_, j) => trunk ? (j + 1) / n * (j < n / 2 ? .25 : 1) : j ? .5 : 1), all = share.reduce((a, v) => a + v, 0), H = c.bones.map(b => mo.H[b]);
    const lowest = A => { let y = 0, z = 0, a = 0, least = 9e9; const at = H.map((h, j) => { if (j) { const dy = h[1] - H[j - 1][1], dz = h[2] - H[j - 1][2]; y += dy * Math.cos(a) - dz * Math.sin(a); z += dy * Math.sin(a) + dz * Math.cos(a); } else { y = h[1]; z = h[2]; } a += A * share[j] / all; return [y, z, a]; }); for (const [j, py, pz] of pts) least = Math.min(least, at[j][0] + (py - H[j][1]) * Math.cos(at[j][2]) - (pz - H[j][2]) * Math.sin(at[j][2])); return least; };
    let best = 0; for (let k = 1; k <= 24 && lowest(best) < ground; k++) best = k * .09 * (trunk ? -1 : 1); if (best) c.bones.forEach((b, j) => out.push([b, best * share[j] / all]));
  } return model.carried = out;
}

// --- the gait -------------------------------------------------------------------------------------------------------------------
// A smooth wave through any function of the phase: its first turns only, so nothing jerks.
function waveOf(f, turns = 2) { const N = 48, c = []; for (let h = 1; h <= turns; h++) { let a = 0, b = 0; for (let i = 0; i < N; i++) { const v = f(i / N), w = i / N * TAU * h; a += v * Math.cos(w) * 2 / N; b += v * Math.sin(w) * 2 / N; } c.push([a, b]); } return p => { let v = 0; for (let h = 0; h < c.length; h++) v += c[h][0] * Math.cos(p * TAU * (h + 1)) + c[h][1] * Math.sin(p * TAU * (h + 1)); return v; }; }
// How far off the ground its hips really are, in metres: from the height it was given and from its weight.
function sizeOf(mo, model) { const mass = 10 ** (5.2 * mo.m.weight - 1.5), tall = (model.box?.max?.[1] ?? 1) - Math.min(0, model.box?.min?.[1] ?? 0) || 1, heavy = .62 * (mass / 25) ** .3, says = model.phenotype?.height_m; return { mass, hip: says > 0 ? Math.sqrt(says * mo.hip / tall * heavy) : heavy }; }
// Lands: when in the cycle each foot comes down. Rows count from the back, as every animal from cat to beetle sets its feet down.
const ORDER = {
  walk2: g => g.left ? 0 : .5,
  hop: g => g.left ? 0 : .03,
  bunny: g => (g.row ? 0 : .30) + (g.left ? 0 : g.row ? .07 : .02),     // both small paws, then both great feet, then a leap
  haul: g => g.left ? 0 : .04,          // a seal ashore: both flippers reach forward together and the belly is pulled after them
  walk4: g => (g.left ? 0 : .5) + g.row * .25,                          // left hind, left front, right hind, right front
  trot: g => ((g.left ? 0 : 1) + g.row) % 2 * .5,                       // two and two, crosswise
  tripod: g => ((g.left ? 0 : 1) + g.row) % 2 * .5 + g.row * .02,       // three and three
  tetrapod: g => ((g.left ? 0 : 1) + g.row) % 2 * .5 + g.row * .05,     // four and four, each four rippling from back to front
  wave: g => (g.left ? 0 : .5) + g.row * .14 };                         // long rows: a wave runs forward along each side
export function paceOf(mo, model) {
  const m = mo.m, legs = mo.legs, rows = mo.rows, size = sizeOf(mo, model), order = [...new Set(legs.map(g => g.pair))].sort((a, b) => legs.find(g => g.pair === a).at - legs.find(g => g.pair === b).at), hard = legs.some(g => g.stiff), big = smooth((m.weight - .72) / .2), spry = m.energy + .35 * m.play - m.weight - .5 * Math.max(0, m.nerves - .5);
  const bounds = l => l.hop || l.bounds, hops = rows === 1 && !!model.phenotype?.plan?.limbs?.some(bounds), name = hops ? 'hop' : rows === 1 && model.phenotype?.plan?.limbs?.some(l => l.haul) ? 'haul' : rows === 1 ? 'walk2' : rows === 2 && !hard && model.phenotype?.plan?.limbs?.some(bounds) ? 'bunny' : rows === 2 ? (spry > .3 && !hard ? 'trot' : 'walk4') : rows === 3 ? 'tripod' : rows === 4 ? 'tetrapod' : 'wave';
  const duty = { hop: .44, bunny: .36, haul: .58, walk2: .61 + .06 * m.weight, trot: .50 + .06 * m.weight, walk4: mixed(.69, .765, Math.max(big, m.nerves * .5)), tripod: .58 + .05 * m.weight, tetrapod: .63, wave: .70 }[name], quick = clamp(1 - .20 * (m.energy - .5) - .30 * (m.nerves - .25) + .20 * (m.weight - .45) + .12 * (m.pride - .45), .55, 1.4);
  const cycle = clamp(.98 * (size.hip / .75) ** .36 * quick * { hop: .72, bunny: .80, haul: 1.15, walk2: 1.02, trot: .72, walk4: mixed(1, 1.1, big), tripod: .82, tetrapod: .86, wave: 1.1 }[name], rows > 2 ? .34 : .42, 2.3), keen = clamp(1 + .25 * (m.energy - .5) + .12 * (m.pride - .45) - .55 * Math.max(0, m.nerves - .25), .45, 1.2);
  let stride = mo.hip * keen * (rows === 2 && !hard ? 1 + .5 * smooth((Math.abs(legs[0].home[0]) / legs[0].tall - .6) / .8) : 1) * { hop: 1.05, bunny: .95, haul: .62, walk2: .84, trot: .70, walk4: mixed(.74, .66, big), tripod: .60, tetrapod: .62, wave: .6 }[name]; const high = mo.hip * clamp({ hop: .16, bunny: .16, haul: .09, walk2: .07, trot: .15, walk4: .11, tripod: .15, tetrapod: .26, wave: .14 }[name] * (1 + 1.1 * (m.pride - .45) + .5 * m.play - .4 * big), .04, .4), clear = Math.max(high, (rows > 2 ? .02 : .036) * mo.U);
  const pace = { name, duty, cycle, aside: hard && rows > 2 && broader(mo, model) ? Math.PI / 2 : 0, high: clear, size, hard, big, stride, order, spring: name === 'trot' || name === 'hop' || name === 'bunny' }; legs.forEach(g => { g.row = order.indexOf(g.pair); g.left = g.side > 0; g.wait = wrap(1 - ORDER[name](g)); g.track = rows === 1 ? mixed(.72, .95, smooth((Math.abs(g.home[0]) / g.tall - .15) / .4)) : g.stiff ? 1 : .9; });
  // The body goes down a little, so that every foot can reach; when that is not enough, the steps get shorter.
  const need = () => { let most = 0; for (const g of legs) if (!g.stiff) for (const p of [0, .5, .8, 1]) { const f = footing(mo, pace, g, p * duty * .9999), t = rolled2(g, f.rho), A = mo.H[g.bones[0]], M = g.bones.length === 4 ? turned(euler(f.mu, 0, 0), sub(mo.H[g.bones[2]], mo.H[g.bones[3]])) : [0, 0, 0], e = [g.home[0] * g.track + M[0] - A[0], g.home[1] + t[0] + M[1] - A[1], g.home[2] + f.z + t[1] + M[2] - A[2]], r = g.reach * .985, room = Math.sqrt(Math.max(.01, r * r - e[0] * e[0] - e[2] * e[2])); most = Math.max(most, -e[1] - room); } return most; };
  for (let go = 0; go < 8; go++) { pace.crouch = need(); if (pace.crouch < .085 * mo.hip) break; pace.stride *= .9; } pace.crouch = clamp(pace.crouch, 0, .16 * mo.hip); if (hard) pace.crouch = .02 * mo.hip;
  // What the feet ask of the body.
  const hind = legs.filter(g => g.row === 0), fore = legs.filter(g => g.row === rows - 1), at = (g, f) => wrap(f + g.wait), load = (g, f) => { const p = at(g, f); return p < duty ? smooth(p / .15) * smooth((duty - p) / .15) : 0; }, reach = (g, f) => { const p = at(g, f); if (p < duty) return .5 - p / duty; const s = (p - duty) / (1 - duty); return -.5 + s - Math.sin(s * TAU) / TAU; }, both = (list, fn) => waveOf(f => list.reduce((a, g) => a + g.side * fn(g, f), 0) / Math.max(1, list.length / 2)), wide = Math.abs(hind[0]?.home[0] || 0) * (hind[0]?.track || 1);
  pace.side = waveOf(f => { let a = 0, b = 1e-6; for (const g of legs) { const l = load(g, f); a += l * g.home[0]; b += l; } return a / b; }); pace.hipLoad = both(hind, load); pace.foreLoad = both(fore, load); pace.hipReach = both(hind, reach); pace.foreReach = both(fore, reach); pace.leg = waveOf(f => reach({ wait: 0 }, f), 2);
  const heave = list => { const td = wrap(1 - (list[0]?.wait || 0)), low = pace.spring ? td + duty / 2 : td + (duty - .5) / 2; return f => -Math.cos((f - low) * 2 * TAU); }; pace.hipHeave = heave(hind); pace.foreHeave = heave(fore); pace.squat = clamp((wide / Math.max(.05, mo.hip) - .22) / .5); pace.sway = Math.min(.36, .17 * mo.hip / Math.max(.01, wide)); if (leaps(mo)) { pace.leap = clamp(pace.cycle * 2.5, .95, 1.9); pace.name = 'leap'; } return pace;
}
const rolled2 = (g, a) => g.roller ? rolled(g.roller, a) : [0, 0];
// Where a foot is in its step: z from its own place, height, and the angles of the foot (rho) and of the bone above it (mu). Toe down is positive.
function footing(mo, pace, g, p) {
  const { duty, stride: S } = pace, m = mo.m, lean = g.flat ? 0 : .42 * S / g.tall, off = g.flat ? mixed(.45, .80, g.heel) : .50, out = { z: 0, up: 0, mu: 0, rho: 0, s: -1 };
  if (p < duty) { const u = p / duty, strike = g.flat ? -.26 * g.heel * (1 - smooth(u / .17)) : 0; out.z = S * (.5 - u); out.mu = strike + lean * (u - .5) + off * smooth((u - (g.flat ? .56 : .70)) / (g.flat ? .44 : .30)); out.rho = strike + .36 * smooth((u - .84) / .16); return footed(g, out); }
  const s = out.s = (p - duty) / (1 - duty), end = g.flat ? -.26 * g.heel : -lean / 2, start = off + lean / 2; out.up = pace.high * (g.front ? 1.1 : 1) * Math.sin(Math.PI * s ** (.80 + .25 * pace.big));
  out.mu = mixed(start, end, smooth((s - .12) / .80)) + bump(s ** .8) * (g.flat ? .15 : g.front ? .62 + .45 * m.pride : .30) * (1 - .45 * pace.big); out.rho = mixed(.36, g.flat ? end : 0, smooth(s / .7)) + bump(s ** .85) * (g.flat ? -.05 : g.front ? .75 : .45) * (1 - .4 * pace.big); return footed(g, out);
}
// A shell broader than it is long, and no tail: it walks sideways, one side of legs reaching while the other pushes.
function broader(mo, model) {
  if (model.broad !== undefined) return model.broad; const S = model.skin; if (!S?.joints || mo.chains.some(c => c.kind === 'tail')) return false; const on = new Set(mo.bones.map((b, i) => /^(pelvis|spine\d|chest|neck\d|head)/.test(b.name) ? i : -1)); let x = 0, lo = 9e9, hi = -9e9; for (let i = 0; i < S.pos.length / 3; i += 2) if (on.has(S.joints[i * 4]) && S.weights[i * 4] > .5) { x = Math.max(x, Math.abs(S.pos[i * 3])); lo = Math.min(lo, S.pos[i * 3 + 2]); hi = Math.max(hi, S.pos[i * 3 + 2]); } return model.broad = 2 * x > 1.12 * (hi - lo);
}
// Turned to go sideways: the body turns over its feet, and each foot steps to where its place has gone.
function turnTo(mo, root, dt, aim) {
  if (mo.faced === undefined) mo.heading = (mo.w.walk || 0) > .5 ? aim : 0; mo.faced = true; const d = aim - mo.heading; mo.heading = mo.steady || Math.abs(d) < 1e-4 ? aim : mo.heading + clamp(d * (1 - Math.exp(-dt * 5)), -2.4 * dt, 2.4 * dt); const h = mo.heading, c = Math.cos(h), s = Math.sin(h), [X, Z] = mo.centre, spun = (x, z) => [X + (x - X) * c + (z - Z) * s, Z - (x - X) * s + (z - Z) * c]; for (const g of mo.legs) [g.hx, g.hz] = h ? spun(g.home[0], g.home[2]) : [g.home[0], g.home[2]]; if (h) { const o = mo.H[0], q = spun(o[0], o[2]); root.x += q[0] - o[0]; root.z += q[1] - o[2]; root.ry += h; }
}
// A run on two legs: both feet are off the ground twice in every round, the steps are longer and quicker, the body leans into it. `mo.run` says how much of a run it should
// be, and the walk passes over into it bit by bit, so nobody changes step in the middle of one.
const RUN = { duty: .36, cycle: .60, stride: .92, high: 3.1, crouch: .085 };
export function faster(mo, dt) {
  if (mo.rows !== 1 || !mo.pace || mo.pace.name !== 'walk2' && !mo.walks || mo.legs.some(g => g.stiff)) { mo.running = mo.rows > 1 ? 0 : mo.run; return; } const base = mo.walks ||= mo.pace, d = mo.run - mo.running; mo.running = dt <= 0 || mo.steady || Math.abs(d) < .004 || mo.w.walk < .02 ? mo.run : mo.running + d * (1 - Math.exp(-dt * 4.5)); const r = smooth(mo.running); if (r <= 0) { mo.pace = base; return; }
  const duty = mixed(base.duty, RUN.duty, r), at = (g, f) => wrap(f + g.wait), legs = mo.legs, half = duty / 2, load = (g, f) => { const p = at(g, f); return p < duty ? smooth(p / .12) * smooth((duty - p) / .12) : 0; }, side = f => legs.reduce((a, g) => a + load(g, f) * Math.sign(g.home[0]), 0); void half;
  mo.pace = { ...base, duty, cycle: base.cycle * mixed(1, RUN.cycle, r), stride: base.stride * mixed(1, RUN.stride, r), high: base.high * mixed(1, RUN.high, r), crouch: mixed(base.crouch, RUN.crouch * mo.hip + base.crouch, r), hipHeave: f => mixed(base.hipHeave(f), -Math.cos((f + (legs[0]?.wait || 0) - duty / 2) * 2 * TAU), r), hipLoad: f => mixed(base.hipLoad(f), side(f) * .8, r) };
}
// The best moment to set off: as many feet as can be on the ground, and a hind foot about to lift.
function footed(g, f) { f.mu *= g.free; f.rho *= g.free; return f; }
export function first(mo) { if (mo.pace.leap) return .80; const { duty } = mo.pace, legs = mo.legs; let best = 0, least = 9e9; for (let i = 0; i < 60; i++) { let v = 0; for (const g of legs) { const p = wrap(i / 60 + g.wait); v += p >= duty ? 3 : g.row === 0 ? Math.min(.6, Math.abs(duty - p - .09)) * 4 : 0; } if (v < least) { least = v; best = i / 60; } } return best; }

// --- one picture of a walk ---------------------------------------------------------------------------------------------------------
export function step(mo, root, dt, walk, live) {
  const m = mo.m, pace = mo.pace, { duty, stride: S } = pace; let go = 1; { const f = wrap(mo.phase); if (pace.leap && (mo.mode === 'walk' || f > .10 && f < .68)) { bound(mo, root, dt, walk, live); return mo.phase * TAU; } if (pace.leap) walk = 0; } if (live && walk > .9 && m.nerves > .55) { mo.wary = (mo.wary ?? 2) - dt; if (mo.wary < -1.1) mo.wary = 1.6 + mo.random() * 2.6; go = mo.wary > 0 ? 1 : 0; } mo.speed = (mo.speed ?? 1) + (go - (mo.speed ?? 1)) * (1 - Math.exp(-dt * 9));      // a nervous one stops to listen
  const T = mo.cycle = pace.cycle; mo.duty = duty; mo.stride = S; const flying = mo.springy && live && mo.mode === 'walk' && leap(mo, root, dt, walk), rate = mo.speed / T * Math.max(.35, walk), dp = walk > 0 && !flying ? dt * rate : 0, move = dp * S / duty * walk; mo.phase += dp; mo.travel += move; const f = wrap(mo.phase);
  turnTo(mo, root, dt, mo.mode === 'walk' && (mo.w.dance || 0) < .08 ? pace.aside : 0);      // first the dance ends, then it turns
  for (const g of mo.legs) {
    // Out of a dance, dance.js carries each foot over to its step, every picture anew. So the step itself is kept apart (own), and starts as if there had been no dance.
    const p = wrap(mo.phase + g.wait), out = mo.mode === 'walk' && mo.dancer?.out; if (out && g.own) [g.x, g.z] = g.own; else if (out) { g.down = false; g.from = [g.hx * g.track, g.hz - S / 2]; } g.own = null; g.tuck = 0; g.roll = 0; if (g.down) g.z -= move; else if (g.from) g.from[1] -= move; if (mo.mode === 'dance') { g.up = 0; g.mu = g.rho = 0; g.step = null; g.told = false; continue; }                  // dance.js puts the feet
    if (mo.mode === 'walk') {
      const w = footing(mo, pace, g, p); g.step = null; g.mu = w.mu * walk; g.rho = w.rho * walk; g.up = w.up * walk;
      if (w.s < 0) { if (!g.down) { g.down = true; g.x = g.hx * mixed(1, g.track, walk); g.z = g.hz + w.z * walk; } g.told = false; }
      else { if (g.down) { g.down = false; g.from = [g.x, g.z]; } const { s } = w, e = s - Math.sin(s * TAU) / TAU, land = g.hz + (S / 2 + S / duty * (1 - duty) * (1 - s)) * walk; g.z = mixed(g.from[1], land, e); g.x = mixed(g.from[0], g.hx * mixed(1, g.track, walk), smooth(s));
        const left = (1 - p) / Math.max(.05, rate); if (mo.hear && !g.told && walk > .3 && left < .06 + dt) { g.told = true; mo.hear('step', { limb: mo.legs.indexOf(g), side: g.side, weight: +clamp(.10 + .72 * m.weight + .12 * pace.high / mo.hip + (pace.name === 'hop' ? .15 : 0)).toFixed(2), in: Math.round(left * 1000) }); } }
      if (out) g.own = [g.x, g.z];
    } else {                                                                                                      // standing again: any foot left behind takes one step home
      const ease = Math.exp(-dt * 9); if (!g.down) { g.down = true; g.step ||= { a: 0, from: [g.x, g.z], up: g.up, mu: g.mu || 0, rho: g.rho || 0 }; } if (!g.step && len(g.x - g.hx, g.z - g.hz) > .012 * mo.U && !mo.legs.some(o => o.step && (o.pair === g.pair || mo.rows < 3))) g.step = { a: 0, from: [g.x, g.z], up: 0, mu: g.mu || 0, rho: g.rho || 0 };
      if (g.step) { const q = g.step, s = q.a = Math.min(1, q.a + dt / (.20 + .14 * m.weight)), e = smooth(s), k = 1 - e; q.from[1] -= move; g.x = mixed(q.from[0], g.hx, e); g.z = mixed(q.from[1], g.hz, e); g.up = q.up * k * (1 - s) + Math.sin(Math.PI * s) * mo.hip * .07; g.mu = q.mu * k + bump(s) * .3; g.rho = q.rho * k + bump(s) * .2; if (s >= 1) g.step = null; } else { const toe = g.row === 0 ? .42 * Math.max(0, -g.side * (mo.idle || 0)) : 0; g.up = 0; g.mu = toe + ((g.mu || 0) - toe) * ease; g.rho = (g.rho || 0) * ease; }
    }
  }
  if (flying) { for (const g of mo.legs) { g.tuck = -mo.leap.trail(g); g.up -= mo.leap.droop(g); } mo.lift(root, mo.leap.air); } if (walk > 0) weigh(mo, root, f, walk); return mo.phase * TAU;
}
// The body over its feet: it leans onto the ones that stay before one lifts, the hip on the free side sinks, hips and shoulders turn against each other.
function weigh(mo, root, f, q) {
  const m = mo.m, pace = mo.pace, h = mo.hip, two = mo.rows === 1, many = mo.rows > 2, soon = f + .05, loose = many ? pace.hard ? .22 : .35 : 1, heavy = .7 + .8 * m.weight, L = Math.max(.2 * mo.U, len(...sub(mo.H[mo.name.chest ?? 0], mo.H[0]))), slow = pace.spring ? .25 : 1;
  const run = smooth(mo.running || 0), bounce = run * h * .085 + (1 - run) * h * (pace.spring ? .040 * (1 + .5 * m.play + .4 * m.pride - .4 * m.grace) : (two ? .020 : .014) * heavy) * loose; root.x += pace.side(soon) * pace.sway * heavy * slow * q; root.y -= pace.crouch * q;
  const roll = pace.hipLoad(soon) * (two ? mixed(.055, -.12, pace.squat) : .035 * heavy * slow) * loose, yaw = -pace.hipReach(f) * (two ? .13 : .055) * loose, foreRoll = two ? -roll * mixed(.5, -.7, pace.squat) : pace.foreLoad(soon) * .035 * heavy * slow * loose, foreYaw = two ? -yaw * .9 : -pace.foreReach(f) * .05 * loose;
  let hind = pace.hipHeave(f) * bounce, fore = two ? hind : pace.foreHeave(f) * bounce; if (pace.name === 'hop') { const p = f, d = pace.duty, a = .26 * h; hind = fore = p < d ? -a * d / (1 - d) * Math.sin(Math.PI * p / d) : a * Math.sin(Math.PI * (p - d) / (1 - d)); root.rx += .10 * Math.cos(TAU * (f - .1)) * q; for (const g of mo.legs) g.up += Math.max(0, hind) * q; } else if (pace.name === 'bunny') { const air = f > .66 ? Math.sin(Math.PI * (f - .66) / .34) : 0, a = .30 * h; hind = a * air - .05 * h * Math.sin(TAU * (f - .22)); fore = a * air - .05 * h * Math.sin(TAU * (f + .08)); root.rx -= .17 * Math.cos(TAU * (f - .70)) * q; for (const g of mo.legs) g.up += a * air * q; } else if (pace.name === 'haul') { const push = Math.sin(TAU * (f - .08)); hind = fore = .05 * h * Math.max(0, push); root.rx += (.035 - .085 * push) * q; }          // the chest comes up on the flippers, then drops and slides
  // Heavy ones land hard: the body gives on every footfall and shakes once.
  const thud = .034 * h * smooth((m.weight - .4) / .55); if (thud > 0) for (const g of mo.legs) { const t = wrap(mo.phase + g.wait) * pace.cycle, v = -thud * Math.exp(-t / .085) * Math.sin(Math.min(t * 21, TAU)) * loose; if (g.row === 0) hind += v; else if (g.row === mo.rows - 1) fore += v; if (two) fore = hind; }
  if (run) mo.heads.forEach(b => mo.bend(b, -.15 * run * q)); root.y += hind * q; root.rx -= (two ? -.035 - .05 * m.energy - .15 * run : (fore - hind) / L) * q; root.ry += yaw * q; root.rz += roll * q; const n = mo.spine.length || 1; mo.spine.forEach(i => mo.bend(i, 0, (foreYaw - yaw) / n * q, (foreRoll - roll) / n * q));
  if (mo.upper) mo.upper.ids.slice(0, 4).forEach(i => mo.bend(i, 0, pace.foreReach(f) * .03 * q, -foreRoll * .2 * q));
  // A shoulder blade goes along with its leg.
  if (!many && !two) for (const g of mo.legs) if (g.front && g.parent !== undefined && /^scapula/.test(mo.bones[g.parent]?.name)) mo.bend(g.parent, -.30 * pace.leg(wrap(mo.phase + g.wait)) * pace.stride / h * q);
}

// Arms hang from the shoulder, elbows soft. On a walk each goes back as the leg on its side comes forward; standing, they only drift with the breath and the weight.
export function arms(mo, walk, dance, still) {
  if (!mo.arms.length) return; const m = mo.m, pace = mo.pace, two = mo.rows === 1 && pace, hop = pace?.name === 'hop', rides = !!mo.gear?.ride, q = walk * (1 - dance), f = wrap(mo.phase), g0 = mo.legs[0], idle = mo.poise ? mo.poise.at : 0;
  mo.arms.forEach(a => {
    const s = pace ? pace.leg(wrap(f + (a.side > 0 ? 0 : .5) + g0.wait + (g0.side > 0 ? 0 : .5) - .03 + (a.pair || 0) * .14)) * 2 : 0, k = (.34 + .42 * m.energy + .20 * m.pride - .20 * m.nerves + .10 * (mo.running || 0)) * (two ? hop ? .15 : rides ? .30 : 1 : .3) * q; if (a.hard && grasps(mo, a)) { const beg = .5 + .5 * Math.sin((mo.steady ? 1 : 0) * mo.clock(1) + (mo.steady ? 0 : mo.t * .7 + Math.sin(mo.t * .23) * 2)), hold = (1 - dance); mo.stiffArm(a.bones, (.10 * beg * still + .05 * Math.sin(f * TAU * 2 + a.side) * q) * hold, a.side * .05 * Math.sin(mo.steady ? 0 : mo.t * .9 + a.side) * still * hold, -(.30 + .10 * beg) * hold); return; } if (a.hard) { mo.stiffArm(a.bones, .4 * s * k, .3 * s * k * a.side, .3 * Math.abs(s) * k); if (still || q) mo.stiffArm([a.bones[1], a.bones[2]], (.14 + .06 * Math.sin((mo.steady ? 0 : mo.t * .8) + a.side) + .08 * m.menace) * Math.max(still, q), 0, 0); return; }      // pincers are carried up
    const w = hop || !HUMAN.test(mo.bones[a.bones[0]].name) && !pace ? .3 * q : mixed(.62 * (1 - dance), .9, q), t = -s * k - (rides ? .30 + .45 * (mo.running || 0) : .04) * q + (.03 * Math.sin(mo.t * 1.1 + a.side) * (mo.steady ? 0 : 1) - .02 * idle * a.side) * still, load = laden(mo, a), long = load ? 0 : reachesDown(mo, a), bent = Math.max(load, long, .24 + .22 * m.energy * q + .25 * m.nerves + Math.max(0, t) * .7, (mo.running || 0) * q * (rides ? .5 : 1.72 + .25 * t)), out = (rides ? .13 : 0) + .13 + .10 * m.weight + .10 * m.menace; if (w < .001) return;
    const [b0, b1, b2] = a.bones, H = mo.H, one = some(swing(unit(sub(H[b1], H[b0])), unit([a.side * out, -Math.cos(t), Math.sin(t)])), w), both = some(swing(turned(one, unit(sub(H[b2] ?? mo.bones[b1].tail, H[b1]))), unit([a.side * out * .3, -Math.cos(t + bent), Math.sin(t + bent)])), w); mo.turn(b0, one); mo.turn(b1, times(times([-one[0], -one[1], -one[2], one[3]], both), one));
    if (load && b2 !== undefined) mo.turn(b2, some([-both[0], -both[1], -both[2], both[3]], 1 - dance)); });      // what it holds hangs straight down
}
// How far the elbow has to bend so that a thing in the hand (a case, a lantern) stays off the ground: 0 when the arm is short enough, or holds nothing.
const laden = (mo, a) => a.laden ??= (() => {
  const [b0, b1, b2] = a.bones, hand = a.bones[a.bones.length - 1], H = mo.H; if (b2 === undefined) return 0; let low = H[hand][1], held = false;
  for (const e of mo.held || []) if (e.joints[0] === hand && e.weights[0] > .999) { held = true; for (let i = 1; i < e.pos.length; i += 3) low = Math.min(low, e.pos[i]); }
  if (!held) return 0; const upper = len(...sub(H[b1], H[b0])), fore = len(...sub(H[b2], H[b1])), free = H[b0][1] - upper - (H[b2][1] - low) - .03 * mo.U; return free > fore ? 0 : Math.acos(clamp(free / fore, -.35, 1));
})();
// The same for an empty hand on an arm that is longer than its shoulder is high: it is carried with the elbow bent, and the knuckles stay off the ground.
const reachesDown = (mo, a) => a.down ??= (() => {
  const [b0, b1, b2] = a.bones, H = mo.H, S = mo.model.skin; if (b2 === undefined || !S?.joints || a.soft) return 0; const on = new Set(a.bones.slice(2)); let hand = 0; for (let i = 0; i < S.pos.length / 3; i += 2) if (on.has(S.joints[i * 4]) && S.weights[i * 4] > .5) hand = Math.max(hand, len(S.pos[i * 3] - H[b2][0], S.pos[i * 3 + 1] - H[b2][1], S.pos[i * 3 + 2] - H[b2][2]));
  const upper = len(...sub(H[b1], H[b0])), fore = len(...sub(H[b2], H[b1])) + hand, free = H[b0][1] - mo.ground - upper - .06 * mo.U - (mo.pace?.crouch || 0); return free > fore ? 0 : Math.acos(clamp(free / fore, -.2, 1));
})();
const HUMAN = /^humerus/, grasps = (mo, a) => a.grasps ??= a.bones.length > 2 && dot(unit(sub(mo.H[a.bones[2]], mo.H[a.bones[1]])), unit(sub(mo.bones[a.bones[2]].tail, mo.H[a.bones[2]]))) < -.2;      // the arm of a mantis lies folded: the saw against the thorns

// --- what follows late, and a head that stays where it is ----------------------------------------------------------------------------------
// A critically damped spring per number, stepped finely enough to be the same at 20 and at 120 pictures a second.
function chase(s, to, w, dt) { if (!s.v) { s.x = [...to]; s.v = to.map(() => 0); s.to = [...to]; return s.x; } const n = Math.max(1, Math.min(24, Math.ceil(dt * 120))), h = dt / n, e = Math.exp(-w * h); if (dt > 0) for (let i = 1; i <= n; i++) for (let k = 0; k < to.length; k++) { const g = s.to[k] + (to[k] - s.to[k]) * (i - .5) / n, d = s.x[k] - g, c = s.v[k] + w * d; s.x[k] = g + (d + c * h) * e; s.v[k] = (s.v[k] - w * c * h) * e; } for (let k = 0; k < to.length; k++) s.to[k] = to[k]; return s.x; }
const leans = q => { const [x, y, z, w] = q; return [Math.asin(clamp(2 * (w * x - y * z), -1, 1)), Math.atan2(2 * (x * z + w * y), 1 - 2 * (x * x + y * y)), Math.atan2(2 * (x * y + w * z), 1 - 2 * (x * x + z * z))]; };
const near = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
export function follow(mo, dt, walk, dance) {
  const { R, P, H, parent, U } = mo, L = mo.late ||= latecomers(mo), T = mo.pace?.cycle || 1, k = walk * (1 - dance), c = L.base;
  if (c >= 0) {
    const a = leans(R[c]), s = chase(L.head, [...a, P[c][0], P[c][1], P[c][2]], 5.2 / T, dt); if (k > .001) {
      const Q = euler(near(s[0], a[0]) * k, near(s[1], a[1]) * k, near(s[2], a[2]) * k), to = [P[c][0] + (s[3] - P[c][0]) * .85 * k, P[c][1] + (s[4] - P[c][1]) * .85 * k, P[c][2] + (s[5] - P[c][2]) * k], C = P[c]; if (L.bob) { const S = mo.pace.stride / mo.pace.duty / 2, u = wrap(mo.phase * 2 + .15), hold = .66, r = Math.min(1, L.bob / S); to[2] += S * r * (u < hold ? hold / 2 - u : -hold / 2 + (hold) * smooth((u - hold) / (1 - hold)) - (1 - hold) * 0) * k * .9; }      // a bird's head stays in its place, then jumps ahead
      const n = L.necks.length + 1; for (let j = 0; j < L.necks.length; j++) { const i = L.necks[j], w = (j + 1) / n, d = j / n + (j ? 0 : 0), full = plus(to, turned(Q, sub(P[i], C))); P[i] = [0, 1, 2].map(q => mixed(P[i][q], full[q], d)); R[i] = times(some(Q, w), R[i]); } for (const i of L.above) { P[i] = plus(to, turned(Q, sub(P[i], C))); R[i] = times(Q, R[i]); }
    }
  }
  const still = 1 - dance, pull = (list, from, d, long, rate, share) => {                                      // each joint chases the one before it
    const a = leans(R[from]); let to = [...a, ...P[list.bones[0]]]; const now = to; list.bones.forEach((b, j) => { const s = chase(list.at[j] ||= {}, to, rate, dt); to = s; const off = [0, 1, 2].map(q => (now[3 + q] - s[3 + q])), t = cross(d, off), v = [near(s[0], now[0]) * share - t[0] / long, near(s[1], now[1]) * share - t[1] / long, near(s[2], now[2]) * share - t[2] / long], l = len(...v), g = (l > .9 ? .9 / l : 1) * still; list.turn[j] = l > 1e-6 ? about(v.map(q => q / l), l * g) : null; });
    if (still > 0) list.bones.forEach((b, j) => { const q = list.turn[j]; if (j) P[b] = plus(P[list.bones[j - 1]], turned(R[list.bones[j - 1]], sub(H[b], H[list.bones[j - 1]]))); if (q) R[b] = times(q, R[b]); }); };
  for (const l of L.chains) pull(l, parent[l.bones[0]], turned(R[parent[l.bones[0]]], l.dir), l.long, clamp(9 / T, 5, 22) * (l.kind === 'trunk' ? .55 : 1), .9);
  for (const l of L.feelers) pull(l, parent[l.bones[0]], turned(R[parent[l.bones[0]]], l.dir), l.long, 13, .6);
  for (const l of L.ears) pull(l, parent[l.bones[0]], [0, 1, 0], l.long, clamp(11 / T, 8, 26), .8);
}
const some = (q, k) => { const s = q[3] < 0 ? -1 : 1, x = q[0] * k * s, y = q[1] * k * s, z = q[2] * k * s, w = 1 - k + q[3] * k * s, l = Math.sqrt(x * x + y * y + z * z + w * w); return [x / l, y / l, z / l, w / l]; };
function latecomers(mo) {
  const { parent, H, bones } = mo, necks = mo.upper ? mo.upper.ids.slice(4, 6) : mo.necks, head = mo.heads[0], base = necks.length ? parent[necks[0]] : head !== undefined ? parent[head] : -1, on = new Set(necks), above = []; for (const i of mo.order) if (!mo.limb.has(i) && !on.has(i) && (on.has(parent[i]) || i === head || mo.heads.includes(i))) { on.add(i); above.push(i); } const extra = above.filter(i => !necks.includes(i));
  const chains = mo.kind === 'none' ? [] : mo.chains.filter(c => (c.kind === 'tail' || c.kind === 'trunk') && !c.bones.some(b => mo.limb.has(b)) && parent[c.bones[0]] >= 0).map(c => ({ kind: c.kind, bones: c.bones, at: [], turn: [], dir: unit(sub(bones[c.bones.at(-1)].tail, H[c.bones[0]])), long: Math.max(.12 * mo.U, len(...sub(bones[c.bones.at(-1)].tail, H[c.bones[0]]))) }));
  const tall = len(...sub(head !== undefined ? H[head] : [0, 0, 0], base >= 0 ? H[base] : [0, 0, 0])), bird = mo.rows === 1 && mo.pace?.name === 'walk2' && mo.feathers && mo.pace.squat < .55; return { base, necks, above: extra, head: {}, chains, feelers: mo.feelers.map(f => ({ bones: f.bones, at: [], turn: [], dir: unit(sub(bones[f.bones.at(-1)].tail, H[f.bones[0]])), long: Math.max(.12 * mo.U, len(...sub(bones[f.bones.at(-1)].tail, H[f.bones[0]]))) })), ears: mo.ears.filter(i => parent[i] >= 0).map(i => ({ bones: [i], at: [], turn: [], long: Math.max(.05 * mo.U, len(...sub(bones[i].tail, H[i]))) * 1.2 })), bob: bird ? tall * .55 : 0 };
}

// --- bodies without legs ----------------------------------------------------------------------------------------------------------------------
// Snakes follow their own head along one winding track; fish beat from side to side, those with flukes up and down; turtles row; an octopus reaches, plants, pulls and lets go.
export function wayOf(mo, model) {
  if (mo.legs.length) return null; const m = mo.m, size = sizeOf(mo, model), tail = mo.chains.filter(c => c.kind === 'tail').map(c => c.bones).sort((a, b) => b.length - a.length)[0] || [], plan = model.phenotype?.plan || {}, U = mo.U, mood = moodOf(m), slow = (size.hip / .75) ** .36 * mood.quick;
  const name = mo.kind === 'ring' ? 'reach' : mo.afloat ? (mo.fins.length > 2 && !plan.swim ? 'row' : 'swim') : tail.length > 5 ? 'slither' : 'creep', way = { name, tail, cycle: clamp({ reach: 1.95, row: 1.7, swim: 1.15, slither: 2.3, creep: 1.6 }[name] * slow, .5, 4.6), mood, upright: plan.tail?.fin === 'flukes' };
  const front = [...mo.spine, ...mo.necks], H = mo.H, along = i => len(...sub(mo.bones[i].tail, H[i])); way.front = front; let s = 0; way.at = front.map(i => (s += len(...sub(H[i], H[mo.parent[i]])))); way.nose = s + (mo.heads.length ? along(mo.heads[0]) : 0); s = 0; way.back = tail.map((b, j) => (s += j ? along(tail[j - 1]) : 0) + along(b) / 2); way.long = s + way.nose;
  if (name === 'slither') {
    // The angle each piece of the tail has when it lies coiled, counted on from the one before it, so that it can unwind.
    let last = 0; way.lies = tail.map(b => { const d = sub(mo.bones[b].tail, H[b]); let a = Math.atan2(-d[0], -d[2]); while (a - last > Math.PI) a -= TAU; while (a - last < -Math.PI) a += TAU; return last = a; }); const A = way.swing = clamp(1.38 * mood.wide ** .6, .7, 1.55), mean = f => { let v = 0; for (let i = 0; i < 64; i++) v += f(i / 64 * TAU) / 64; return v; }; way.pitch = Math.min(2.3 * U, .72 * s + 1e-6) * (1 - .35 * mood.shy) * (1 - .25 * mood.jerk); way.J0 = mean(x => Math.cos(A * Math.sin(x))); way.J1 = mean(x => Math.sin(A * Math.sin(x)) * Math.sin(x)) * 2; way.J2 = mean(x => Math.cos(A * Math.sin(x)) * Math.cos(2 * x)) * 2; way.go = way.pitch * way.J0;
  } else if (name === 'reach') { const arms = mo.soft, n = arms.length; way.duty = clamp(.58 + .10 * mood.shy + .06 * mood.heave - .10 * (m.energy - .6), .5, .72); way.stride = .36 * U * clamp(mood.wide, .45, 1.25); way.lift = .16 * U * clamp(1 + .9 * mood.high + .6 * (m.play - .5) - .3 * mood.heave, .3, 2.1); way.rise = U * (mood.high > 0 ? .15 : .085) * mood.high; way.go = way.stride / way.duty; way.arms = arms.map((a, i) => { const pts = a.bones.map(b => H[b]).concat([mo.bones[a.bones.at(-1)].tail]), low = Math.min(...pts.map(p => p[1])); let c = pts.findIndex((p, j) => j > 2 && p[1] < low + .035 * U); if (c < 3) c = Math.min(4, pts.length - 2); return { bones: a.bones, pts, c, wait: (i * 3 / n) % 1, out: unit([pts[c][0] - pts[0][0], 0, pts[c][2] - pts[0][2]]), dirs: pts.slice(1).map((p, j) => unit(sub(p, pts[j]))), seg: pts.slice(1).map((p, j) => len(...sub(p, pts[j]))) }; });
  } else if (name === 'swim') return swimOf(mo, model, way); else way.go = { row: .55, creep: .16 }[name] * U * mood.wide; return way;
}
export function glide(mo, root, dt, calm, walk) {
  if (mo.way.swim) return swim(mo, root, dt, calm, walk); const m = mo.m, w = mo.way, U = mo.U, T = mo.cycle = w.cycle, q = w.mood, hang = Math.max(calm, walk), pace = walk > 0 ? going(mo, dt, walk) : 1; quiver(mo, root, hang);
  if (w.name === 'reach') {                                                                                            // carried high or low over its arms; the weight sinks in twice in every round
    const dp = walk > 0 ? dt / T * Math.max(.35, walk) * pace * (mo.steady ? 1 : 1 + q.jerk * Math.cos(mo.phase * TAU * 2)) : 0; mo.phase += dp; mo.travel += dp * w.go * walk; const c = mo.steady && walk > 0 ? mo.phase * TAU : mo.clock(2.4 / q.quick, 1); root.y += (w.rise + (.012 * Math.sin(c) * calm + (.022 + .05 * q.heave) * walk * Math.sin(mo.phase * TAU * 2)) * U) * hang; root.rz += (.02 + .05 * q.bright * walk) * Math.sin(c) * hang; root.rx += (.14 * q.sly - .10 * Math.max(0, q.high)) * hang; return;
  }
  mo.phase += walk > 0 ? dt / T * Math.max(.35, walk) * pace : 0; const p = mo.steady ? (mo.mode === 'walk' ? mo.phase * TAU : mo.t * mo.whole(TAU / T * .5)) : (mo.wavelet = (mo.wavelet ?? 0) + dt * TAU / T * mixed(.42, 1, walk) * pace), tail = w.tail, P = pushed(p, q.jerk); if (walk > 0) mo.travel += (P - (mo.stroke ?? P)) / TAU * w.go * walk; mo.stroke = P;
  if (w.name === 'slither') {
    const k = TAU / w.pitch, D = P / k, F = s => w.swing * Math.sin(k * (D - s)), fade = s => smooth(1 - s / (w.nose * .9)), here = F(0) * walk; root.ry += here; root.x += -w.J1 / k * Math.cos(k * D) * walk; root.z += (w.J2 / (2 * k) * Math.sin(2 * k * D) + Math.min(.45 * U, .25 * w.long * w.J0)) * walk; let was = here; w.front.forEach((b, i) => { const v = F(-w.at[i]) * fade(w.at[i]) * walk; if (!mo.necks.includes(b) || b === mo.necks[0] || b === mo.necks[1]) { mo.bend(b, 0, v - was, 0); was = v; } }); mo.heads.forEach(h => mo.bend(h, 0, -was, 0));
    { const n = w.front.length || 1, low = Math.ceil(n * .6), up = Math.max(0, q.high) * .95 * hang, S = .42 * Math.max(q.shy, q.sly * .7) * hang; w.front.forEach((b, i) => mo.bend(b, i < low ? -up / low : up * .35 / Math.max(1, n - low), S * Math.sin((i + .5) / n * TAU), 0)); mo.heads.forEach(h => mo.bend(h, up * .65 - .10 * q.sly * hang, 0, 0)); }      // a proud one carries its head high; one that hides or hunts draws its neck back, close to the ground
    was = here; const rest = .055 * calm * (1 - walk) * q.wide; tail.forEach((b, j) => { const v = mixed(rest * j / tail.length * 3 * Math.sin(p * 1.0 - j * .5), F(w.back[j]) - w.lies[j], walk); mo.bend(b, 0, v - was, 0); was = v; }); mo.spine.forEach(i => mo.bend(i, 0, rest * .5 * Math.sin(p + .5), 0)); return;
  }
  const amp = (.34 * calm * (1 - walk) + walk) * q.wide * 1.05 * (w.name === 'row' ? .22 : w.name === 'creep' ? .5 : 1), size = s => amp * (.05 + .62 * clamp(s / w.long) ** 1.7), F = s => size(s) * Math.sin(P - s / w.long * TAU * .92), turn = (b, v) => w.upright ? mo.bend(b, v, 0, 0) : mo.bend(b, 0, v, 0), here = F(w.nose); if (w.upright) root.rx += here; else root.ry += here; let was = here;
  w.front.forEach((b, i) => { const v = F(Math.max(0, w.nose - w.at[i])); turn(b, v - was); was = v; }); mo.heads.forEach(h => turn(h, -was * .8)); was = here; tail.forEach((b, j) => { const v = F(w.nose + w.back[j]); turn(b, v - was); was = v; });
  if (mo.afloat) { root.y += .14 * U * q.high * hang; root.rx -= .10 * q.high * hang; const o = mo.steady ? p : p * .5; root.y += (.026 * Math.sin(o) * calm * (1 - .6 * walk)) * U; root.rz += (w.upright ? .02 : .05) * Math.sin(w.upright ? o : p + .6) * Math.max(calm * .6, walk); if (mo.wings.length) root.y += .035 * U * Math.cos(mo.clock(5 + 3 * m.energy, 2)) * calm; }
  if (w.name === 'row') {                                                                                              // both front flippers push down and back together, and come forward edge on
    const g = Math.max(.30 * calm, walk) * clamp(q.wide, .5, 1.3), warp = p + .35 * Math.sin(p); root.y += .030 * U * Math.sin(p + 2.6) * g; root.rx += .06 * Math.cos(p + .4) * g; const front = Math.max(...mo.fins.map(f => f.at ?? 0));
    for (const f of mo.fins) { const first = (f.at ?? 0) > front - .2, k = g * (first ? 1 : .28), lag = first ? 0 : 1.6, n = f.bones.length, tip = unit(sub(mo.H[f.bones[n - 1]], mo.H[f.bones[0]])); f.bones.forEach((b, j) => { const a = warp - lag - j * .38; if (!j) { mo.turn(b, about([0, 1, 0], f.side * .42 * k * Math.sin(a - 1.1))); mo.turn(b, about(tip, -.45 * k * Math.sin(a))); } mo.turn(b, about(mo.span, f.side * k * (j ? .13 : .34) * (Math.cos(a) + .55))); }); }
  } else for (const f of mo.fins) f.bones.forEach((b, j) => mo.turn(b, about(mo.span, f.side * ((.07 * calm + .07 * walk) * Math.sin(p * (mo.steady ? 1 : .8) - j * .5 + (f.pair || 0)) - .05 * walk))));
}
// Tentacles on the move. The outer part of an arm lies still on the ground while the body is pulled over it; then it peels off from the root to the tip, and reaches ahead.
export function reaching(mo, walk) {
  const w = mo.way, { R, P, H } = mo, S = w.stride, L = w.lift, keen = clamp(L / (.16 * mo.U), .5, 1.6);
  for (const a of w.arms) {
    const p = wrap(mo.phase + a.wait), n = a.pts.length, c = a.c, base = P[a.bones[0]], shift = sub(base, a.pts[0]), out = new Array(n); let far = [];
    if (p < w.duty) { const z = S * (.5 - p / w.duty); for (let j = c; j < n; j++) out[j] = [a.pts[j][0], a.pts[j][1], a.pts[j][2] + z]; }
    else {                                                                                                               // the root of it lifts first and the tip drags; then the tip is thrown ahead and unrolls
      const s = (p - w.duty) / (1 - w.duty), e = s - Math.sin(s * TAU) / TAU, z = mixed(-S / 2 - S / w.duty * (p - w.duty), S / 2 + S / w.duty * (1 - p), e); out[c] = [a.pts[c][0], a.pts[c][1] + L * Math.sin(Math.PI * s) ** 1.2, a.pts[c][2] + z];
      for (let j = c + 1; j < n; j++) { const q = (j - c) / (n - 1 - c), t = clamp(s * 1.22 - .22 * q), up = -.36 * keen * Math.sin(TAU * t) * (t < .5 ? .75 : 1.25), aside = .5 * bump(t) * a.out[0]; out[j] = plus(out[j - 1], turned(times(about([0, 1, 0], aside), about([a.out[2], 0, -a.out[0]], -up)), a.dirs[j - 1]), a.seg[j - 1]); }
    }
    far = out[c];
    // Between the body and the ground the arm gives like the muscle it is: a little longer, or a little shorter and arched.
    const near = len(far[0] - base[0], far[2] - base[2]), was = len(a.pts[c][0] - a.pts[0][0], a.pts[c][2] - a.pts[0][2]), arch = clamp(1 - near / was, -.2, .6) * .42 * was; out[0] = base; for (let j = 1; j < c; j++) { const k = smooth(j / c), r = a.pts[j]; out[j] = [r[0] + mixed(shift[0], far[0] - a.pts[c][0], k), r[1] + mixed(shift[1], far[1] - a.pts[c][1], k) + arch * Math.sin(Math.PI * j / c), r[2] + mixed(shift[2], far[2] - a.pts[c][2], k)]; }
    a.bones.forEach((b, j) => { const end = j + 1 < a.bones.length ? P[a.bones[j + 1]] : plus(P[b], turned(R[b], sub(mo.bones[b].tail, H[b]))); a.was ||= []; a.was[j] = P[b]; if (j === a.bones.length - 1) a.was[j + 1] = end; }); const at = out.map((v, j) => walk >= 1 ? v : [0, 1, 2].map(k => mixed(a.was[j][k], v[k], walk))); a.bones.forEach((b, j) => { P[b] = at[j]; R[b] = swing(unit(sub(a.pts[j + 1], a.pts[j])), unit(sub(at[j + 1], at[j]))); });
  }
}
