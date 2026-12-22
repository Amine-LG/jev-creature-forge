// What things are made of. Fur, skin, stone and bark are painted; metal, gold, glass, crystal, ice, slime, energy and
// smoke also answer to the way you look at them. For those, every texel carries a small number: which stuff it is, and
// how its surface is tilted there (facets, dents, waves). soft.js reads it and looks up a little picture of a ball.
import { CELL, cells, clamp, fbm, mix, pn, smooth } from './noise.js';
export const KIND = { metal: 1, gold: 2, glass: 3, crystal: 4, ice: 5, slime: 6, energy: 7, smoke: 8, lava: 7 }, PLAIN = 255;
export const SEE = [0, 0, 0, 1, 1, 1, 1, 0, 1];                    // the background shows through these
// The painter's number for each material. 0 to 8 are the old coverings (coat.js), the rest are painted here.
export const PAINT = { fur: 0, wool: 15, skin: 1, wet: 2, scales: 3, stone: 4, clay: 4, chitin: 5, shell: 5, plates: 5, metal: 9, gold: 10, bark: 7, feathers: 8, glass: 11, crystal: 12, ice: 13, slime: 14, energy: 16, smoke: 17, lava: 18, ember: 18 };
// The colour a material has by itself, when nobody asked for another one.
export const NATURAL = { stone: [.25, .235, .21], clay: [.36, .17, .09], bark: [.15, .088, .046], metal: [.52, .54, .57], gold: [.98, .62, .16], glass: [.74, .90, .88], crystal: [.52, .36, .95], ice: [.60, .84, .97], slime: [.20, .70, .10], energy: [.10, .55, 1.0], smoke: [.12, .12, .15], lava: [1, .27, .025], ember: [1, .27, .025] };
const OF = { 9: KIND.metal, 10: KIND.gold, 11: KIND.glass, 12: KIND.crystal, 13: KIND.ice, 14: KIND.slime, 16: KIND.energy, 17: KIND.smoke, 18: KIND.energy }, dir = v => 1 + ((v * 15) | 0) % 15;
export const kindOf = cover => OF[cover] || 0;

