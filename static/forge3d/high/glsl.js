// Shader pieces of the High picture. three.js does the physics of light; these lines add what an animal needs.
import * as THREE from 'three';
export const NOISE = /* glsl */`
float h11(float p) { p = fract(p * .1031); p *= p + 33.33; return fract(p * (p + p)); }
float h12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 h32(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h13(i), h13(i + vec3(1, 0, 0)), f.x), mix(h13(i + vec3(0, 1, 0)), h13(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h13(i + vec3(0, 0, 1)), h13(i + vec3(1, 0, 1)), f.x), mix(h13(i + vec3(0, 1, 1)), h13(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float vn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
float fb2(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
float fb3(vec3 p) { return vn(p) * .5 + vn(p * 2.03 + 7.1) * .27 + vn(p * 4.1 + 3.7) * .15 + vn(p * 8.3 + 9.) * .08; }
`;
// Where a hair stands above its root at height t: it leaves the skin at an angle, lies down along the groom, sways in the wind and lags behind.
export const HAIR = /* glsl */`
attribute vec4 groom; uniform float shells, unit, time, wind; uniform vec3 lag; varying float vLayer, vFur;
vec3 hairAt(vec3 n, vec3 d, float len, float t) {
  float L = len / unit, lift = mix(.62, .34, smoothstep(.012, .055, L)), sag = smoothstep(.03, .10, L) * .30 * t * t; vec3 dd = normalize(d - n * dot(n, d) + 1e-5);
  vec3 w = vec3(sin(time * 1.7 + position.x * 9. / unit + position.y * 4. / unit), .3 * sin(time * 2.3 + position.z * 7. / unit), cos(time * 1.3 + position.z * 8. / unit)) * wind * .16;
  return len * (n * (lift * t - .30 * lift * t * t) + dd * (.80 * t + .12 * t * t) + (w - lag) * t * t) - vec3(0., sag * len, 0.);
}`;
// One slice through the coat: round hairs that get thinner upwards, gathered into tufts.
export const FUR = /* glsl */`
varying float vLayer, vFur; uniform float cells, unit;
float strand(vec2 uv, out float shade) {
  float fine = vFur < .009 * unit ? 3.4 : vFur < .019 * unit ? 2.1 : 1.; vec2 g = uv * cells * fine, c = floor(g / 6.), cf = h32(c).xy; float pull = smoothstep(.1, 1., vLayer) * .42 / fine; g += ((c + .25 + .5 * cf) * 6. - g) * pull * (.4 + .6 * h12(c + 7.));
  vec2 id = floor(g), f = fract(g) - .5; vec3 r = h32(id); f += (r.xy - .5) * .5; float tall = (.42 + .58 * sqrt(r.z)) * (.75 + .25 * h12(c + 3.)), w = .60 * (1. - pow(clamp(vLayer / tall, 0., 1.), 1.6)) + .06, aa = clamp(fwidth(g.x) + fwidth(g.y), .02, 1.2) * .5; shade = .78 + .44 * r.x * r.y + .10 * (h12(c) - .5);
  return vLayer > tall ? 0. : smoothstep(w + aa, w - aa, length(f)) ;
}`;
const VERTEX = /* glsl */`
#if defined(SKIN) || defined(FURRY)
attribute vec4 wear; attribute float shelter; attribute vec2 lid; varying vec4 vWear; varying float vShelter; uniform vec4 lidAt[12], lidAxis[12]; uniform float blink;
#endif
#ifdef SKIN
attribute vec4 groom; varying float vFur; uniform float unit;
#endif
#ifdef EYE
varying vec3 vBall, vToEye, vSunL; uniform vec3 sunDir;
#endif
#ifndef EYE
varying vec3 vRest, vFlow;
#endif
#ifdef HULL
attribute vec4 hull; varying vec4 vHull;
#endif
attribute float piece; uniform float glowOf[24]; varying float vGlow;
vec3 shut(vec3 p, vec2 l, vec4 at, vec4 ax, float k) { vec3 o = p - at.xyz, a = ax.xyz; float t = l.y * k * ax.w, c = cos(t), s = sin(t); vec3 q = o * c + cross(a, o) * s + a * dot(a, o) * (1. - c); return at.xyz + q * max(1., at.w / max(length(q), 1e-6)); }
`;
const PLACE = /* glsl */`
#include <begin_vertex>
#ifdef EYE
vGlow = glowOf[2];
#else
vGlow = glowOf[int(piece + .5)];
#endif
#ifndef EYE
vRest = position;
#endif
#ifdef HULL
vHull = hull;
#endif
#ifdef EYE
vBall = position; { mat4 back = inverse(modelMatrix); vToEye = (back * vec4(cameraPosition, 1.)).xyz - position; vSunL = normalize((back * vec4(sunDir, 0.)).xyz); }
#endif
#if defined(SKIN) || defined(FURRY)
vWear = wear; vShelter = shelter; vFur = groom.w; if (blink > .001 && lid.x > -.5) { int k = int(lid.x + .5); transformed = shut(transformed, lid, lidAt[k], lidAxis[k], blink); }
vFlow = normalize(normalMatrix * (skinMatrix * vec4(groom.xyz + 1e-5, 0.)).xyz);
#elif !defined(EYE)
vFlow = vec3(0.);
#endif
#ifdef FURRY
vLayer = 1. - (float(gl_InstanceID) + .5) / shells; { float len = min(groom.w, .058 * unit); transformed += hairAt(normalize(normal), groom.xyz, len, vLayer) + normalize(normal) * .0006 * unit; }
#endif
#ifdef LOCKS
{ float t = uv.y; transformed += (vec3(sin(time * 1.7 + position.x * 9. / unit), .2 * sin(time * 2.1 + position.z * 7. / unit), cos(time * 1.3 + position.z * 8. / unit)) * wind * .010 * unit - lag * .05 * unit) * t * t; }
#endif
`;
const FRAGMENT = /* glsl */`
${NOISE}
varying float vGlow; uniform vec3 sunDir, sunColor; uniform float time;
#ifndef EYE
varying vec3 vRest, vFlow;
#endif
#if defined(SKIN) || defined(FURRY)
varying vec4 vWear; varying float vShelter;
#endif
#ifdef SKIN
varying float vFur; uniform float unit; uniform sampler2D tKind; int stuff = 0;
#endif
#ifdef HULL
// Paint on a machine: worn off along the edges, a few scratches, dust that gathers low down. Everything fades out before it would flicker.
varying vec4 vHull; uniform float unit; uniform vec3 lampColour; uniform float rust; vec4 rub = vec4(0.); float lampOn = 0., rusty = 0.;
void rubbed() {
  vec3 p = vRest / unit; float px = length(fwidth(p)), close = 1. - smoothstep(.0012, .0050, px); float big = vn(p * 46.) * .6 + vn(p * 118.) * .4, fine_ = vn(p * 420.);
  lampOn = step(1.5, vHull.w); float edge = vHull.w * (1. - lampOn); rub.x = smoothstep(.40, .56, edge * (.35 + .9 * big) + .20 * (fine_ - .5) * close) * step(.04, edge);          // bare metal shows
  vec3 q = p * vec3(150., 900., 150.); q.xz += p.y * 60.; float line = smoothstep(.90, .985, vn(q)) * smoothstep(.55, .75, vn(p * 30. + 4.)); rub.y = line * close * (1. - lampOn); rub.z = (vn(p * 22.) - .5) + .5 * (vn(p * 240.) - .5) * close; rub.w = smoothstep(.10, .0, p.y) * (.35 + .65 * vn(p * 60.));
  if (rust > 0. && vHull.z + vHull.y > .02) rusty = rust * (1. - lampOn) * smoothstep(.62 - .22 * rust, .74 - .20 * rust, vn(p * 9.) * .55 + vn(p * 27.) * .28 + vn(p * 90.) * .17 + edge * .25);          // what was left out in the rain
}
#endif
#ifdef HIDE
// Small scales between the painted ones, drawn at whatever size the eye comes close to. They fade out before they would flicker.
uniform float hide;
vec2 pebble(vec3 p) { vec3 b = floor(p), f = p - b; float one = 9., two = 9.; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) for (int k = -1; k < 2; k++) { vec3 o = vec3(i, j, k), r = vec3(h13(b + o), h13(b + o + 17.3), h13(b + o + 41.7)); float d = length(o + .15 + .7 * r - f); if (d < one) { two = one; one = d; } else if (d < two) two = d; } return vec2(two - one, one); }
float grainy(vec3 p) { return smoothstep(0., .34, pebble(p).x) + .30 * vn(p * 3.1); }
#endif
#ifdef PORES
// A person's skin: fine pits that show only from close by and fade out before they would flicker.
float pores() { vec3 p = vRest / unit * 2300.; float near = 1. - smoothstep(.45, 1.3, max(length(dFdx(p)), length(dFdy(p)))); return near < .01 ? 0. : near * (smoothstep(.45, .85, vn(p)) * .65 + smoothstep(.5, .9, vn(p * 2.1 + 7.)) * .35); }
#endif
#ifdef SKIN
vec2 fine() {
#ifdef HIDE
  vec3 p = vRest / unit * hide * 2.3, px = dFdx(p), py = dFdy(p); float near = 1. - smoothstep(.25, .7, max(length(px), length(py))); if (near < .01) return vec2(0.);
  float h = grainy(p); return vec2(grainy(p + px) - h, grainy(p + py) - h) * near * unit * .0011 * smoothstep(.4, .6, vWear.x);
#else
  return vec2(0.);
#endif
}
#endif
#ifdef EYE
varying vec3 vBall, vToEye, vSunL; uniform vec3 iris, white; uniform vec2 pupil; uniform float irisSize; uniform vec4 made; vec3 inner = vec3(0.);
vec3 eyeColour() {
  vec3 N = normalize(vBall), V = normalize(vToEye), R = refract(-V, N, 1. / 1.336); float rim = sqrt(max(.05, 1. - irisSize * irisSize)) - .04, lid = .30 + .70 * smoothstep(.78, .02, N.y); vec2 q = N.xy; if (N.z > rim) q += R.xy * (N.z - rim) / max(-R.z, .25);
  float e = N.z > .0 ? length(q) / irisSize : 9., an = atan(q.y, q.x), warp = vn2(vec2(an * 3., e * 4.)) * .5; float fib = vn2(vec2(an * 26. + warp * 3., e * 3.2)) * .6 + vn2(vec2(an * 61. + warp * 5., e * 5.)) * .4; float ring = smoothstep(.10, .0, abs(e - .52 - .05 * warp)) * .35, crypt = smoothstep(.62, .80, vn2(vec2(an * 9., e * 6. + 3.))) * smoothstep(.35, .6, e) * .35;
  float edge = smoothstep(.70, 1., e), core = smoothstep(.92, 1.06, length(q / irisSize / pupil)), outer = smoothstep(.97, 1.05, e); vec2 sl = normalize(vSunL.xy + 1e-4); float caustic = smoothstep(.1, 1., dot(normalize(q + 1e-4), -sl)) * smoothstep(1., .55, e) * smoothstep(.2, .6, e);
  float pale = max(iris.r, max(iris.g, iris.b)); vec3 hue = iris * min(1., .34 / max(pale, 1e-3));      // a pale eye is a bright colour, not a lamp
  // Layers of an iris: warm and pale round the pupil, cooler and deeper outside, threads between them, a dark rim.
  float in_ = smoothstep(.85, .30, e), thread = pow(fib, 1.6); vec3 layer = hue * mix(vec3(.66, .84, .80), vec3(1.30, 1.04, .62), in_);
  vec3 g = layer * (.50 + 1.75 * thread + .60 * in_ + ring - crypt * 1.2 + 1.2 * caustic); g = mix(g, hue * .07, edge * edge); g = mix(vec3(.0012), g, core); vec3 w = white * (.55 + .12 * vn2(q * 14.)); g = mix(g, w, outer); { float top = max(g.r, max(g.g, g.b)); if (top > .25) g *= (.25 + .27 * (1. - exp((.25 - top) / .27))) / top; }
  if (made.w > .5) { g = made.rgb * mix(.12, 1., core) * (made.w > 1.5 ? 1. : .8 + .4 * fib); if (made.w > 1.5) inner += made.rgb * 3. * core; } return g * lid;
}
#endif
#ifdef MOSS
#define SOFT_LIGHT .55
#endif
`;
const COLOUR = /* glsl */`
#include <map_fragment>
#ifdef SKIN
#ifdef KINDS
{ float k = texture2D(tKind, vMapUv).r * 255.; stuff = k > 254. ? 0 : int(k + .5) / 16; }
#ifdef SEE
if (!(stuff >= 3 && stuff != 7)) discard;
#else
if (stuff >= 3 && stuff != 7) discard;
#endif
#endif
{ float under = smoothstep(.004, .022, vFur / unit); diffuseColor.rgb *= mix(1., .62, under); }
#ifdef PORES
{ vec3 p = vRest / unit; float blood = vn(p * 34.) * .6 + vn(p * 90.) * .4 - .5; diffuseColor.rgb *= (1. - .085 * pores() + .07 * (vn(p * 420.) - .5)) * vec3(1. + .14 * blood, 1. - .24 * blood, 1. - .24 * blood); }          // never one flat colour: blood shines through here more, there less
#endif
#ifdef SEE
vec3 deep = diffuseColor.rgb; diffuseColor.rgb = mix(vec3(1.), pow(max(deep, 1e-3), vec3(stuff == 6 ? .8 : .55)), stuff == 6 ? .92 : .42);      // glass is nearly clear, slime is its colour through and through
#endif
#endif
#ifdef EYE
diffuseColor.rgb = eyeColour();
#endif
#ifdef HULL
rubbed(); if (vHull.y < .5) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .29, .28), rub.x * .85); diffuseColor.rgb *= 1. + .05 * rub.z; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .55, rub.y * .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .15, .10), rub.w * .22); }
if (rusty > 0.) { vec3 p = vRest / unit; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.13, .042, .016), vec3(.40, .15, .045), vn(p * 60.) * .6 + vn(p * 210.) * .4) / max(vColor.rgb, vec3(.004)), rusty); }          // the paint is multiplied in later, and rust has none
#endif
#ifdef FILM
{ float vein = 1. - smoothstep(.10, .42, dot(diffuseColor.rgb, vec3(.3333))); diffuseColor.a = mix(.26, .96, vein); }      // an insect's wing: clear film between dark veins
#endif
#ifdef FURRY
{ // Hair stays off the dark wet places: nose, lips and the rims of the eyes are much darker than what is round them.
  const vec3 E = vec3(.3, .6, .1); float here = dot(textureLod(map, vMapUv, 2.).rgb, E), round_ = dot(textureLod(map, vMapUv, 5.5).rgb, E), bare = (1. - smoothstep(.16, .42, here / max(round_, 1e-3))) * (1. - smoothstep(.02, .05, vFur / unit)); if (vLayer > 1.02 - bare) discard;
  float shade; float a = strand(vMapUv, shade);
#ifdef CURLS
  // Wool: the hairs stand together in small round curls with dark gaps between them.
  { vec3 p = vRest / unit * 64.; p += .55 * vec3(vn(p * 1.7), vn(p * 1.7 + 5.), vn(p * 1.7 + 9.)); vec3 b = floor(p), f = p - b; float one = 9., two = 9.; for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) for (int k = -1; k < 2; k++) { vec3 o = vec3(i, j, k); float d = length(o + .15 + .7 * vec3(h13(b + o), h13(b + o + 17.3), h13(b + o + 41.7)) - f); if (d < one) { two = one; one = d; } else if (d < two) two = d; }
    float curl = 1. - smoothstep(.10, .80, one), ring = .5 + .5 * sin(one * 17. + 4. * vn(p * 1.3)); if (vLayer > .45 + .60 * curl) discard; a = max(a, step(vLayer, .25 + .45 * curl)); shade = mix(.80, 1.10, curl) * (.93 + .10 * ring); }
#endif
  if (a < .10) discard; diffuseColor.a = a; diffuseColor.rgb *= shade * mix(.34, 1.30, pow(vLayer, .8)); diffuseColor.rgb /= max(1., max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) / .95); }          // a tip brighter than white would lose its red first and turn green
#endif
#ifdef MOSS
diffuseColor.rgb *= .8 + .5 * h12(gl_FragCoord.xy * .0 + floor(vRest.xz * 300.));
#endif
`;
const ROUGH = /* glsl */`
#include <roughnessmap_fragment>
#ifdef SKIN
roughnessFactor = vWear.x;
#ifdef PORES
roughnessFactor = mix(roughnessFactor, .74, .62 * smoothstep(.3, .5, vWear.x)) + .12 * (vn(vRest / unit * 150.) - .5) + .2 * pores();          // powdery cheeks, not a doll's
#endif
if (stuff == 1) roughnessFactor = .46; if (stuff == 2) roughnessFactor = .19; if (stuff == 7) roughnessFactor = .6;
#ifdef SEE
roughnessFactor = roughness;
#endif
#endif
#ifdef HULL
roughnessFactor = clamp(vHull.x + .10 * rub.z + .25 * rub.y + .22 * rub.w - (vHull.y < .5 ? .10 * rub.x : 0.), .08, 1.); roughnessFactor = mix(roughnessFactor, .92, rusty);
#endif
`;
const METAL = /* glsl */`
#include <metalnessmap_fragment>
#ifdef SKIN
if (stuff == 1 || stuff == 2) metalnessFactor = stuff == 2 ? 1. : .55;      // worn metal also scatters light: in a bare place a mirror would only be dark
if (stuff == 7) { float hot = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); float pale = 1. - smoothstep(.12, .45, (hot - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) / max(hot, 1e-3));          // a white ghost only shimmers: as bright as lava it would have no face
  totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * mix(2.2 + 9. * hot * hot, .30, pale) * (.88 + .12 * sin(time * 1.9 + vRest.y * 9.)); diffuseColor.rgb *= mix(.05, .62, pale); }
#endif
#ifdef HULL
metalnessFactor = (vHull.y < .5 ? mix(vHull.y, .85, rub.x) : 1.) * (1. - rusty); totalEmissiveRadiance += lampOn * lampColour * 1.1;
#endif
#ifdef FIRE
totalEmissiveRadiance += diffuseColor.rgb * diffuseColor.rgb * 7.; diffuseColor.rgb *= .05;
#endif
#ifdef EYE
totalEmissiveRadiance += diffuseColor.rgb * .38 + inner;
#endif
`;
const PHYSICAL = /* glsl */`
#include <lights_physical_fragment>
#if defined(HULL) && defined(USE_CLEARCOAT)
material.clearcoat = vHull.z * (1. - rub.x) * (1. - .6 * rub.w) * (1. - rusty); material.clearcoatRoughness = .07 + .10 * (rub.z + .5) + .3 * rub.y;
#endif
#if defined(SKIN) && defined(USE_CLEARCOAT)
#ifndef SEE
material.clearcoat = stuff > 0 ? (stuff == 7 ? 0. : .5) : vWear.y; material.clearcoatRoughness = mix(.34, .12, vWear.y);
#endif
#endif
`;
// Coloured glass is clear where the eye looks straight through and deep in colour along its rim, where the way through it is long.
const THROUGH = /* glsl */`
#include <transmission_fragment>
#if defined(SEE) && defined(SKIN) && defined(USE_TRANSMISSION)
if (stuff != 6) { vec3 tint = pow(max(attenuationColor / max(max(attenuationColor.r, max(attenuationColor.g, attenuationColor.b)), 1e-3), vec3(.03)), vec3(.6)); float rim = pow(1. - clamp(dot(geometryNormal, geometryViewDir), 0., 1.), 1.5); totalDiffuse *= mix(mix(vec3(1.15), tint, .30), tint * .55, clamp(rim * 1.5, 0., 1.)); }
#endif
`;
const FINISH = /* glsl */`
#if (defined(SKIN) || defined(FURRY)) && defined(USE_MAP)
#define AROUND textureLod(map, vMapUv, 5.5).rgb
#else
#define AROUND diffuseColor.rgb
#endif
#include <aomap_fragment>
#if NUM_DIR_LIGHTS > 0
{
  vec3 L = directionalLights[0].direction, Vv = geometryViewDir; float nl = dot(geometryNormal, L), nv = clamp(dot(geometryNormal, Vv), 0., 1.); vec3 sunC = directionalLights[0].color;
#if defined(SKIN) || defined(FURRY)
  float sh = mix(.42, 1., vShelter); reflectedLight.indirectDiffuse *= sh; reflectedLight.indirectSpecular *= sh * sh * (vShelter < .5 ? vShelter * 2. : 1.);
#endif
#if defined(HULL) || defined(WINDOW)
  // Lacquer and polished steel glint without turning into lamps.
  reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(.2));
#ifdef USE_CLEARCOAT
  clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(.2));
#endif
#endif
#if defined(SKIN) && !defined(SEE)
  // A wet back glints; it does not turn into a lamp.
  if (stuff != 1 && stuff != 2) { reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(.8));
#ifdef USE_CLEARCOAT
    clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(.8));
#endif
  }
  // Dull skin, moss and bark keep their own colour: hardly any white shine on them.
  if (stuff == 0) { float sky = smoothstep(.25, .85, vShelter); reflectedLight.indirectSpecular *= sky; reflectedLight.directSpecular *= .15 + .85 * sky;          // nothing shines into a mouth or a deep fold
#ifdef USE_CLEARCOAT
    clearcoatSpecularIndirect *= sky; clearcoatSpecularDirect *= .15 + .85 * sky;
#endif
  }
  if (stuff == 0) { float dull = smoothstep(.45, .85, roughnessFactor); reflectedLight.indirectSpecular *= 1. - .85 * dull; reflectedLight.directSpecular *= 1. - .65 * dull; }
  // Light that enters the skin and comes out again: redder, and round the edge of the shadow.
  if (stuff == 0) { float wrap = max(0., (nl + .42) / 1.42) - max(0., nl), lit = .35 + .65 * vShelter; reflectedLight.directDiffuse += material.diffuseContribution * vec3(1.15, .48, .30) * sunC * wrap * wrap * 1.6 * vWear.w * lit; }
#endif
#ifdef SEE
  // Clear things gather light along their edges and lose none inside.
  { float edge = pow(1. - nv, 2.5); reflectedLight.indirectSpecular += ((stuff == 6 ? .5 * diffuseColor.rgb : vec3(.16, .19, .21)) + .30 * diffuseColor.rgb) * edge * (stuff == 6 ? 1.25 : .7) + diffuseColor.rgb * (stuff == 6 ? .05 : .015); reflectedLight.directSpecular *= 1.3; }
#endif
#ifdef FURRY
  { vec3 T = normalize(vFlow + geometryNormal * .35 + vec3(h12(floor(vMapUv * cells)) - .5) * .30), H = normalize(L + Vv); float a = dot(T, H), s = sqrt(max(0., 1. - a * a)), lum = dot(reflectedLight.directDiffuse, vec3(.33)); reflectedLight.directSpecular *= .2; reflectedLight.directSpecular += (pow(s, 70.) * .05 + pow(s, 14.) * .55 * diffuseColor.rgb) * lum * 1.15 * vLayer; reflectedLight.indirectSpecular *= .3;
    float rim = pow(1. - nv, 3.); reflectedLight.indirectDiffuse *= 1. + 1.3 * rim * vLayer; reflectedLight.directDiffuse += diffuseColor.rgb * sunC * pow(max(0., dot(-Vv, L)), 3.) * rim * .8; }
#endif
#ifdef LOCKS
  { vec3 T = normalize(cross(geometryNormal, vec3(.3, 1., .2))); reflectedLight.directSpecular *= .5; reflectedLight.indirectSpecular *= diffuseColor.rgb * 1.5; reflectedLight.indirectDiffuse *= 1. + .7 * pow(1. - nv, 3.); }      // hair mirrors no sky: what it throws back has its own colour
#endif
#ifdef VANE
  { float sheen = pow(1. - nv, 2.); reflectedLight.indirectSpecular += diffuseColor.rgb * (.5 + .5 * cos(6.28 * (vec3(0., .33, .67) + nv * 1.3))) * sheen * .12; }
#endif
#ifdef THIN
  { float back = max(0., -nl); reflectedLight.directDiffuse += material.diffuseContribution * sunC * back * .75; }
#endif
#ifdef MOSS
  reflectedLight.directSpecular *= .25; reflectedLight.indirectSpecular *= .15; reflectedLight.directDiffuse += material.diffuseContribution * sunC * max(0., .45 - .45 * nl) * .30;
#endif
  // White hair in full sun keeps its hairs: the more light it throws back, the less each bit more adds.
#ifdef CLOTH
  reflectedLight.directSpecular *= .35; reflectedLight.indirectSpecular *= .4; reflectedLight.indirectDiffuse *= 1. + .35 * pow(1. - nv, 3.);          // woven threads scatter the light and are a little brighter along the edge
#endif
#if (defined(SKIN) || defined(FURRY) || defined(LOCKS) || defined(CLOTH)) && !defined(SEE)
#if defined(SKIN)
  if (stuff == 0)
#endif
  { vec3 all = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular; float hi = max(all.r, max(all.g, all.b)), over = max(0., hi - .55), k = (hi - over + over / (1. + 1.15 * over)) / max(hi, 1e-4); reflectedLight.directDiffuse *= k; reflectedLight.indirectDiffuse *= k; reflectedLight.directSpecular *= k; }
#endif
  // What is dark takes a rim of light from the sky, or a black head on a black body is one shape (soft.js does the same).
#ifndef LOCKS
  float seen = 1.;
#if defined(SKIN) || defined(FURRY)
  seen = smoothstep(.30, .75, vShelter);          // but not in a mouth or a deep fold, where no sky is
#endif
  totalEmissiveRadiance += seen * vec3(.50, .60, .74) * (1. - smoothstep(.012, .14, dot(AROUND, vec3(.2126, .7152, .0722)))) * pow(1. - clamp(nv, 0., 1.), 3.) * .34;
#endif
  totalEmissiveRadiance += vec3(1., .52, .20) * vGlow * (.10 + .55 * pow(1. - nv, 2.)) ;
}
#endif
`;
// Shadows that are sharp where the foot touches and soft far from what throws them.
export const SHADOW = /* glsl */`
  float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
    shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias; if (shadowCoord.x < 0. || shadowCoord.x > 1. || shadowCoord.y < 0. || shadowCoord.y > 1. || shadowCoord.z > 1.) return 1.;
    vec2 texel = 1. / shadowMapSize; float phi = interleavedGradientNoise(gl_FragCoord.xy) * PI2, far = 0.; for (int k = 0; k < 3; k++) { float off = .012 + .055 * float(k * k); for (int j = 0; j < 4; j++) far += 1. - texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(j, 4, phi) * texel * shadowRadius * 2.2, shadowCoord.z - off)); }
    float r = shadowRadius * mix(.35, 3.2, clamp(far / 12., 0., 1.)), s = 0.; for (int j = 0; j < 14; j++) s += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(j, 14, phi) * texel * r, shadowCoord.z)); vec2 rim = abs(shadowCoord.xy - .5); return mix(1., s / 14., shadowIntensity * (1. - smoothstep(.44, .5, max(rim.x, rim.y))));      // shadows run out softly where the map ends
  }
`;
const pars = THREE.ShaderChunk.shadowmap_pars_fragment, from = pars.indexOf('float getShadow('), to = pars.indexOf('#elif defined( SHADOWMAP_TYPE_VSM )'); const SOFT = from > 0 && to > from ? pars.slice(0, from) + SHADOW + pars.slice(to) : pars;
export const soften = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', SOFT); };
const once = (s, a, b) => s.includes(a) ? s.replace(a, () => b) : s;
// Puts the pieces into one of three's own materials.
export function dressed(material, { name, uniforms, defines = {}, vertex = '', fragment = '' }) {
  material.defines = { ...material.defines, ...defines }; material.customProgramCacheKey = () => name + JSON.stringify(defines);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms); const locks = defines.LOCKS ? 'uniform float time, wind, unit; uniform vec3 lag;\n' : ''; let v = shader.vertexShader, f = shader.fragmentShader; v = once(v, '#include <common>', '#include <common>\n' + VERTEX + vertex + locks); v = once(v, '#include <begin_vertex>', PLACE);
    f = once(f, '#include <common>', '#include <common>\n' + FRAGMENT + fragment); f = once(f, '#include <map_fragment>', COLOUR); f = once(f, '#include <roughnessmap_fragment>', ROUGH); f = once(f, '#include <metalnessmap_fragment>', METAL); f = once(f, '#include <lights_physical_fragment>', PHYSICAL); f = once(f, '#include <aomap_fragment>', FINISH); if (defines.SEE) f = once(f, '#include <transmission_fragment>', THROUGH);
    f = once(f, '#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', defines.LOCKS ? '1.0' : 'gl_FrontFacing ? 1.0 : - 1.0')); if (defines.SKIN) f = once(f, '#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('dHdxy_fwd()', '(dHdxy_fwd() * vWear.z + fine())'));
    if (defines.SKIN) f = once(f, '#include <clearcoat_normal_fragment_begin>', '#ifdef USE_CLEARCOAT\nvec3 clearcoatNormal = normalize(mix(nonPerturbedNormal, normal, .55));\n#endif'); if (defines.FURRY || defines.LOCKS) f = once(f, '#include <alphatest_fragment>', defines.LOCKS ? 'if (diffuseColor.a < .22) discard; diffuseColor.a = smoothstep(.12, .62, diffuseColor.a);' : ''); shader.vertexShader = v; shader.fragmentShader = f; soften(shader);
  }; return material;
}
