// Parts that join the body at anatomy sockets: horns, antlers, wings and a stinger tail.
// Horns grow as real ones do (a growing ellipse swept along a logarithmic spiral, ringed by yearly growth);
// wings are laid out as wings are: primaries on the hand, secondaries on the forearm, coverts over both.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LIGHT } from './glsl.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HEAD = 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;\n';
const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const KIND = { horn: 0, feather: 1, membrane: 2, leather: 3, shell: 4 };

class Builder {
  constructor() { this.p = []; this.n = []; this.d = []; this.i = []; }
  get count() { return this.p.length / 3; }
  sweep(points, radius, kind, { sides = 14, id = 0, relief = () => 1, up = V(0, 0, 1) } = {}) {
    // parallel-transported frames, no twisting artefacts
    const start = this.count, N = points.length, T = points.map((_, k) => points[Math.min(N - 1, k + 1)].clone().sub(points[Math.max(0, k - 1)]).normalize()); let a = up.clone().addScaledVector(T[0], -up.dot(T[0])).normalize();
    for (let k = 0; k < N; k++) { if (k) a.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(T[k - 1], T[k])); const b = T[k].clone().cross(a), [ra, rb] = radius(k / (N - 1));
      for (let j = 0; j <= sides; j++) { const t = j / sides * Math.PI * 2, m = relief(k / (N - 1), t), q = points[k].clone().addScaledVector(a, Math.cos(t) * ra * m).addScaledVector(b, Math.sin(t) * rb * m); this.p.push(q.x, q.y, q.z); this.n.push(0, 0, 0); this.d.push(j / sides * 2 - 1, k / (N - 1), id, KIND[kind]); if (k && j) { const w = sides + 1, x = start + k * w + j; this.i.push(x - w - 1, x - w, x - 1, x - w, x, x - 1); } } }
  }
  sheet(rows, kind, id = 0) {                      // rows of points -> smooth surface; u across, t along
    const start = this.count, R = rows.length, C = rows[0].length; rows.forEach((row, r) => row.forEach((q, c) => { this.p.push(q.x, q.y, q.z); this.n.push(0, 0, 0); this.d.push(c / (C - 1) * 2 - 1, r / (R - 1), id, KIND[kind]); if (r && c) { const x = start + r * C + c; this.i.push(x - C - 1, x - C, x - 1, x - C, x, x - 1); } }));
  }
  feather(root, dir, normal, length, width, id, camber = .12, bend = .1) {
    const side = dir.clone().cross(normal).normalize(), rows = [], S = 9;
    for (let k = 0; k <= S; k++) { const t = k / S, w = width * Math.pow(Math.sin(Math.PI * Math.min(1, .10 + .62 * t + .28 * t * t)), .55) * (t > .86 ? Math.sqrt(Math.max(0, 1 - ((t - .86) / .14) ** 2)) * .98 + .02 : 1) * Math.min(1, .25 + t * 5), mid = root.clone().addScaledVector(dir, length * t).addScaledVector(normal, -length * bend * t * t); rows.push([-1, -.45, 0, .45, 1].map(u => mid.clone().addScaledVector(side, u * w * (u < 0 ? .72 : 1.1)).addScaledVector(normal, -Math.abs(u) * Math.abs(u) * width * camber))); }
    this.sheet(rows, 'feather', id);
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('data', new THREE.Float32BufferAttribute(this.d, 4)); g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}

