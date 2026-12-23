// How a temper shows in a body without walking legs: a snake, an octopus, anything that swims. The same six numbers that change a step change the stroke here.
import { about, clamp, mixed } from './motion.js';
// quick: length of a stroke (1 as usual, more is slower). wide: size of the stroke. high: carried high (1) or pressed low (-1). shy, sly: fear and menace, 0 to 1. jerk: in pushes instead of evenly. heave: how much the weight works.
export function moodOf(m) {
  const shy = clamp((m.nerves - .35) / .65), sly = clamp((m.menace - .35) / .65), n = m.nerves - .35, e = m.energy - .6, w = m.weight - .45, p = m.pride - .4, y = m.play - .5;
  return { quick: clamp(Math.exp(-.9 * e - .45 * n + .55 * w), .42, 2.1), wide: clamp(1 + .55 * p + .5 * y + .3 * e - .55 * shy - .4 * sly, .38, 1.55), high: clamp(1.5 * p + .3 * y - .8 * shy - .55 * sly - .35 * Math.max(0, w), -1, 1), shy, sly, jerk: clamp((.5 - m.grace) * 1.5, 0, .6), heave: clamp(w * 1.9), bright: clamp(.5 + y) };
}
// The clock runs in pushes when there is little grace; the loop still closes. p in radians.
export const pushed = (p, k) => p - k * .5 * Math.sin(2 * p);
// A frightened one stops to listen, again and again; a quick frightened one darts. 0 to 1.
export function going(mo, dt, walk) {
  const { shy } = mo.way.mood; if (mo.steady || shy < .3) return 1; let go = 1; if (walk > .9) { mo.wary = (mo.wary ?? 1.6) - dt; if (mo.wary < -.5 - .8 * shy) mo.wary = .7 + mo.random() * mixed(2.6, 1.1, shy); go = mo.wary > 0 ? 1 : 0; } mo.speed = (mo.speed ?? 1) + (go - (mo.speed ?? 1)) * (1 - Math.exp(-dt * 8)); return mo.speed;
}
// Fear trembles, in the head most of all.
export function quiver(mo, root, k) {
  const q = mo.way.mood.shy ** 2 * k; if (q < .02) return; const a = mo.clock(27, 5), b = mo.clock(33, 6); root.x += .0055 * mo.U * q * Math.sin(a); root.rz += .012 * q * Math.sin(b + 1); mo.heads.forEach(h => mo.bend(h, .03 * q * Math.sin(b), .05 * q * Math.sin(a + .6), 0)); for (const f of [...(mo.way.fins || []), ...mo.soft]) mo.turn(f.bones[0], about([0, 0, 1], .05 * q * Math.sin(a + f.bones[0])));
}
