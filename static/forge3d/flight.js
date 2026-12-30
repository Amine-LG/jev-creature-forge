// Small things that fly, and what insects do with wings and feelers. Everything here is a function of the clock and of the phase, so it is the same at every picture rate.
import { about, clamp, euler, len, mixed, plus, smooth, sub, swing, TAU, times, turned, unit } from './motion.js';
const wrap = v => v - Math.floor(v), some = (q, k) => { const s = q[3] < 0 ? -1 : 1, x = q[0] * k * s, y = q[1] * k * s, z = q[2] * k * s, w = 1 - k + q[3] * k * s, l = Math.sqrt(x * x + y * y + z * z + w * w); return [x / l, y / l, z / l, w / l]; };

// Who lifts off when asked to walk: thin hard legs in three rows or more and open wings of an insect. If Jev said that it walks more than it flies, it walks.
const OPEN = { broad: { beats: 3.7, up: 1.15, down: .38, twist: .30, high: .54, drift: .10, bob: .055 }, long: { beats: 9, up: .55, down: .40, twist: .55, drift: .05, bob: .008, darts: 1, apart: Math.PI * .8 }, fly: { beats: 15, up: .85, down: .45, twist: .7, drift: .07, bob: .010 }, clear: { beats: 14, up: .80, down: .42, twist: .7, drift: .08, bob: .012 }, dusty: { beats: 8, up: .95, down: .40, twist: .35, drift: .12, bob: .030 } }, WALKS = new Set(['scuttle', 'stalk', 'lumber', 'climb', 'swim', 'slither']);
export function hoverOf(mo, model) {
  const ph = model.phenotype, W = ph?.parts?.wings; mo.film = W?.kind === 'insect' ? W.shape === 'folded' ? 'folded' : OPEN[W.shape] ? W.shape : 'clear' : null; if (!mo.wings.length || !mo.film || mo.film === 'folded' || mo.rows < 3 || !mo.legs.every(g => g.stiff) || WALKS.has(ph.movement)) return null;
  const m = mo.m, U = mo.U, look = OPEN[mo.film], size = 1 - .35 * m.weight; mo.pace.cycle = look.darts ? 3.2 : 2.6; return { ...look, beats: look.beats * size * (1 + .25 * (m.energy - .5)), high: (look.high || .38) * U, speed: U * (1.1 + .7 * m.energy), at: 0, x: 0, v: 0 };
}
// In the air: the body hangs under its wings, drifts and banks, the legs dangle and follow late. The feet leave the ground first and touch it last.
export function hover(mo, root, dt, walk, live) {
  const h = mo.hover, m = mo.m, U = mo.U, T = mo.cycle = mo.pace.cycle, dp = walk > 0 ? dt / T * Math.max(.35, walk) : 0, was = mo.phase; mo.phase += dp; const p = mo.phase * TAU, free = live ? 1 : 0, air = smooth(walk * 1.25 - .1), dart = h.darts ? .25 + 1.5 * smooth(.5 + 1.3 * Math.sin(p + .8 * free * Math.sin(mo.t * .37))) : 1 + .25 * Math.sin(p);
  mo.travel += (mo.phase - was) * T * h.speed * dart * air; const sway = Math.sin(p) + free * .6 * Math.sin(mo.t * 1.31 + 1), turn = Math.cos(p) + free * .6 * Math.cos(mo.t * 1.31 + 1), rise = Math.sin(p * 2 + .6) * .6 + free * .4 * Math.sin(mo.t * 1.9), k = air * (1 + .4 * m.nerves);
  root.x += sway * h.drift * U * k; root.rz -= turn * h.drift * 1.7 * k; root.ry += turn * h.drift * 1.2 * k; root.rx += (h.darts ? .10 * (dart - .6) : -.12 + .05 * Math.sin(p)) * air; mo.aloft = air * h.high + (rise * .05 * U + h.bob * U * Math.cos(beat(mo) - .7)) * air; mo.loose = [sway, turn];
  for (const g of mo.legs) {
    if (mo.mode === 'dance') { g.up = 0; g.mu = g.rho = 0; g.step = null; continue; } const lag = Math.sin(p - .9 - g.row * .3 + g.side * .2), swing = .05 * U * lag * h.drift * 10, to = [mixed(g.home[0], g.home[0] * .60 + swing, air), mixed(g.home[2], g.home[2] * .8 - .10 * U + .03 * U * Math.sin(p * 2 - 1 - g.row), air)], e = 1 - Math.exp(-dt * 12);
    g.x += (to[0] - g.x) * e; g.z += (to[1] - g.z) * e; g.tuck = g.roll = g.mu = 0; g.rho = .75 * air + .12 * lag * air; g.up = .05 * U * air * (1 + .5 * lag); g.down = true; g.step = null; g.told = false; }
  if (mo.hear && mo.mode === 'rest' && walk < .16 && mo.flew) { mo.flew = false; mo.hear('step', { limb: 0, side: 1, weight: .1, in: 50 }); } if (walk > .5) mo.flew = true; return p;
}
// The clock of the wings: free on the page; whole beats in a loop, and slow enough for its pictures.
export const beat = mo => { const h = mo.hover; if (mo.flies) return mo.flaps; return mo.steady ? mo.phase * TAU * Math.max(1, Math.round(Math.min(h.beats, 5) * mo.pace.cycle)) : mo.t * h.beats * TAU; };