// start direction, bend axis, total turn, length, base radii, sideways drift, rings (count, depth), profile
const HORNS = {
  ibex: { d: [.16, .96, .10], axis: [-1, .10, 0], turn: 2.3, len: .80, r: [.034, .025], rings: [15, .13], power: .75 },
  curved: { d: [.30, .92, .05], axis: [-1, .2, .1], turn: 1.5, len: .42, r: [.028, .025], rings: [9, .05], power: .8 },
  spiral: { d: [.42, .62, -.55], axis: [-.93, .12, -.34], turn: 5.6, len: .95, r: [.046, .036], drift: .17, rings: [34, .055], power: .7 },
  spiral_long: { d: [.32, .86, -.40], helix: [.055, 2.4], len: .95, r: [.030, .024], rings: [0, 0], ridge: 1, power: .7 },
  straight_long: { d: [.13, .82, -.56], axis: [-1, 0, 0], turn: .12, len: .92, r: [.020, .019], rings: [24, .10], fade: .55, power: .65 },
  lyre: { d: [.30, .72, -.62], axis: [.55, .1, .6], turn: 1.1, back: 1, len: .60, r: [.020, .018], rings: [18, .13], fade: .8, power: .7 },
  ringed: { d: [.13, .92, -.36], axis: [-1, 0, 0], turn: .35, back: 1, len: .36, r: [.016, .015], rings: [16, .13], fade: .85, power: .7 },
  short: { d: [.92, .30, 0], axis: [0, 0, 1], turn: 1.35, len: .27, r: [.040, .036], rings: [6, .03], power: .85 },
  cow: { d: [.95, .20, .08], axis: [-.35, .1, .9], turn: 1.25, len: .42, r: [.034, .031], rings: [7, .03], power: .8 },
  prong: { d: [.18, .97, .02], axis: [-1, 0, .1], turn: .55, len: .34, r: [.028, .013], rings: [0, 0], power: .55, fork: 1 },
  nubs: { d: [.18, .94, -.24], axis: [-1, 0, 0], turn: .1, len: .15, r: [.020, .020], rings: [0, 0], power: .12 },
  pincers: { d: [.55, .25, .80], axis: [0, -1, 0], turn: 1.5, len: .44, r: [.028, .022], rings: [0, 0], power: .7 },
};
function horn(b, kind) {
  const H = HORNS[kind] || HORNS.curved, N = 96, d = V(...H.d).normalize(), axis = V(...(H.axis || [1, 0, 0])).normalize(), pts = [], at = V(); const side = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), other = d.clone().cross(side);
  for (let k = 0; k <= N; k++) { const t = k / N; if (H.helix) { const a = t * H.helix[1] * Math.PI * 2, r = H.helix[0] * Math.min(1, t * 5) * (1 - .45 * t); pts.push(d.clone().multiplyScalar(H.len * t).addScaledVector(side, (Math.cos(a) - 1) * -r + t * .16).addScaledVector(other, Math.sin(a) * r)); continue; } pts.push(at.clone()); const f = H.back ? Math.sin(t * Math.PI * 1.25) * .8 : Math.pow(t, H.turn > 3 ? .82 : 1.1), q = d.clone().applyAxisAngle(axis, H.turn * f); at.addScaledVector(q, H.len / N * (H.turn > 3 ? 1.35 - .9 * t : 1)); if (H.drift) at.x += H.drift / N; }
  const [n, depth] = H.rings, fade = H.fade || .92; b.sweep(pts, t => { const r = Math.pow(1 - t, H.power) + .02; return [H.r[0] * r, H.r[1] * r]; }, 'horn', { sides: 18, relief: (t, a) => { let m = 1; if (n && t < fade) { const w = (t * n * (1 + .5 * t)) % 1, knob = kind === 'ibex' ? .45 + .55 * Math.max(0, Math.cos(a)) : 1; m += depth * knob * (Math.pow(Math.sin(w * Math.PI), 1.4) - .4) * (1 - t / fade * .7); } if (H.ridge) m += .22 * Math.pow(Math.max(0, Math.cos(a)), 6); return m; } });
  if (H.fork) b.sweep([0, .3, .6, 1].map(t => pts[Math.round(N * .42)].clone().add(V(.01, .045 * t, .085 * t))), t => [.014 * (1 - t) + .002, .009 * (1 - t) + .002], 'horn', { sides: 10 });
}

