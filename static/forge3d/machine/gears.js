// What moves by itself on a machine: a wire that arrives late, a flag, a key that turns as it runs, a needle that shows how fast it is, and fingers.
// The page may ask for more: mo.flag (1 up, 0 down), mo.hands.L or .R = { curl, point, spread, thumb } with numbers from 0 to 1, mo.key and mo.dial (turns a second and 0 to 1; left out: from its speed).
import { TAU, about, clamp, mixed, turned, unit } from '../motion.js';
const STIFF = 13, DAMP = 3.2;          // the wire: how fast it swings, how soon it is still
export function gears(mo, dt, walk, dance) {
  const g = mo.gear, s = mo.gearing ||= { x: 0, z: 0, vx: 0, vz: 0, key: 0, dial: 0, flag: 1, hands: {} }, run = (mo.running || 0) * walk, k = r => 1 - Math.exp(-dt * r), steady = mo.steady, f = mo.phase * TAU;
  // The wire is a weight on a spring: it feels how its foot was moved since the last picture.
  if (g.antenna.length) {
    const p = turned(mo.R[g.head], [0, .3 * mo.U, 0]).map((v, i) => v + mo.P[g.head][i]), a = [0, 0, 0]; if (dt > 0) { const v = s.p ? p.map((q, i) => (q - s.p[i]) / dt) : [0, 0, 0]; if (s.v) for (let i = 0; i < 3; i++) a[i] = clamp((v[i] - s.v[i]) / dt, -40, 40); s.v = v; s.p = p; } const push = mo.push || [0, 0, 0], H = mo.R[g.head], away = turned([-H[0], -H[1], -H[2], H[3]], a.map((v, i) => v + push[i])), tx = -away[2] * .055 - .42 * run - .05 * walk, tz = away[0] * .055;
    if (steady) { s.x = -.05 * walk + .10 * Math.sin(f * 2) * walk + .14 * Math.sin(mo.beat / 2 * TAU) * dance; s.z = .06 * Math.sin(f) * walk; } else for (let n = Math.min(12, Math.ceil(dt * 120)), h = dt / (n || 1), i = 0; i < n; i++) { s.vx += ((tx - s.x) * STIFF * STIFF - s.vx * 2 * DAMP) * h; s.vz += ((tz - s.z) * STIFF * STIFF - s.vz * 2 * DAMP) * h; s.x = clamp(s.x + s.vx * h, -1.1, 1.1); s.z = clamp(s.z + s.vz * h, -1.1, 1.1); }
    const n = g.antenna.length; for (const wire of [g.antenna, g.second || []]) wire.forEach((b, i) => { const w = (i + 1) / (n * (n + 1) / 2); mo.bend(b, s.x * w * 1.5, 0, s.z * w * 1.5); });
  }
  if (g.flag !== undefined) { s.flag += (clamp(mo.flag ?? 1) - s.flag) * (steady ? 1 : k(9)); mo.bend(g.flag, -(1 - s.flag) * 1.75 - .10 + (steady ? 0 : s.x * .35)); }
  const fast = clamp(.38 * walk + .55 * run + .30 * dance); if (g.key !== undefined) { if (steady) s.key = (mo.mode === 'walk' ? mo.phase : mo.beat / 4) * Math.PI; else s.key += dt * TAU * (mo.key ?? .04 + .9 * walk + 1.7 * run + .5 * dance); mo.turn(g.key, about([0, 0, 1], -s.key)); }
  if (g.needle !== undefined) { const to = mo.dial ?? fast; s.dial += (to - s.dial) * (steady ? 1 : k(6)); const shiver = steady ? 0 : .012 * Math.sin(mo.t * 43) * s.dial; mo.turn(g.needle, about(g.dialAxis, -(-2.2 + 4.4 * clamp(s.dial + shiver)))); }
  for (const side of ['L', 'R']) {
    const h = g.fingers[side], ask = mo.hands?.[side] || {}, was = s.hands[side] ||= { curl: .20, point: 0, spread: 0, thumb: .2 }, idle = mixed(.20 + .04 * Math.sin(mo.t * .9 + (side === 'L' ? 0 : 2)) * (steady ? 0 : 1), .86, Math.max(run, 0)), to = { curl: ask.curl ?? idle, point: ask.point ?? 0, spread: ask.spread ?? 0, thumb: ask.thumb ?? ask.curl ?? idle }; if (!h) continue; for (const q in to) was[q] += (to[q] - was[q]) * (steady || mo.t === 0 ? 1 : k(14));
    h.fingers.forEach((l, i) => { const own = i === 0 ? was.point : 0, c = was.curl * (1 - own) * (1 + .10 * i * (1 - was.curl)), fan = (i / Math.max(1, h.fingers.length - 1) - .5) * was.spread * .5; l.forEach((b, j) => { mo.turn(b, about(h.axis, c * (j ? 1.75 : 1.35))); if (!j && fan) mo.turn(b, about(unit(h.fan || [1, 0, 0]), fan)); }); }); h.thumb.forEach((b, j) => mo.turn(b, about(h.thumbAxis, was.thumb * (j ? .95 : .55))));
  }
}