// --- told to fly -----------------------------------------------------------------------------------------------------------
// Any body with wings, when the words asked for it: up in the air at rest as well, forward on a walk, and down on the ground to dance.
// mo.soar: 0 on the ground, 1 in the air. mo.sail and mo.flaps are the clocks of the body and of the wings.
const FEATHERS = { beats: 2.5, up: .78, down: .52, twist: .22, drift: .045, bob: .050 }, SKIN = { beats: 2.1, up: .72, down: .58, twist: .16, drift: .045, bob: .055 };
export function fliesOf(mo, model) {
  const ph = model.phenotype, W = ph?.parts?.wings; if (!ph?.flies || !W || !mo.wings.length) return null; if (mo.film === 'folded') mo.film = 'clear';
  const m = mo.m, look = mo.film ? OPEN[mo.film] : W.kind === 'bat' ? SKIN : FEATHERS; return { ...look, beats: look.beats * (1 - .35 * m.weight) * (1 + .3 * (m.energy - .5)), high: (mo.rows === 2 ? .42 : .32) * mo.U, speed: mo.U * (1.2 + .8 * m.energy) };
}
export function fly(mo, root, dt, walk, live) {
  const f = mo.flies, m = mo.m, U = mo.U, T = mo.cycle = 2.6, calm = live ? mo.w.calm : 1, want = f && mo.mode !== 'dance' ? 1 : 0, dance = smooth(mo.w.dance), rest = mo.mode !== 'walk', was = mo.soar;
  if (!live) mo.soar = f ? 1 - dance : 0; else { mo.soar += (want ? 1 : -1) * dt / (want ? 1.3 : .8); mo.soar = clamp(mo.soar); } const air = smooth(mo.soar);
  mo.phase += walk > 0 ? dt / T * Math.max(.35, walk) : 0; mo.sail += dt / T * (.6 + .4 * walk) * calm; const beats = f ? Math.min(f.beats, live ? 99 : 5) * (1 + .35 * (1 - air)) : 0; mo.flaps = live ? mo.flaps + dt * beats * TAU * calm : rest ? mo.t * mo.whole(beats * TAU) : mo.phase * TAU * Math.max(1, Math.round(beats * T));
  const p = live ? mo.sail * TAU : rest ? mo.t * mo.whole(TAU / T * .6) : mo.phase * TAU, sway = Math.sin(p), turn = Math.cos(p), late = Math.sin(p - .9), d = f?.drift ?? .05, b = f?.bob ?? 0, two = mo.rows === 1; mo.travel += dt * (f?.speed ?? 0) * walk * air;
  root.x += sway * d * U * air; root.rz -= turn * d * 1.3 * air; root.ry += turn * d * air; root.rx += ((two ? .06 + .34 * walk : -.10 + .10 * walk) + .03 * Math.sin(p * 2)) * air; mo.aloft = air * ((f?.high ?? .32 * U) + .03 * U * Math.sin(p * 2 + .6) + b * U * Math.cos(mo.flaps - .7));
  for (const g of mo.legs) {
    g.tuck = g.roll = 0; g.step = null; g.down = true; g.told = false; if (!air) { g.up = g.mu = g.rho = g.hang = 0; if (!mo.dancer) { g.x = g.home[0]; g.z = g.home[2]; } continue; }          // the feet hang below it, the fore ones drawn up, and follow a little late; on the way they trail behind
    const lag = Math.sin(p - .9 - g.row * .5 + g.side * .5), h = g.tall, [near, back, up] = g.stiff ? [.62, .12, .10] : two ? [.80, .10 + .34 * walk, .07] : g.front ? [.85, -.06 + .10 * walk, .30] : [.85, .16 + .22 * walk, .13];
    const e = live ? 1 - Math.exp(-dt * 10) : 1; g.x += (mixed(g.home[0], g.home[0] * near + .03 * h * lag, air) - g.x) * e; g.z += (mixed(g.home[2], g.home[2] - h * (back + .04 * late * g.side), air) - g.z) * e; g.up = g.hang = h * (up + .035 * lag) * air; g.mu = g.stiff ? 0 : (g.front ? .9 : .35) * air; g.rho = (g.stiff ? .7 : g.front ? .9 : .55) * air; }
  if (mo.hear && was > 0 && !mo.soar) mo.hear('step', { limb: 0, side: 1, weight: +clamp(.2 + .6 * m.weight).toFixed(2), in: 0 });
}
// Arms with feathers or skin: a full stroke, the hand a little later than the shoulder, half closed on the way up. Between two rows of strokes on a long way it glides.
export function strokes(mo, walk) {
  const f = mo.flies, k = smooth(mo.soar); if (!k) return; const z = [0, 0, 1], p = mo.steady ? mo.phase * TAU : mo.sail * TAU * .5, glides = 1 - .75 * walk * smooth((Math.sin(p) - .25) / .4);
  for (const g of mo.wings) { const s = g.side, bones = g.bones, q = mo.flaps - .5 * (g.pair || 0), a = Math.sin(q), rise = Math.max(0, Math.cos(q)), arm = g.arm ||= unit(sub(mo.H[bones[1]], mo.H[bones[0]])), out = unit([s, .12, arm[2] * .30]), open = (a > 0 ? a * f.up : a * f.down) * glides + .10 * (1 - glides);
    mo.turn(bones[0], times(about(z, s * open * k), times(about(out, -s * f.twist * Math.cos(q) * glides * k), some(g.spread ||= swing(arm, out), k)))); bones.forEach((b, j) => { if (j) mo.turn(b, about(z, s * k * glides * (.14 * Math.sin(q - .7 * j) - .30 * rise * (j === 1 ? 1 : .6)))); }); }
}