// Paints one point. c is changed in place. Returns [height, tilt, true where it is dull after all].
const R = [0, 0, false], FIRE = [1, .27, .025];
export function matter(cover, c, x, y, z, big, up, wet) {
  let h = 0, j = 0, k = 1, dull = false;
  if (cover === 9 || cover === 10) {                  // metal: hammered dents, fine brushing, a dark film in the low places
    cells(x * 19, y * 19, z * 19); const d = CELL[0], brush = pn(x * 170, y * 14, z * 14), film = smooth(fbm(x * 8 + 3, y * 8 + 3, z * 8 + 3), .50, .70); j = d > .34 && CELL[2] > .45 ? dir(CELL[2]) : 0; k = (.93 + .10 * brush) * (1 - (cover === 9 ? .32 : .16) * film); h = .0016 * smooth(CELL[1], 0, .25);
  } else if (cover === 11) {                          // glass: clean, with a few bubbles and slow waves
    cells(x * 23, y * 23, z * 23); const b = CELL[0], ring = smooth(b, .05, .08) * (1 - smooth(b, .09, .13)) * (CELL[2] > .72 ? 1 : 0); k = 1 + .5 * ring; const w = pn(x * 7, y * 7, z * 7); j = w > .62 ? dir(pn(x * 3 + 5, y * 3, z * 3)) : 0;
  } else if (cover === 12) {                          // crystal: flat facets with bright edges
    cells(x * 13, y * 13, z * 13); const id = CELL[2], e = 1 - smooth(CELL[1], .015, .06); j = dir(id); k = .62 + .75 * ((id * 7.13) % 1); for (let q = 0; q < 3; q++) c[q] = mix(c[q] * k, .95, .75 * e); k = 1;
  } else if (cover === 13) {                          // ice: clear in places, milky in others, with white cracks inside
    cells(x * 8, y * 8, z * 8); const crack = (1 - smooth(CELL[1], .01, .05)) * smooth(pn(x * 5 + 2, y * 5, z * 5), .35, .55), milk = smooth(fbm(x * 9, y * 9, z * 9), .44, .64) * .6 + .3 * clamp(up); j = dir(CELL[2]); const w = Math.max(crack * .9, milk * .7); c[0] = mix(c[0], .88, w); c[1] = mix(c[1], .95, w); c[2] = mix(c[2], 1, w); h = .002 * milk;
  } else if (cover === 14) {                          // slime: bubbles and slow lumps
    cells(x * 17, y * 17, z * 17); const b = CELL[0], r = .10 + .12 * CELL[2], bub = 1 - smooth(b, r, r + .03), rim = smooth(b, r - .05, r) * bub; k = (1 + .55 * bub - .75 * rim) * (.75 + .5 * big); const w = pn(x * 9, y * 9, z * 9); j = Math.abs(w - .5) > .07 ? dir(pn(x * 5 + 9, y * 5, z * 5)) : 0; h = .002 * w;
  } else if (cover === 16) {                          // energy: bright veins that wander over a glowing body
    const w = pn(x * 5, y * 5, z * 5) * 2.2, v = Math.abs(pn(x * 9 + w, y * 9 + w, z * 9) * 2 - 1), v2 = Math.abs(pn(x * 23 + w, y * 23, z * 23 + w) * 2 - 1), glow = Math.exp(-v * 7), core = Math.exp(-v * 34), fine = Math.exp(-v2 * 26) * (.25 + .75 * glow), hot = Math.min(1, core + .7 * fine); for (let q = 0; q < 3; q++) c[q] = mix(c[q] * (.05 + .85 * glow), Math.min(1, c[q] * .5 + .58), hot);
  } else if (cover === 17) {                          // smoke: the tilt number says how thick it is here
    const w = fbm(x * 7 + big, y * 5, z * 7) * .7 + pn(x * 19, y * 13, z * 19) * .3; j = clamp(((w - .36) * 60) | 0, 0, 15); k = .25 + .9 * w;
  } else if (cover === 18) {                          // lava: black crust, and fire in the cracks between its plates
    const hot = c[0] > .3 && c[0] > 2 * c[2] ? c : FIRE, a = hot[0], b = hot[1], e = hot[2], w = pn(x * 13, y * 13, z * 13) * .9; cells(x * 9 + w, y * 9 + w, z * 9 + w); const gap = CELL[1], id = CELL[2], heat = smooth(fbm(x * 4 + 7, y * 4, z * 4 + 2), .34, .60), open = .018 + .075 * heat, glow = Math.exp(-gap / (open * 1.5)) * (.35 + .65 * heat), core = 1 - smooth(gap, open * .25, open), rough = fbm(x * 40, y * 40, z * 40), rock = (.018 + .040 * rough) * (.7 + .6 * id); dull = core * (.4 + .6 * heat) < .22 && glow < .42; const yellow = core * core * heat; c[0] = rock * 1.10 + a * glow * .9 + .3 * yellow; c[1] = rock * .94 + b * glow * .75 + .52 * yellow; c[2] = rock * .92 + e * glow * .7 + .10 * yellow; h = .007 * smooth(gap, 0, .16) + .002 * rough;
  }
  c[0] *= k; c[1] *= k; c[2] *= k; R[0] = h; R[1] = j; R[2] = dull; return R;
}

