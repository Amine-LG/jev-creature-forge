import * as THREE from 'three';
// Coat patterns, evaluated per hair in the animal's rest space so they stretch with the body.
export const PATTERNS = { none: 0, stripes: 1, zebra: 2, rosettes: 3, rosettes_dot: 3, clouds: 3, spots: 4, soft_spots: 4, tabby: 5, thin_stripes: 5, faint_stripes: 5, brindle: 5, leg_stripes: 5, wild_dog: 6, white_spots: 7, patches: 8, giraffe: 9 };
export const PATTERN = /* glsl */`
uniform int patternKind; uniform vec3 patternInk; uniform float patternSize; uniform vec4 scarA[6], scarB[6]; uniform float scarAmount;
float ph(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
vec3 ph3(vec3 p) { return vec3(ph(p), ph(p + 17.3), ph(p + 41.7)); }
uniform highp sampler3D tNoise; float pn(vec3 p) { return textureLod(tNoise, p / 32., 0.).r; }
// nearest and second nearest cell point: x = distance, y = gap to the next cell, z = cell random
vec3 cells(vec3 p) { vec3 b = floor(p - .5), best = vec3(9.); float second = 9.; for (int k = 0; k < 8; k++) { vec3 c = b + vec3(k & 1, (k >> 1) & 1, k >> 2), q = c + .5 + (ph3(c) - .5) * .62; float d = length(p - q); if (d < best.x) { second = best.x; best = vec3(d, 0., ph(c + 3.1)); } else second = min(second, d); } best.y = second - best.x; return best; }
// rest: position, geo: distance from the nose along the skin, m: how strongly this region carries the pattern
vec3 patterned(vec3 col, vec3 rest, float geo, float m) {
  float tone = pn(rest * 7. / patternSize) - .5, fine = pn(rest * vec3(46., 30., 46.) / patternSize) - .5; col *= 1. + .26 * tone + .20 * fine; col = mix(col, col * vec3(1.07, .98, .88), clamp(tone * 1.6, 0., 1.));
  if (patternKind == 0 || m < .01) return col;
  vec3 p = vec3(abs(rest.x) + .013 * sin(rest.y * 31.), rest.yz) / patternSize, s = vec3(rest.x, rest.yz) / patternSize; float g = geo / patternSize, ink = 0.;
  if (patternKind == 1 || patternKind == 5) { float wob = pn(s * vec3(5., 3.2, 5.)) + .5 * pn(s * 13.), k = patternKind == 5 ? 1.7 : 1.; float w = sin(6.2832 * (g * 13.5 * k + 1.25 * wob)), cut = .30 + 2.1 * (pn(s * vec3(8., 4., 13.) + 7.) - .47) + .35 * (1. - m); ink = smoothstep(cut, cut + .22, w); if (patternKind == 5) ink *= .55; }
  else if (patternKind == 2) { float w = sin(6.2832 * (g * 9.5 + .55 * pn(s * vec3(3., 2.4, 3.)))); ink = smoothstep(-.02, .16, w); }
  else if (patternKind == 3) { float f = mix(26., 15.5, m); vec3 c = cells(s * f + .35 * pn(s * 20.)); float ring = smoothstep(.17, .23, c.x) * (1. - smoothstep(.33, .40, c.x)) * smoothstep(.28, .42, pn(s * f * 2.3 + c.z * 9.)), dot_ = 1. - smoothstep(.24, .31, c.x), big = smoothstep(.55, .8, m); ink = mix(dot_, ring, big); col = mix(col, col * vec3(.70, .58, .46), big * (1. - smoothstep(.2, .3, c.x))); }
  else if (patternKind == 4) { vec3 c = cells(s * 27.); ink = 1. - smoothstep(.20 + .10 * c.z, .27 + .10 * c.z, c.x); }
  else if (patternKind == 7) { vec3 c = cells(s * vec3(17., 17., 15.)); ink = 1. - smoothstep(.15, .23, c.x); }
  else if (patternKind == 6) { float a = pn(s * 6.5) + .35 * pn(s * 15.), b = pn(s * 5.5 + 11.) + .35 * pn(s * 14. + 5.); col = mix(col, vec3(.40, .20, .07), smoothstep(.72, .78, a)); return mix(col, vec3(.82, .76, .66), smoothstep(.86, .91, b) * m); }
  else if (patternKind == 8) { ink = smoothstep(.60, .64, pn(s * 3.1 + 2.) + .22 * pn(s * 9.)); }
  else if (patternKind == 9) { vec3 c = cells(s * 7.5 + .25 * pn(s * 9.)); ink = smoothstep(.05, .13, c.y); }
  return mix(col, patternInk * (.75 + .5 * pn(s * 90.)), ink * smoothstep(0., .35, m));
}
float scarred(vec3 rest) { if (scarAmount <= 0.) return 0.; float s = 0.; for (int i = 0; i < 6; i++) { vec3 a = scarA[i].xyz, ab = scarB[i].xyz - a; if (dot(ab, ab) < 1e-6) continue; float t = clamp(dot(rest - a, ab) / dot(ab, ab), 0., 1.); float w = scarA[i].w * (.35 + .65 * sin(3.1416 * clamp(t, .04, .96))) * (.8 + .5 * pn(rest * 240.)); s = max(s, 1. - smoothstep(w * .7, w * 1.25, length(rest - a - ab * t))); } return s * scarAmount; }
`;
// How strongly each region carries a pattern; muzzle, belly and feet usually fade out.
const BASE = { saddle: 1, flank: 1, nape: .9, ruff: .8, leg_upper: .7, leg_lower: .55, tail: .9, tail_tip: 1, forehead: .5, cheek: .45, belly: .28, throat: .2, paw: .15, eyering: .1, ear_out: 0 };
const REACH = {
  zebra: { belly: .55, leg_lower: 1, leg_upper: 1, paw: .8, cheek: 1, forehead: 1, ruff: 1, nape: 1, throat: 1, bridge: .8, eyering: .8, muzzle: 0, tail_tip: 0 }, tabby: { leg_lower: .8 }, leg_stripes: { saddle: 0, flank: 0, nape: 0, ruff: 0, leg_upper: 1, leg_lower: .9, tail: 0, tail_tip: 0, forehead: 0, cheek: 0, belly: 0, throat: 0 },
  white_spots: { nape: .3, ruff: .15, leg_upper: .3, leg_lower: 0, tail: 0, tail_tip: 0, forehead: 0, cheek: 0, belly: 0, throat: 0, paw: 0 }, giraffe: { leg_lower: .4, forehead: .3, cheek: .3, nape: 1, ruff: 1, throat: 1, leg_upper: 1 },
  patches: { leg_lower: .3, forehead: .8, cheek: .8, belly: .6 }, wild_dog: { forehead: 0, cheek: 0, belly: 1, leg_lower: 1, leg_upper: 1, throat: .5 },
};
export const patternAmount = (kind, region) => ({ ...BASE, ...REACH[kind] })[region] ?? 0;

let noise;
export function noiseTexture() {                    // one tiling value-noise block replaces many hashes per pixel
  if (noise) return noise; const n = 32, d = new Uint8Array(n * n * n); let s = 12345; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s >>> 24; }
  noise = new THREE.Data3DTexture(d, n, n, n); noise.format = THREE.RedFormat; noise.type = THREE.UnsignedByteType; noise.minFilter = noise.magFilter = THREE.LinearFilter; noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping; noise.unpackAlignment = 1; noise.needsUpdate = true; return noise;
}
