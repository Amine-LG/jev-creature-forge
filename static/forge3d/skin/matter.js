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
const R = [0, 0, false];
// Energy in a warm colour is fire: it is painted as lava. In a cold one it is lightning.
export const warm = c => !!c && c[0] > .12 && c[1] < .66 * c[0] && c[2] < .34 * c[0];
// fine: a creature made since 2.1. Those saved before keep the metal and the light they were born with.
export function matter(cover, c, x, y, z, big, up, wet, fine) {
  let h = 0, j = 0, k = 1, dull = false;
  if (fine && cover === 9) {                          // sheet metal: long straight panels one above the other, a thin seam, a row of rivets along it, brushed and only a little scuffed
    const T = .17, row = Math.floor(y / T), v = y - row * T, side = row & 1 ? x - z : x + z, L = .46, u = side / L + row * .37, col = Math.floor(u), e = (u - col) * L, own = ((row * 7.3 + col * 3.7) % 1 + 1) % 1, seam = Math.min(v, T - v), end = Math.min(e, L - e) * .7;
    const gap = 1 - smooth(Math.min(seam, end), .0025, .0065), a = side / .052, r = Math.hypot((a - Math.round(a)) * .052 * .7, seam - .017), riv = 1 - smooth(r, .0055, .0085), foot = (1 - riv) * (1 - smooth(r, .0085, .013)), brush = pn(x * 14, y * 170, z * 14), film = smooth(fbm(x * 6 + 3, y * 6 + 3, z * 6 + 3), .50, .72), scuff = smooth(pn(x * 22, y * 150, z * 40 + own * 9), .78, .90) * smooth(pn(x * 5, y * 5 + 4, z * 5), .5, .7);
    k = (.92 + .10 * own) * (.94 + .10 * brush) * (1 - .16 * film) * (1 - .62 * gap) * (1 - .28 * foot) * (1 + .16 * riv + .25 * scuff); j = riv > .5 ? 4 : 0; dull = gap > .6; h = .003 * (1 - gap) + .003 * riv;
  } else if (fine && cover === 16) {                  // light: the whole body glows in its own colour, brighter along soft veins. Only a dark one is a night with lightning in it
    const w = pn(x * 5, y * 5, z * 5) * 2.2, v = Math.abs(pn(x * 9 + w, y * 9 + w, z * 9) * 2 - 1), glow = Math.exp(-v * 5), core = Math.exp(-v * 30), low = .30 + .45 * smooth(Math.max(c[0], c[1], c[2]), .15, .75); for (let q = 0; q < 3; q++) c[q] = mix(c[q] * (low + (1 - low) * glow), Math.min(1, c[q] * .55 + .50), core * (1 - .35 * low));
  } else
  if (cover === 9) {                                  // plain metal: big plates with dark seams, rivets beside them, brushing, scuffs down to bright metal and a dull film
    cells(x * 6.5 + 2, y * 6.5, z * 6.5); const seam = CELL[1], own = CELL[2]; cells(x * 27, y * 27, z * 27); const riv = seam > .09 && seam < .24 ? 1 - smooth(CELL[0], .20, .27) : 0, foot = seam > .09 && seam < .24 ? smooth(CELL[0], .20, .27) * (1 - smooth(CELL[0], .30, .38)) : 0;
    const gap = 1 - smooth(seam, .018, .045), brush = pn(x * 170, y * 14, z * 14), film = smooth(fbm(x * 8 + 3, y * 8 + 3, z * 8 + 3), .44, .66), scuff = smooth(pn(x * 22, y * 150, z * 40 + own * 9), .74, .86) * smooth(pn(x * 5, y * 5 + 4, z * 5), .45, .65);
    k = (.80 + .22 * own) * (.90 + .16 * brush) * (1 - .34 * film) * (1 - .80 * gap) * (1 - .45 * foot) * (1 + .30 * riv + .45 * scuff); j = riv > .5 ? 4 : 0; dull = gap > .5; h = .004 * (1 - gap) + .004 * riv;
  } else if (cover === 10) {                  // gold: hammered dents, fine brushing, a dark film in the low places
    cells(x * 19, y * 19, z * 19); const d = CELL[0], brush = pn(x * 170, y * 14, z * 14), film = smooth(fbm(x * 8 + 3, y * 8 + 3, z * 8 + 3), .50, .70); j = d > .34 && CELL[2] > .45 ? dir(CELL[2]) : 0; k = (.93 + .10 * brush) * (1 - .16 * film); h = .0016 * smooth(CELL[1], 0, .25);
  } else if (cover === 11) {                          // glass: clean, with a few bubbles and slow waves
    cells(x * 23, y * 23, z * 23); const b = CELL[0], ring = smooth(b, .05, .08) * (1 - smooth(b, .09, .13)) * (CELL[2] > .72 ? 1 : 0); k = 1 + .5 * ring; const w = pn(x * 7, y * 7, z * 7); j = w > .62 ? dir(pn(x * 3 + 5, y * 3, z * 3)) : 0;
  } else if (cover === 12) {                          // crystal: flat facets with bright edges
    cells(x * 13, y * 13, z * 13); const id = CELL[2], e = 1 - smooth(CELL[1], .015, .06); j = dir(id); k = .62 + .75 * ((id * 7.13) % 1); for (let q = 0; q < 3; q++) c[q] = mix(c[q] * k, .95, .75 * e); k = 1;
  } else if (cover === 13) {                          // ice: clear in places, milky in others, with white cracks inside
    cells(x * 8, y * 8, z * 8); const crack = (1 - smooth(CELL[1], .01, .05)) * smooth(pn(x * 5 + 2, y * 5, z * 5), .35, .55), milk = smooth(fbm(x * 9, y * 9, z * 9), .44, .64) * .6 + .3 * clamp(up); j = dir(CELL[2]); const w = Math.max(crack * .9, milk * .7), deep = (1 - w) * (.45 + .55 * CELL[2]); c[0] *= 1 - .66 * deep; c[1] *= 1 - .34 * deep; c[2] *= 1 - .03 * deep; c[0] = mix(c[0], .88, w); c[1] = mix(c[1], .95, w); c[2] = mix(c[2], 1, w); h = .002 * milk;
  } else if (cover === 14) {                          // slime: bubbles and slow lumps
    cells(x * 17, y * 17, z * 17); const b = CELL[0], r = .10 + .12 * CELL[2], bub = 1 - smooth(b, r, r + .03), rim = smooth(b, r - .05, r) * bub; k = (1 + .55 * bub - .75 * rim) * (.75 + .5 * big); const w = pn(x * 9, y * 9, z * 9); j = Math.abs(w - .5) > .07 ? dir(pn(x * 5 + 9, y * 5, z * 5)) : 0; h = .002 * w;
  } else if (cover === 16) {                          // energy: bright veins that wander over a glowing body
    const w = pn(x * 5, y * 5, z * 5) * 2.2, v = Math.abs(pn(x * 9 + w, y * 9 + w, z * 9) * 2 - 1), v2 = Math.abs(pn(x * 23 + w, y * 23, z * 23 + w) * 2 - 1), glow = Math.exp(-v * 7), core = Math.exp(-v * 34), fine = Math.exp(-v2 * 26) * (.25 + .75 * glow), hot = Math.min(1, core + .7 * fine); for (let q = 0; q < 3; q++) c[q] = mix(c[q] * (.05 + .85 * glow), Math.min(1, c[q] * .5 + .58), hot);
  } else if (cover === 17) {                          // smoke: the tilt number says how thick it is here
    const w = fbm(x * 7 + big, y * 5, z * 7) * .7 + pn(x * 19, y * 13, z * 19) * .3; j = clamp(((w - .36) * 60) | 0, 0, 15); k = .25 + .9 * w;
  } else if (cover === 18) {                          // lava: rough black crust in plates, and fire in the cracks between them, from deep red to yellow
    const w = pn(x * 13, y * 13, z * 13) * .9; cells(x * 8 + w, y * 8 + w, z * 8 + w); const gap = CELL[1], id = CELL[2], low = 1 - smooth(y, .05, .75), heat = clamp(smooth(fbm(x * 4 + 7, y * 4, z * 4 + 2), .36, .62) * .75 + .30 * low - .18 * up), open = .014 + .060 * heat, halo = Math.exp(-gap / (open * 1.3)) * (.30 + .70 * heat), core = 1 - smooth(gap, open * .15, open), t = clamp(.50 * halo + .62 * core * (.35 + .65 * heat)), rough = fbm(x * 40, y * 40, z * 40), rock = (.006 + .026 * rough * rough) * (.6 + .8 * id);
    dull = t < .20; const cold = c[2] > c[0] && Math.max(c[0], c[1], c[2]) > 1.6 * Math.min(c[0], c[1], c[2]), most = Math.max(c[0], c[1], c[2]) || 1, red = smooth(t, .06, .50), orange = smooth(t, .22, .72), yellow = smooth(t, .66, 1); for (let q = 0; q < 3; q++) c[q] = rock * [1.12, .95, .90][q] + (cold ? c[q] / most * (.25 * red + .55 * orange) + .35 * yellow : [.42, .012, .002][q] * red + [.30, .17, .008][q] * orange + [.10, .36, .06][q] * yellow); h = .010 * smooth(gap, 0, .14) + .003 * rough;
  }
  c[0] *= k; c[1] *= k; c[2] *= k; R[0] = h; R[1] = j; R[2] = dull; return R;
}