// --- the little pictures of a ball, one per stuff ---------------------------------------------------------------------
// Six numbers per point: how much of the surface's own colour comes back (r, g, b), light added on top (white), how
// solid it is, and how much of the creature's shade counts. x to the right, y up, seen from the front.
export const BALL = 64, TILT = [0, .030, .030, .07, .50, .20, .16, 0, 0];
const lamp = (x, y, z, L, a, b) => smooth(x * L[0] + y * L[1] + z * L[2], a, b), KEY = [.45, .66, .60], SIDE = [-.80, .30, .52], G = 1 / 2.2;
export function balls(air = {}) {
  const sky = air.sky || [.80, .90, 1.0], ground = air.ground || [.34, .31, .28], out = [];
  for (let kind = 1; kind <= 8; kind++) {
    const B = new Float32Array(BALL * BALL * 6);
    for (let v = 0, i = 0; v < BALL; v++) for (let u = 0; u < BALL; u++, i += 6) {
      let x = (u + .5) / BALL * 2 - 1, y = 1 - (v + .5) / BALL * 2, l = Math.hypot(x, y); if (l > .999) { x *= .999 / l; y *= .999 / l; l = .999; }
      const z = Math.sqrt(1 - l * l), rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1, e = 1 - z; let m = [1, 1, 1], add = 0, a = 1, shade = .5;
      const world = (h, soft) => { const s = smooth(h, -soft, soft), up = clamp(h), down = clamp(-h); return [0, 1, 2].map(k => mix(ground[k] * (.07 + 1.05 * down * down + .25 * smooth(down, .02, .30)), sky[k] * (1.45 - 1.05 * Math.sqrt(up)), s)); };
      if (kind <= 2) {                                // polished: the horizon is a sharp line, a window and a strip light shine back
        const h = ry + .16 + .09 * Math.sin(rx * 4 + .6), box = (smooth(rx, .14, .30) * (1 - smooth(rx, .52, .70)) * .8 + smooth(rx, -.90, -.80) * (1 - smooth(rx, -.64, -.50)) * .75) * smooth(ry, -.70, -.45); m = world(h, .10).map(q => q + box * (h > 0 ? .35 : .85)); const win = lamp(rx, ry, rz, KEY, .86, .95), bar = lamp(rx, ry, rz, SIDE, .88, .96), rim = smooth(e, .62, .96); m = m.map((q, k) => q * (1 + .7 * rim) + 1.8 * win + 1.0 * bar + .04); add = 120 * win * (kind === 1 ? 1 : .55); if (kind === 2) m = m.map((q, k) => q * [1.12, 1, .82][k] + [.10, .05, .01][k]); shade = .55;
      } else if (kind === 3) {                        // glass: clear in the middle, a thin dark line and a bright rim at the edge, small sharp lights
        const line = smooth(e, .42, .66) * (1 - smooth(e, .74, .88)), rim = smooth(e, .80, .97), win = lamp(rx, ry, rz, KEY, .952, .962) * (Math.abs(rx - .45) < .014 ? 0 : 1), dot = lamp(x, y, z, [-.52, -.55, .65], .972, .985), top = smooth(y, .45, .95) * (1 - line) * .22; m = [1.02, 1.06, 1.06].map(q => mix(q, .16, line * .85) + .5 * rim); add = 255 * win + 90 * dot + 55 * rim; a = clamp(.15 + .12 * smooth(e, .10, .40) + .62 * line + .62 * rim + .95 * win + .4 * dot + top); shade = .12;
      } else if (kind === 4) {                        // crystal: each facet picks light or dark
        const t = .5 + .5 * Math.sin(x * 7 + y * 5) * Math.cos(y * 6 - x * 3), rim = smooth(e, .62, .94); m = [.55, .55, .55].map((q, k) => q + 1.25 * t + .5 * rim + .20 * Math.sin(x * 4 + k * 2.1)); add = 200 * lamp(rx, ry, rz, KEY, .90, .93) + 35 * rim; a = clamp(.30 + .30 * rim + .34 * (1 - t) + .6 * lamp(rx, ry, rz, KEY, .90, .93)); shade = .25;
      } else if (kind === 5) {                        // ice: milky here and there, blue in the depth, small wet lights
        const line = smooth(e, .34, .62) * (1 - smooth(e, .72, .90)), rim = smooth(e, .72, .95), win = lamp(rx, ry, rz, KEY, .935, .955); m = [0, 1, 2].map(k => mix(1.12, [.22, .46, .72][k], line * .85) + .5 * rim); add = 215 * win + 26 * rim; a = clamp(.34 + .30 * line + .45 * rim + .7 * win); shade = .22;
      } else if (kind === 6) {                        // slime: light gathers low inside, thick and dark at the edge
        const glow = Math.exp(-((x + .30) ** 2 + (y + .42) ** 2) * 3.2), thick = smooth(e, .20, .72); m = [0, 1, 2].map(k => mix(.95 + 1.25 * glow, .36, thick)); add = 245 * lamp(rx, ry, rz, KEY, .84, .90) + 90 * lamp(rx, ry, rz, SIDE, .90, .94) + 30 * smooth(e, .82, .97); a = clamp(.66 + .28 * thick + .4 * lamp(rx, ry, rz, KEY, .84, .90)); shade = .45;
      } else if (kind === 7) { const c = z * z; m = [0, 1, 2].map(() => .9 + 1.7 * c + 4 * smooth(e, .55, .95)); add = 6 + 30 * smooth(e, .75, .95); a = 1; shade = 0;                             // energy: light comes from within
      } else { m = [1.25, 1.25, 1.25].map(q => q * (.75 + .35 * y)); a = clamp(z * 1.9 - .30); shade = .5; }          // smoke: no edge at all
      for (let k = 0; k < 3; k++) B[i + k] = Math.pow(Math.max(0, m[k]), G); B[i + 3] = add; B[i + 4] = a; B[i + 5] = shade;
    }
    out[kind] = B;
  }
  return out;
}