function featherWing(b, spread, R) {
  // Wing lies in a plane: x outward, y up, feathers hang back and down; normal faces outward/back.
  const elbow = V(.20, .16, -.10), wrist = V(.44, .38, .04), tip = V(.60, .34, -.02), n = V(.10, .16, 1).normalize(), arm = [V(), elbow, wrist, tip];
  const lerp = t => { const k = Math.min(2, Math.floor(t * 3)); return arm[k].clone().lerp(arm[k + 1], t * 3 - k); };
  const row = (from, to, count, length, width, lift, angle, id0, bend = .10) => { for (let i = 0; i < count; i++) { const s = count > 1 ? i / (count - 1) : 0, t = from + (to - from) * s, a = angle(s) + (R() - .5) * .05, dir = V(Math.sin(a), -Math.cos(a), -.10); for (const face of [1, -1]) if (face > 0 || lift < .012) b.feather(lerp(t).addScaledVector(n, lift * face + (i % 2) * .0012), dir.clone().normalize(), n.clone(), length(s) * (.95 + .1 * R()), width * (.92 + .16 * R()), id0 + R() * .9, .10, bend); } };
  row(.70, 1, 10, s => .50 + .17 * Math.sin(s * Math.PI * .85), .028, 0, s => -.12 + 1.75 * Math.pow(s, .9), 0, .06); row(.10, .70, 14, s => .34 + .13 * s, .034, .001, s => -.28 + .16 * s, 1);
  row(.68, 1, 11, s => .27, .027, .006, s => -.10 + 1.55 * s, 2); row(.06, .68, 16, () => .215, .030, .007, s => -.26 + .16 * s, 2);
  row(.02, .99, 30, () => .135, .025, .011, s => -.25 + 1.2 * Math.max(0, s - .6) * 2, 3); row(0, .99, 36, () => .085, .021, .015, s => -.2 + 1.1 * Math.max(0, s - .6) * 2, 4); row(0, .98, 40, () => .055, .017, .019, s => -.2 + 1.1 * Math.max(0, s - .6) * 2, 5);
  b.sweep([0, .1, .2, .33, .45, .56, .66, .8, .92, 1].map(lerp), t => [.032 * (1 - t * .75), .022 * (1 - t * .7)], 'feather', { sides: 10, id: 6 });
}
function insectWing(b) {
  for (const [len, wide, tilt, back, id] of [[.74, .15, .62, -.06, 0], [.52, .16, .30, -.20, 1]]) { const rows = [], S = 26; for (let k = 0; k <= S; k++) { const t = k / S, front = .20 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** .6 * .35, rear = Math.sin(Math.PI * Math.pow(t, .72) * .985 + .02) ** .75; rows.push(Array.from({ length: 11 }, (_, c) => { const u = c / 10, z = front * wide * 1.6 - u * (front * wide * 1.6 + rear * wide * 1.25), x = len * t; return V(x * Math.cos(tilt), x * Math.sin(tilt) + .012 * Math.sin(u * 16) * (1 - t) + .03 * t * t, z + back * (1 + 1.4 * t)); })); } b.sheet(rows, 'membrane', id); }
}
function batWing(b) {
  const S = V(), E = V(.22, .24, -.10), W = V(.40, .50, .06), tips = [V(.92, .56, -.10), V(.80, .12, -.28), V(.54, -.12, -.34), V(.22, -.16, -.30)], hip = V(.02, -.12, -.42);
  const bone = (a, c, r, sag = .03) => { const pts = Array.from({ length: 14 }, (_, k) => a.clone().lerp(c, k / 13).add(V(0, sag * Math.sin(k / 13 * Math.PI), 0))); b.sweep(pts, t => [r * (1 - .7 * t) * (1 + .5 * Math.exp(-((t) ** 2) * 160)), r * (1 - .7 * t)], 'shell', { sides: 10, id: .4 }); return pts; };
  bone(S, E, .024); bone(E, W, .018); const F = tips.map(t => bone(W, t, .010, .05)), rays = [...F, Array.from({ length: 14 }, (_, k) => W.clone().lerp(E, Math.min(1, k / 7)).lerp(hip, Math.max(0, (k - 6) / 7)))];
  for (let f = 0; f < rays.length - 1; f++) { const rows = []; for (let k = 0; k < 14; k++) rows.push(Array.from({ length: 9 }, (_, c) => { const u = c / 8, q = rays[f][k].clone().lerp(rays[f + 1][k], u), pull = Math.sin(u * Math.PI); q.lerp(W, pull * .17 * (k / 13) ** 2); q.z -= pull * .035 * (k / 13); return q; })); b.sheet(rows, 'leather', f); }
}
function stingerTail(b) {
  // Five growing segments and a bulb with a hollow barb, arched over the back like a real metasoma.
  let at = V(0, 0, 0), a = -.55; const lens = [.10, .12, .13, .15, .19], wide = [.044, .043, .041, .038, .035];
  lens.forEach((L, k) => { const pts = [], bend = .52; for (let j = 0; j <= 16; j++) { const t = j / 16, q = a + bend * t; pts.push(at.clone()); at = at.clone().add(V(0, Math.sin(q + .9) * L / 16, -Math.cos(q + .9) * L / 16)); } a += bend; b.sweep(pts, t => { const m = (.66 + .42 * Math.sin(Math.PI * (.10 + .80 * t)) ** .7) * (t < .06 ? .8 : t > .95 ? .86 : 1); return [wide[k] * m * .92, wide[k] * m]; }, 'shell', { sides: 20, id: k, relief: (t, q) => 1 + .07 * Math.pow(Math.abs(Math.cos(q * 2)), 10) + (Math.abs(Math.cos(q * 2)) > .95 ? .03 * Math.sin(t * 60) : 0), up: V(1, 0, 0) }); });
  const bulb = [], spike = []; for (let j = 0; j <= 18; j++) { bulb.push(at.clone()); a += .035; at = at.clone().add(V(0, Math.sin(a + .9) * .0070, -Math.cos(a + .9) * .0070)); } b.sweep(bulb, t => { const m = Math.sin(Math.PI * (.12 + .80 * t)) ** .8; return [.040 * m, .038 * m]; }, 'shell', { sides: 20, id: 5, up: V(1, 0, 0) });
  for (let j = 0; j <= 18; j++) { spike.push(at.clone()); a += .085; at = at.clone().add(V(0, Math.sin(a + .9) * .0068, -Math.cos(a + .9) * .0068)); } b.sweep(spike, t => [.0135 * (1 - t) ** .8 + .0006, .0135 * (1 - t) ** .8 + .0006], 'horn', { sides: 12, up: V(1, 0, 0) });
}