// Wings of insects: spread and beating in the air, a quick flick now and then at rest, a butterfly's slowly opening and closing.
export function films(mo, t, dt, still, walk, dance) {
  const kind = mo.film, h = mo.hover || mo.flies, m = mo.m, live = !mo.steady, fly = mo.flies ? smooth(mo.soar) : h ? smooth(walk * 4) : 0, f = mo.flicks ||= { at: 0, next: 1.2, size: 0 }; if (live) { if (t > f.next) { f.next = t + (mo.random() < .35 ? .35 : 1.6 + mo.random() * (6 - 3 * m.nerves)); f.at = t; f.size = .6 + .4 * mo.random(); } }
  const u = (t - f.at) / .34, flick = live && u >= 0 && u < 1 ? f.size * Math.sin(Math.PI * u) * Math.sin(u * TAU * 2.5) * still : 0, slow = kind === 'broad' ? still * (live ? smooth(.5 + .9 * Math.sin(t * .9 + .5 * Math.sin(t * .31))) : .5 - .5 * Math.cos(t * mo.whole(1))) : 0, p = fly ? beat(mo) : 0;
  for (const g of mo.wings) {
    const s = g.side, b = g.bones, arm = g.arm ||= unit(sub(mo.H[b[1]], mo.H[b[0]])), z = [0, 0, 1], ease = .03 * Math.sin(t * .8 + (g.pair || 0)) * still * live + .03 * Math.sin(mo.phase * TAU * 2) * walk * (1 - fly);
    if (kind === 'folded') { const open = .30 * Math.abs(flick) + .9 * Math.max(0, mo.flare) + (mo.leap?.open || 0); if (open) mo.turn(b[0], times(about([0, 1, 0], -s * open * .8), about(z, s * open * .5))); continue; }
    if (fly) {
      const q = p - (h.apart || .25) * (g.pair || 0), a = Math.sin(q), up = a > 0 ? a * h.up : a * h.down, out = unit([s, .10, kind === 'long' ? arm[2] : arm[2] * .22]), twist = -s * h.twist * Math.cos(q); mo.turn(b[0], times(about(z, s * up * fly), times(about(out, twist * .5 * fly), some(g.spread ||= swing(arm, out), fly))));
      b.forEach((i, j) => { if (j) mo.turn(i, about(z, -s * .20 * h.up * Math.cos(q - .4 * j) * fly)); });
    }
    const a = (flick * .30 + ease + mo.flare * .8 - slow * .62) * (1 - fly) * (1 - dance * .5); if (a) b.forEach((i, j) => mo.turn(i, about(z, s * a * (j ? .15 : 1))));
  }
}
// Feelers search: each one looks for its own next place, taps there, and hangs back when the head turns (follow() in gait.js does that part).
export function feel(mo, t, dt, still, walk, dance) {
  const m = mo.m, live = !mo.steady, k = (1 - .6 * dance) * (.5 + .5 * Math.max(still, walk)), busy = .7 + .6 * m.nerves + .3 * m.energy; mo.feelers.forEach((g, i) => {
    const n = g.bones.length, s = g.side; let x, y, tap = 0; if (live) { const q = g.seek ||= { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, next: .3 + i * .4, tap: -9 }; if (t > q.next) { q.next = t + (.35 + mo.random() * 1.6) / busy; q.tx = (mo.random() - .5) * .75; q.ty = (mo.random() - .5) * .8; if (mo.random() < .5) q.tap = t + .25; } const w = 7 + 5 * m.energy, e = Math.exp(-w * dt); for (const [a, v, to] of [['x', 'vx', q.tx], ['y', 'vy', q.ty]]) { const d = q[a] - to, c = q[v] + w * d; q[a] = to + (d + c * dt) * e; q[v] = (q[v] - w * c * dt) * e; } x = q.x; y = q.y; const u = (t - q.tap) / .5; if (u > 0 && u < 1) tap = .10 * Math.sin(u * TAU * 3) * Math.sin(Math.PI * u); }
    else { const c = mo.mode === 'walk' ? mo.phase * TAU : mo.mode === 'dance' ? mo.beat / 4 * TAU : t * mo.whole(1); x = .26 * Math.sin(c + i * 2.1) + .08 * Math.sin(c * 2 + i); y = .24 * Math.cos(c + i * 1.3); }
    g.bones.forEach((b, j) => { const part = j ? .22 : .55, late = .06 * Math.sin(t * (live ? 5.3 : mo.whole(5.3)) - j * .9 + i * 2) * (j / n) * (live ? 1 : +(mo.mode === 'rest')); mo.bend(b, (x + tap * (j ? 1 : .3)) * part * k + late * k * .6, s * y * part * k, 0); });
  });
}
// The arms of a starfish: a slow wave runs out along each, one after the other, and grows when it is on its way.
export function ripple(mo, t, walk, dance) {
  const H = mo.H, up = unit(sub(H[mo.name.chest ?? 1], H[0])), k = (.07 + .10 * walk) * (1 - .4 * dance); mo.rays.forEach((bones, n) => { const d = unit(sub(H[bones[1]], H[bones[0]])), axis = unit([d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]), c = mo.steady ? (mo.mode === 'walk' ? mo.phase * TAU : t * mo.whole(1)) : t * (1.1 + .9 * walk);
    bones.forEach((b, j) => mo.turn(b, about(axis, k * (.3 + .35 * j) * Math.sin(c - n * TAU * 2 / 5 - j * .8)))); });
}
// The springing hind legs of a grasshopper: now and then the walk is broken by a leap.
export const springs = mo => { if (mo.rows < 3 || !mo.legs.every(g => g.stiff)) return false; const long = r => Math.max(...mo.legs.filter(g => g.row === r).map(g => g.stiff.a)); return long(0) > 1.45 * long(1); };
export function leap(mo, root, dt, walk) {
  const q = mo.leap ||= { next: 1.6, u: -1, open: 0 }, U = mo.U, far = 1.5 * U, high = .42 * U, WAIT = .20, AIR = .42, LAND = .22, all = WAIT + AIR + LAND; q.open = 0;
  if (q.u < 0) { q.next -= dt; if (q.next > 0 || walk < .95) return 0; q.u = 0; q.told = false; q.z = mo.legs.map(g => g.z); } const was = q.u; q.u += dt; const go = t => clamp((t - WAIT) / AIR), u = go(q.u), move = (u - go(was)) * far; if (q.u >= all) { q.u = -1; q.next = 2.4 + mo.random() * 4; }
  const crouch = q.u < 0 ? 0 : q.u < WAIT ? smooth(q.u / WAIT) : u < 1 ? (1 - smooth(u / .12)) : Math.exp(-(q.u - WAIT - AIR) / .06) * Math.sin(Math.min(Math.PI, (q.u - WAIT - AIR) / .05)), air = 4 * high * u * (1 - u); root.y -= Math.abs(crouch) * .30 * mo.hip; root.rx -= (u > 0 && u < 1 ? .38 * Math.cos(Math.PI * u) * smooth(u / .1) * smooth((1 - u) / .15) : 0); q.open = smooth(u / .25) * smooth((1 - u) / .3) * .7;
  if (mo.hear && !q.told && q.u > WAIT + AIR - .06) { q.told = true; mo.hear('step', { limb: 0, side: 1, weight: .3, in: Math.max(0, Math.round((WAIT + AIR - q.u) * 1000)) }); mo.hear('step', { limb: 1, side: -1, weight: .3, in: Math.max(0, Math.round((WAIT + AIR - q.u) * 1000)) + 15 }); }
  q.air = air; q.trail = g => (u > 0 && u < 1 ? (g.row ? .20 : .62) * U * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 1.3 : 0); q.droop = g => (u > 0 && u < 1 ? Math.min(air, (g.row ? .05 : .16) * U * Math.sin(Math.PI * u)) : 0); mo.travel += move; return 1;
}