// Veins of light in a coat that stays what it is. w: how much of them there is here, so they thin out towards the edge. Returns how hot it is.
export function veins(c, glow, x, y, z, w) {
  const b = pn(x * 4, y * 4, z * 4) * 1.6, v = Math.abs(pn(x * 6.5 + b, y * 6.5 + b, z * 6.5) * 2 - 1), u = Math.abs(pn(x * 17 + b, y * 17, z * 17 + b) * 2 - 1), here = w * smooth(pn(x * 3 + 4, y * 3 + 1, z * 3) + .45 * w, .40, .70), core = Math.exp(-v * 24) * here, twig = Math.exp(-u * 28) * Math.exp(-v * 7) * here, halo = Math.exp(-v * 9) * here * .6, hot = Math.min(1, core * 1.2 + .8 * twig);
  for (let q = 0; q < 3; q++) c[q] = mix(mix(c[q] * (1 - .10 * w), glow[q], halo * .8), Math.min(1, glow[q] * .85 + .16), hot); return hot;
}

// --- the little pictures of a ball, one per stuff ---------------------------------------------------------------------
// Six numbers per point: how much of the surface's own colour comes back (r, g, b), light added on top (white), how
// solid it is, and how much of the creature's shade counts. x to the right, y up, seen from the front.
export const BALL = 64, TILT = [0, .030, .030, .07, .50, .20, .16, 0, 0];
const lamp = (x, y, z, L, a, b) => smooth(x * L[0] + y * L[1] + z * L[2], a, b), KEY = [.45, .66, .60], SIDE = [-.80, .30, .52], G = 1 / 2.2;
// only: one stuff. All eight take half a second, and most creatures have none of them.
export function balls(air = {}, only = 0) {
  const sky = air.sky || [.80, .90, 1.0], ground = air.ground || [.34, .31, .28], out = [];
  for (let kind = only || 1; kind <= (only || 8); kind++) {
    const B = new Float32Array(BALL * BALL * 6);
    for (let v = 0, i = 0; v < BALL; v++) for (let u = 0; u < BALL; u++, i += 6) {
      let x = (u + .5) / BALL * 2 - 1, y = 1 - (v + .5) / BALL * 2, l = Math.hypot(x, y); if (l > .999) { x *= .999 / l; y *= .999 / l; l = .999; }
      const z = Math.sqrt(1 - l * l), rx = 2 * z * x, ry = 2 * z * y, rz = 2 * z * z - 1, e = 1 - z; let m = [1, 1, 1], add = 0, a = 1, shade = .5;
      const world = (h, soft) => { const s = smooth(h, -soft, soft), up = clamp(h), down = clamp(-h); return [0, 1, 2].map(k => mix(ground[k] * (.07 + 1.05 * down * down + .25 * smooth(down, .02, .30)), sky[k] * (1.45 - 1.05 * Math.sqrt(up)), s)); };
      if (kind === 1) {                               // plain metal, worked and scuffed: the same sky and ground, but blurred, and two broad soft lights
        const h = ry + .10, win = lamp(rx, ry, rz, KEY, .45, 1), bar = lamp(rx, ry, rz, SIDE, .55, 1), rim = smooth(e, .60, .98); m = world(h, .75).map(q => mix(q, .62, .42) * (1 + .45 * rim) + .75 * win * win + .40 * bar * bar); add = 26 * win * win * win; shade = .75;
      } else if (kind === 2) {                                // polished: the horizon is a sharp line, a window and a strip light shine back
        const h = ry + .16 + .09 * Math.sin(rx * 4 + .6), box = (smooth(rx, .14, .30) * (1 - smooth(rx, .52, .70)) * .8 + smooth(rx, -.90, -.80) * (1 - smooth(rx, -.64, -.50)) * .75) * smooth(ry, -.70, -.45); m = world(h, .10).map(q => q + box * (h > 0 ? .35 : .85)); const win = lamp(rx, ry, rz, KEY, .86, .95), bar = lamp(rx, ry, rz, SIDE, .88, .96), rim = smooth(e, .62, .96); m = m.map((q, k) => q * (1 + .7 * rim) + 1.8 * win + 1.0 * bar + .04); add = 66 * win; m = m.map((q, k) => q * [1.12, 1, .82][k] + [.10, .05, .01][k]); shade = .55;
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