const loader = new GLTFLoader(); let antler;
async function antlerGeometry() {
  antler ??= loader.loadAsync('/static/assets3d/parts/antler.glb').then(g => { let m; g.scene.traverse(o => { if (o.isMesh) m = o; }); const q = m.geometry, n = q.attributes.position.count, d = new Float32Array(n * 4); q.computeBoundingBox(); const h = q.boundingBox.max.y; for (let i = 0; i < n; i++) d.set([0, Math.min(1, Math.max(0, q.attributes.position.getY(i) / h)), 0, 0], i * 4); q.setAttribute('data', new THREE.BufferAttribute(d, 4)); return q; });
  return antler;
}

const VERT = `in vec3 position, normal; in vec4 data; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float mirror; out vec3 vP, vN, vO; out vec4 vD; void main() { vec4 q = modelMatrix * vec4(position, 1.); vP = q.xyz; vN = normalize(mat3(modelMatrix) * normal); vO = position; vD = data; gl_Position = projectionMatrix * viewMatrix * q; }`;
const FRAG = `in vec3 vP, vN, vO; in vec4 vD; uniform vec3 cameraPosition, mainColor, tipColor, glassTint; uniform vec4 glass; uniform float gloss, bar; ${LIGHT} layout(location=0) out vec4 o;
float vn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float r = 0.; for (int k = 0; k < 8; k++) { vec3 c = vec3(k & 1, (k >> 1) & 1, k >> 2), w = mix(1. - f, f, c); r += w.x * w.y * w.z * hash12((i + c).xy + (i + c).z * 17.13); } return r; }
void main() { vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float vis = sunVisible(vP + N * .006, .002), t = vD.y; int kind = int(vD.w + .5); vec3 col = mainColor; float alpha = 1., rough = .5, thin = 0.;
  if (kind == 0) { float g = vn(vO * vec3(260., 40., 260.)); col = mix(mainColor, tipColor, smoothstep(.55, 1., t)) * (.72 + .5 * g); N = normalize(N + (vec3(vn(vO * 180.), vn(vO * 180. + 9.), vn(vO * 180. + 21.)) - .5) * .28 * (1. - gloss)); rough = mix(.62, .28, max(gloss, t * .6)); col *= mix(.55, 1., smoothstep(0., .12, t)); }
  else if (kind == 1) { float u = vD.x, layer = floor(vD.z), r = fract(vD.z); float barb = .5 + .5 * sin((t * 190. + abs(u) * 26.) * 2.); float split = smoothstep(.93, .97, vn(vec3(t * 16. + r * 40., u > 0. ? 3. : 9., r * 70.))) * smoothstep(.35, .9, abs(u)); if (split > .5) discard; col = mix(mainColor, tipColor, layer < 1.5 ? smoothstep(.25, .85, t) : .75 * smoothstep(.70, .98, t)); col *= (.82 + .3 * r) * (.86 + .14 * barb); if (bar > 0. && layer < 1.5) col *= 1. - bar * .45 * smoothstep(.1, .5, sin(t * 26. + r * 2.)); col = mix(col, col * 1.7 + .02, (1. - smoothstep(.02, .055, abs(u))) * .7 * (1. - .7 * t)); col *= mix(.62, 1., smoothstep(0., .30, t)); N = normalize(N + vec3(0., (barb - .5) * .12, 0.)); rough = .55; thin = .35; }
  else if (kind == 2) { float u = vD.x * .5 + .5; vec2 q = vec2(t * 9. + u * 1.6, u * 6.5); vec2 c = floor(q); float d1 = 9., d2 = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = c + vec2(i, j), h = g + .5 + (vec2(hash12(g + 3.), hash12(g + 11.)) - .5) * .8; float d = distance(q, h); if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d); }
    float vein = 1. - smoothstep(.02, .09, d2 - d1); float longv = 0.; for (int k = 0; k < 5; k++) { float y = .04 + .2 * float(k) * (.35 + .65 * smoothstep(0., .5, t)); longv = max(longv, 1. - smoothstep(.006, .02, abs(u - y))); } vein = max(vein * .8, longv); vein = max(vein, 1. - smoothstep(.0, .025, min(u, 1. - u)));
    float film = dot(N, V); vec3 iri = .5 + .5 * cos(6.283 * (vec3(1., 1.15, 1.35) * (1.1 * film + .5 * t + .2 * u)) + vec3(0., 1.6, 3.4)); col = mix(mainColor * .9 + iri * .10, mainColor * .16, vein); alpha = mix(.34, .95, vein) + .35 * pow(1. - film, 3.); rough = .22; thin = .7; }
  else if (kind == 3) { float g = vn(vO * 34.), w = vn(vec3(vD.x * 5., t * 60., vD.z)); col = mainColor * (.65 + .5 * g) * (.85 + .3 * w); N = normalize(N + (vec3(w, g, vn(vO * 90.)) - .5) * .35); rough = .5; thin = .45; }
  else { float g = vn(vO * 90.); col = mix(mainColor, tipColor, .3 * smoothstep(.75, 1., t)) * (.75 + .45 * g); col *= mix(.45, 1., smoothstep(0., .10, t)) * mix(.6, 1., smoothstep(1., .92, t)); N = normalize(N + (vec3(g, vn(vO * 90. + 7.), vn(vO * 90. + 19.)) - .5) * .18); rough = .30; }
  if (glass.x > 0. && kind != 2) { vec3 a = refract(-V, N, 1. / 1.35); float nv = clamp(dot(N, V), 0., 1.), F = .04 + .96 * pow(1. - nv, 5.); vec3 H = normalize(sunDir + V), tint = kind == 1 || kind == 3 ? mainColor * 2.2 + .15 : glassTint; o = vec4(env(a, 1.) * pow(clamp(tint, .02, 1.), vec3(.35 + 1.5 * nv)) * .9 + env(reflect(-V, N), .5) * F * 1.4 + sunColor * vis * pow(max(0., dot(N, H)), 500.) * 6. + sunColor * tint * pow(max(0., dot(-N, sunDir)), 2.) * .3, mix(glass.y, 1., clamp(F * 2. + (1. - nv) * .6, 0., 1.))); return; }
  vec3 c = wetLight(col, N, V, rough, vis, .85); c += col * thin * (sunColor * vis * max(0., dot(-N, sunDir)) + .4 * ambient(-N)); o = vec4(spot(c, vP), clamp(alpha, 0., 1.)); }`;