// Folded hind legs, several times longer than the hips are high: such a body does not walk, it leaps. It sinks, pushes off with the hind feet until the legs are
// straight, trails them through the air, comes down on its fore feet, and sits for a moment. x: the way, y: the height, both without a jump in speed.
export const leaps = mo => mo.rows === 2 && mo.legs.every(g => !g.stiff && !g.soft) && mo.legs.filter(g => g.row === 0).every(g => { const [a, b, c] = g.bones.map(i => mo.H[i]); return c && len(...sub(b, a)) + len(...sub(c, b)) > 3 * Math.max(.02, a[1] - c[1]); });
const SINK = .10, PUSH = .24, FLY = .56, LAND = .68, between = (f, a, b) => clamp((f - a) / (b - a));
export function bound(mo, root, dt, walk, live) {
  const m = mo.m, U = mo.U, h = mo.hip, T = mo.cycle = mo.pace.leap, f0 = mo.phase - Math.floor(mo.phase), busy = f0 > SINK && f0 < LAND, dance = mo.mode === 'dance', go = mo.mode === 'walk' || busy; if (!busy) { mo.spring = live ? smooth(walk) : walk; if (f0 >= LAND) mo.wait ??= .45 + .75 * mo.random(); else mo.wait = null; } else if (dance) mo.spring *= Math.exp(-dt * 12);
  if (go) mo.phase += dt / T * (live && f0 >= LAND ? mo.wait ?? 1 : 1); const f = mo.phase - Math.floor(mo.phase), K = mo.spring, off = (.24 + .05 * m.energy) * U, V = 2 * off / (PUSH - SINK), end = V * (LAND - FLY) / 2, way = q => q < PUSH ? off * between(q, SINK, PUSH) ** 2 : q < FLY ? off + V * (q - PUSH) : off + V * (FLY - PUSH) + end * (1 - (1 - between(q, FLY, LAND)) ** 2), step = (way(f) - way(f0)) * K; if (go && f >= f0) mo.travel += step;
  const w = between(f, SINK, PUSH), u = between(f, PUSH, FLY), l = between(f, FLY, LAND), top = (.14 + .06 * m.play) * U, low = .05 * U, air = PUSH < f && f < FLY, vy = 2 * top, A = (FLY - PUSH) / (PUSH - SINK), high = f <= PUSH ? top * w * w : air ? top + vy * A * u - (top - low + vy * A) * u * u : low * (1 - smooth(l)), sink = -.22 * h * (f < PUSH ? smooth(f / SINK) * (1 - smooth(w)) : 0) - .24 * h * Math.sin(Math.PI * between(f, FLY + .03, LAND + .08)) ** 2;
  root.y += (high + sink) * K; root.rx += K * (f <= PUSH ? -.44 * smooth(w) : air ? -.44 + .64 * smooth(u) : .20 * (1 - smooth(l))); if (dance) { for (const g of mo.legs) { g.up = 0; g.mu = g.rho = 0; } return; }
  const lift = (high - low * u) * .85;
  for (const g of mo.legs) { let z = 0, up = 0, mu = 0, rho = 0; g.tuck = 0; g.roll = 0; g.step = null; g.down = !(f > SINK && f < FLY);
    if (g.front) { if (f > SINK && f < FLY) { z = f <= PUSH ? -.10 * U * smooth(w) : -.10 * U + (end + .10 * U) * smooth(u); up = lift; mu = .5 * Math.sin(Math.PI * (f - SINK) / (FLY - SINK)); } else if (f >= FLY) z = end * (1 - l) ** 2; }
    else if (f <= PUSH) { z = -off * w * w; mu = .75 * smooth(w); rho = .35 * smooth(w); g.down = true; } else if (air) { const s = smooth((u - .25) / .75), k = 1 - smooth(u / .85); z = -off * (1 - s) + end * s - V * (FLY - PUSH) * u * (1 - u) ** 2; up = lift * smooth(u / .4); mu = .75 * k; rho = .35 * k + .5 * Math.sin(Math.PI * Math.min(1, u * 1.3)) ** 2; } else if (f >= FLY) z = end * (1 - l) ** 2;
    g.x = g.home[0]; g.z = g.home[2] + z * K; g.up = up * K; g.mu = mu * K; g.rho = rho * K; }
  const left = (FLY - f) * T; if (f < PUSH) mo.landed = false; else if (mo.hear && !mo.landed && left < .06 + dt && f < LAND) { mo.landed = true; mo.legs.forEach((g, i) => mo.hear('step', { limb: i, side: g.side, weight: +clamp(.16 + .7 * m.weight).toFixed(2), in: Math.max(0, Math.round(left * 1000)) + (g.front ? 0 : 35) })); }
}