const heads0 = F => { const b = F.bones[F.boneIndex.head]; return b ? b.head.clone().lerp(b.tail, .35).add(V(.03 * F.unit, .07 * F.unit, 0)) : V(0, F.height, 0); };
export class Parts {
  constructor(creature) { this.creature = creature; this.group = new THREE.Group(); this.items = []; creature.group.add(this.group); }
  clear() { for (const i of this.items) { this.group.remove(i.mesh); if (!i.shared) i.mesh.geometry.dispose(); i.mesh.material.dispose(); } this.items = []; }
  anchor(point) {                                 // nearest skin vertex on the animal's left, so the part follows every body shape
    const p = this.creature.family.base; let best = 0, bd = 9; for (let i = 0; i < p.length; i += 3) { const d = (p[i] - point.x) ** 2 + (p[i + 1] - point.y) ** 2 + (p[i + 2] - point.z) ** 2; if (d < bd) { bd = d; best = i; } } return best;
  }
  add(geometry, name, bone, socket, scale, colors, { sink = 0, pose = () => null, shared = false, both = true, gloss = .2, bar = 0 } = {}) {
    const C = this.creature, i = this.anchor(socket);
    for (const side of both ? [1, -1] : [1]) {
      const m = C.material(VERT, FRAG, { side: THREE.DoubleSide, uniforms: { mainColor: { value: new THREE.Color(...colors.main) }, tipColor: { value: new THREE.Color(...(colors.tip || colors.main)) }, gloss: { value: gloss }, bar: { value: bar } } });
      m.transparent = name === 'wings' && geometry.userData.thin || C.uniforms.glass.value.x > 0; m.alphaToCoverage = false; const mesh = new THREE.Mesh(geometry, m); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.userData.part = name; this.group.add(mesh); this.items.push({ mesh, name, bone: C.family.boneIndex[bone], i, side, scale, sink, pose, shared, middle: !both, socket });
    }
  }
  async set(parts) {
    this.clear(); const C = this.creature, F = C.family, U = F.unit, h = F.sockets.horn || heads0(F); this.casters = null;
    if (parts?.horns) {
      const H = parts.horns, s = H.scale * U / 1.6; let g, shared = false;
      if (H.kind === 'antlers') { g = await antlerGeometry(); shared = true; } else { const b = new Builder(); if (H.kind === 'crown') { for (const [x, z, l] of [[0, 0, 1], [.03, -.05, .9], [.045, -.11, .75], [.05, -.17, .6]]) b.sweep([0, .25, .5, .75, 1].map(t => V(x + .03 * t, .16 * l * t, z - .07 * t * t * l)), t => [.016 * (1 - t) + .001, .016 * (1 - t) + .001], 'horn', { sides: 10 }); } else horn(b, H.kind); g = b.build(); }
      this.add(g, 'horns', 'head', h, s, H, { sink: .012 * U, shared, gloss: H.gloss ?? .2 });
    }
    const heads = Object.fromEntries(F.bones.map(b => [b.name, b.head]));
    if (parts?.wings) {
      const W = parts.wings, b = new Builder(); if (W.kind === 'insect') insectWing(b); else if (W.kind === 'bat') batWing(b); else featherWing(b, W.spread, rng(11)); const g = b.build(); g.userData.thin = W.kind === 'insect';
      const k = heads['scapula.L'], at = V(k.x * .8, k.y * 1.04, k.z - .06 * U); this.add(g, 'wings', 'chest', at, W.scale * U * 1.15, W, { sink: .01 * U, gloss: .3, bar: W.bar || 0, pose: (t, side) => W.kind === 'insect' ? [-.15 + .05 * Math.sin(t * 1.3), -.35, .05 + .06 * Math.sin(t * 2.1) + (Math.sin(t * .7) > .93 ? .12 * Math.sin(t * 60) : 0)] : [.10 + .02 * Math.sin(t * .8), -.62 + .05 * Math.sin(t * .6), .16 + .06 * Math.sin(t * .9)] });
    }
    if (parts?.whiskers) {
      const b = new Builder(), R = rng(5), p = F.base, nr = F.normal0, k = F.regionNames.indexOf('muzzle'), w = F.regions[k >> 2], tip = heads.head.clone().lerp(F.bones[F.boneIndex.head].tail, 1), pool = [];
      for (let i = 0; i < F.count; i++) if (p[i * 3] > .012 * U && w[i * 4 + (k & 3)] > .4 && nr[i * 3] > .55 && p[i * 3 + 2] > tip.z - .075 * U && p[i * 3 + 2] < tip.z - .012 * U) pool.push(i);
      for (let j = 0; j < 20 && pool.length; j++) { const i = pool[Math.floor(R() * pool.length)], a = V().fromArray(p, i * 3).sub(heads.head), L = parts.whiskers.length * U * (.055 + .075 * R()), d = V(1, -.05 + .35 * (R() - .5), -.15 - .55 * R()).normalize(), pts = []; for (let s = 0; s <= 10; s++) { const t = s / 10; pts.push(a.clone().addScaledVector(d, L * t).add(V(0, -.22 * L * t * t, -.16 * L * t * t))); } b.sweep(pts, t => [.00062 * U * (1 - .75 * t), .00062 * U * (1 - .75 * t)], 'shell', { sides: 4 }); }
      if (pool.length) { this.add(b.build(), 'whiskers', 'head', heads.head, 1, parts.whiskers); for (const i of this.items) if (i.name === 'whiskers') i.rigid = true; }
    }
    if (parts?.tail) { const b = new Builder(); stingerTail(b); this.add(b.build(), 'tail', 'pelvis', heads.tail1.clone().add(V(0, 0, 0)), parts.tail.scale * U * 1.35, parts.tail, { both: false, gloss: .7, pose: t => [.04 * Math.sin(t * .9), .07 * Math.sin(t * .53), .03 * Math.sin(t * .7)] }); }
  }
  update(matrices, t) {
    const C = this.creature, p = C.shape.pos, n = C.shape.normal, base = C.family.base, o = V(), nn = V(), M = new THREE.Matrix4();
    for (const k of this.items) {
      o.set(p[k.i] - base[k.i] + k.socket.x, p[k.i + 1] - base[k.i + 1] + k.socket.y, p[k.i + 2] - base[k.i + 2] + k.socket.z); if (k.middle) o.x = 0; nn.fromArray(n, k.i); if (!k.middle && k.name === 'horns') { o.fromArray(p, k.i); } if (k.rigid) o.copy(C.shape.heads[k.bone]); else o.addScaledVector(nn, -k.sink); const e = k.pose(t, k.side) || [0, 0, 0];
      M.makeRotationFromEuler(new THREE.Euler(e[0], e[1], e[2], 'YXZ')); const g = k.scale * (k.rigid ? 1 : Math.max(.001, this.growth ?? 1)); M.scale(V(g, g, g)); M.setPosition(o); if (k.side < 0) M.premultiply(new THREE.Matrix4().makeScale(-1, 1, 1));
      k.mesh.matrix.multiplyMatrices(matrices[k.bone], M); k.mesh.matrixWorldNeedsUpdate = true;
    }
  }
}
export const PART_SHADOW = [`in vec3 position; uniform mat4 shadowView, modelMatrix; void main() { gl_Position = shadowView * modelMatrix * vec4(position, 1.); }`, `out vec4 o; void main() { o = vec4(1.); }`];
