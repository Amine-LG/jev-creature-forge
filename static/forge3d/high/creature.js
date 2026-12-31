// One creature for the graphics card: the same mesh, bones, painted skin, hair and eyes as in Light and Medium, dressed in
// real materials. Skin, layered fur, guard hair, wings and horns, and eyes with a cornea. Everything moves on the card.
import * as THREE from 'three';
import { FUR, HAIR, NOISE, dressed } from './glsl.js';
import { PART_NAMES } from '../skin/coat.js';
import { drawFace, mood } from '../machine/face.js';
const V = THREE.Vector3, SEE = new Set([3, 4, 5, 6, 8]), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// How each covering answers to light: roughness, lacquer on top, depth of the relief, light that goes through the skin.
const WEAR = { 0: [.92, 0, .5, .15], 1: [.52, .06, 1, .9], 2: [.30, .55, 1, .8], 3: [.36, .45, 1.5, .25], 4: [.93, 0, 2.2, 0], 5: [.26, .95, 1.1, .15], 7: [.95, 0, 2.2, 0], 8: [.62, .05, .7, .35], 9: [.3, 0, 1, 0] };
const HIDE = [.74, 0, 1.5, .10];          // dry thick skin
// The bones as the card wants them; written straight from the movement, so there is no second skeleton to keep in step.
class Pose extends THREE.Skeleton {
  constructor(n) { super([], []); const side = Math.ceil(Math.sqrt(n * 4) / 4) * 4; this.n = n; this.boneMatrices = new Float32Array(side * side * 4); this.boneTexture = new THREE.DataTexture(this.boneMatrices, side, side, THREE.RGBAFormat, THREE.FloatType); this.rest(); }
  rest() { const B = this.boneMatrices; for (let i = 0; i < this.n; i++) for (let k = 0; k < 16; k++) B[i * 16 + k] = k % 5 ? 0 : 1; this.boneTexture.needsUpdate = true; }
  set(M) { const B = this.boneMatrices; for (let i = 0, o = 0, m = 0; i < this.n; i++, o += 16, m += 12) { B[o] = M[m]; B[o + 1] = M[m + 4]; B[o + 2] = M[m + 8]; B[o + 4] = M[m + 1]; B[o + 5] = M[m + 5]; B[o + 6] = M[m + 9]; B[o + 8] = M[m + 2]; B[o + 9] = M[m + 6]; B[o + 10] = M[m + 10]; B[o + 12] = M[m + 3]; B[o + 13] = M[m + 7]; B[o + 14] = M[m + 11]; } this.boneTexture.needsUpdate = true; }
  update() { /* set() has done it */ }
}
const attr = (a, n, unit = false) => new THREE.BufferAttribute(a, n, unit);
function geometry(e) { const g = new THREE.BufferGeometry(); g.setAttribute('position', attr(e.pos, 3)); g.setAttribute('normal', attr(e.normal, 3)); if (e.uv) g.setAttribute('uv', attr(e.uv, 2)); if (e.color) g.setAttribute('color', attr(e.color, 3)); g.setAttribute('skinIndex', attr(e.joints instanceof Uint16Array ? e.joints : Uint16Array.from(e.joints), 4)); g.setAttribute('skinWeight', attr(whole(e.weights), 4)); g.setIndex(attr(e.tri, 1)); return g; }
// Weights that do not quite add up to one would shrink the skin towards the ground.
function whole(W) { const o = new Float32Array(W.length); for (let i = 0; i < W.length; i += 4) { const s = W[i] + W[i + 1] + W[i + 2] + W[i + 3]; if (s > 0) for (let k = 0; k < 4; k++) o[i + k] = W[i + k] / s; else o[i] = 1; } return o; }
function image(data, w, h, format, srgb, near = false) { const t = new THREE.DataTexture(data, w, h, format, THREE.UnsignedByteType); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.magFilter = near ? THREE.NearestFilter : THREE.LinearFilter; t.minFilter = near ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter; t.generateMipmaps = !near; t.anisotropy = near ? 1 : 8; t.needsUpdate = true; return t; }

// Hair is thin, but what stands behind it is skin: the picture stays closed there.
const COVER = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneMinusDstAlphaFactor, blendDstAlpha: THREE.OneFactor };
export class Creature {
  // air: uniforms shared with the place (time, wind, sun, its colour, what glows).
  constructor(model, ph, air, { shells = 24 } = {}) {
    Object.assign(this, { model, ph, air }); this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.pose = new Pose(model.bones.length); this.trash = []; const U = this.unit = model.unit || 1, box = model.box; this.middle = new V(...box.min.map((v, k) => (v + box.max[k]) / 2)); this.reach = Math.hypot(...box.min.map((v, k) => box.max[k] - v)) / 2;
    this.mine = { lag: { value: new V() }, shown: { value: 1 }, blink: { value: 0 }, lidAt: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, lidAxis: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, unit: { value: U }, shells: { value: shells } };
    if (model.skin.hull) { this.plates(model); return; }
    this.hide = ph.state?.scales > 80 ? ph.state.scales : ph.state?.hide || 0; const thick = !!ph.state?.hide; const s = model.skin, D = s.deep, n = s.pos.length / 3, map = model.map, size = map.size; this.map = image(new Uint8Array(map.color.buffer, map.color.byteOffset, map.color.length), size, size, THREE.RGBAFormat, true); this.kind = map.kind ? image(map.kind, size, size, THREE.RedFormat, false, true) : null; this.relief = map.relief ? image(map.relief, size, size, THREE.RedFormat, false) : null; this.trash.push(this.map, this.kind, this.relief);
    const g = this.skinGeometry = geometry(s), wear = new Float32Array(n * 4), sheltered = new Float32Array(n), wet = ph.state?.wet || 0; for (let i = 0; i < n; i++) { const c = D?.cover[i] ?? 1, w = (c === 3 || c === 1 && thick) && this.hide ? HIDE : WEAR[c] || WEAR[1], m = Math.max(clamp((D?.moist[i] || 0) * 1.2), wet * .8), cl = D?.claw[i] || 0, inner = cl < -.1 && cl > -.6 ? smooth(.1, .24, -cl) : 0, claw = inner ? 0 : clamp(Math.abs(cl) * 1.6), nail = c === 4 || c === 7 ? 0 : claw; wear[i * 4] = mix(mix(w[0], .20, m), .34, nail); wear[i * 4 + 1] = Math.max(mix(w[1], .9, m), nail * .6); wear[i * 4 + 2] = w[2] * (1 - .8 * nail); wear[i * 4 + 3] = w[3] * (1 - nail); if (inner) { wear[i * 4] = mix(wear[i * 4], .34, inner); wear[i * 4 + 1] = mix(wear[i * 4 + 1], .55, inner); wear[i * 4 + 3] = mix(wear[i * 4 + 3], .6, inner); } sheltered[i] = clamp(D?.ao[i] ?? 1); }
    g.setAttribute('wear', attr(wear, 4)); g.setAttribute('shelter', attr(sheltered, 1)); g.setAttribute('lid', attr(this.lids(s), 2)); g.setAttribute('piece', attr(Float32Array.from(s.part || new Uint8Array(n)), 1)); g.setAttribute('groom', attr(D?.groom || new Float32Array(n * 4), 4));
    // The skin is drawn once for what is solid and once for what you can see through.
    const [solid, clear] = this.sorted(s, map), bump = this.relief ? map.rise * U : 0; if (solid.length) this.skin = this.add(this.part(g, solid), this.skinMaterial(bump, false), { shadow: true }); if (clear.length) this.glass = this.add(this.part(g, clear), this.skinMaterial(bump, true, this.clearKind(map)), { shadow: true, see: true });
    if (D) this.fur(g, s, D, shells); if (model.hair) this.hair(model.hair, model.hairMap); for (const e of model.extras || []) if (e.tri.length) this.extra(e); this.eyes = (model.eyes || []).map((e, i) => this.eye(e, i)); this.stats = { corners: n };
  }
  // --- machines -------------------------------------------------------------------------------------------------------------
  // Hard pieces with a paint of their own: how rough, how much metal and how much lacquer is written on every corner. The face is a small picture behind glass.
  plates(model) {
    const s = model.skin, n = s.pos.length / 3, g = this.skinGeometry = geometry(s); g.setAttribute('color', attr(s.color, 3)); g.setAttribute('hull', attr(s.hull, 4)); g.setAttribute('piece', attr(Float32Array.from(s.part), 1)); this.lamp = { value: new THREE.Color(...(model.machine?.glow || [1, .62, .22])) };
    this.skin = this.add(g, dressed(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .5, metalness: 0, clearcoat: 1, clearcoatRoughness: .10, side: THREE.FrontSide, envMapIntensity: 1.15 }), { name: 'hull', uniforms: this.uniforms({ lampColour: this.lamp, rust: { value: model.machine?.rust || 0 } }), defines: { HULL: 1 } }), { shadow: true }); this.eyes = [];
    for (const e of model.extras || []) if (e.tri.length) { if (e.name === 'screen') this.window(e); else if (!e.live) this.extra(e); } this.stats = { corners: n };
  }
  window(e) {
    const c = document.createElement('canvas'); c.height = 598; c.width = Math.round(598 * (this.model.machine?.ratio || 768 / 598)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const g = geometry({ ...e, color: null }); g.setAttribute('piece', attr(new Float32Array(e.pos.length / 3).fill(2), 1));
    const mesh = this.add(g, dressed(new THREE.MeshPhysicalMaterial({ color: 0x020203, roughness: .30, metalness: 0, specularIntensity: .5, clearcoat: .55, clearcoatRoughness: .04, envMapIntensity: .45, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 2 }), { name: 'window', uniforms: this.uniforms(), defines: { WINDOW: 1 } }), { shadow: true }); this.trash.push(t); this.screen = { c, g: c.getContext('2d'), t, mesh, was: '' };
  }
  // face: the name of an expression, { from, to, k } between two of them, the numbers of one (machine/face.js), or { draw(ctx, w, h) } for any picture. doing: { walk, run, dance }, for when nobody says.
  show({ look, lids, face, doing }) {
    const S = this.screen, time = this.air.time.value, f = face ?? this.model.machine?.face ?? mood(this.model.manner || this.ph.manner, doing), key = f?.draw ? '' : JSON.stringify([f, look && [look.x, look.y, look.tx, look.ty].map(v => Math.round((v || 0) * 250)), Math.round((lids || 0) * 40)]) + (/calculating|panic|sleep|battery/.test(JSON.stringify(f)) || f?.work || f?.shake || f?.sleep ? Math.round(time * 60) : ''); if (key && key === S.was) return; S.was = key; drawFace(S.g, S.c.width, S.c.height, f, { look, lids, time, colour: this.model.machine?.glow, form: this.model.machine?.form }); S.t.needsUpdate = true;
  }
  part(g, index) { const q = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) q.setAttribute(k, a); q.setIndex(attr(index, 1)); return q; }
  add(g, material, { shadow = false, see = false } = {}) { const m = new THREE.SkinnedMesh(g, material); m.bindMode = THREE.DetachedBindMode; m.bind(this.pose, new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(this.middle.clone(), this.reach * 1.6); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = !see; m.matrixAutoUpdate = false; this.group.add(m); this.trash.push(g, material); return m; }
  uniforms(extra = {}) { return { ...this.air, ...this.mine, ...extra }; }
  // Which triangles are glass, ice, slime or smoke, and which are not. A triangle on the border is drawn in both; its points decide.
  sorted(s, map) {
    if (!map.kind) return [s.tri, new Uint32Array(0)]; const A = [], B = [], { uv, tri } = s, n = map.size, K = map.kind, at = (u, v) => { const k = K[Math.min(n - 1, v * n | 0) * n + Math.min(n - 1, u * n | 0)]; return k === 255 ? 0 : k >> 4; };
    for (let t = 0; t < tri.length; t += 3) { const [a, b, c] = [tri[t], tri[t + 1], tri[t + 2]]; let clear = false, full = true; for (const [p, q, r] of [[.9, .05, .05], [.05, .9, .05], [.05, .05, .9], [.34, .33, .33]]) if (SEE.has(at(uv[a * 2] * p + uv[b * 2] * q + uv[c * 2] * r, uv[a * 2 + 1] * p + uv[b * 2 + 1] * q + uv[c * 2 + 1] * r))) clear = true; else full = false; if (!full) A.push(a, b, c); if (clear) B.push(a, b, c); } return [Uint32Array.from(A), Uint32Array.from(B)];
  }
  clearKind(map) { const many = new Uint32Array(16); for (let i = 0; i < map.kind.length; i += 13) if (map.kind[i] !== 255) many[map.kind[i] >> 4]++; let k = 3; for (const q of SEE) if (many[q] > many[k]) k = q; return k; }
  // Skin round the eyes slides over them in a blink: which eye, and how far this corner goes.
  lids({ pos: P }) {
    const n = P.length / 3, o = new Float32Array(n * 2); for (let i = 0; i < n; i++) o[i * 2] = -1; (this.model.eyes || []).slice(0, 12).forEach((e, j) => { const [X, Y, Z] = frame(e.dir), r = e.r; let open = 1.4; for (let i = 0; i < n; i++) { const a = P[i * 3] - e.at[0], b = P[i * 3 + 1] - e.at[1], c = P[i * 3 + 2] - e.at[2], d = Math.hypot(a, b, c); if (d > r * 2.3) continue; const h = (a * Y[0] + b * Y[1] + c * Y[2]) / r, near = 1 - smooth(1.12, 2.3, d / r), w = near * (h > 0 ? 1 : -.32) * smooth(.02, .30, Math.abs(h)); if (Math.abs(w) > .02) { o[i * 2] = j; o[i * 2 + 1] = w; } const front = (a * Z[0] + b * Z[1] + c * Z[2]) / r; if (h > .04 && front > .1 && d < r * 1.35 && Math.abs(a * X[0] + b * X[1] + c * X[2]) < .55 * r) open = Math.min(open, Math.atan2(h, front) / Math.max(.35, w)); } this.mine.lidAt.value[j].set(...e.at, r * 1.05); this.mine.lidAxis.value[j].set(...X, clamp(open + .4, .4, 1.9)); }); return o;
  }
  // --- skin --------------------------------------------------------------------------------------------------------------
  skinMaterial(bump, see, kind = 0) {
    const o = { map: this.map, bumpMap: this.relief, bumpScale: bump, roughness: .8, metalness: 0, clearcoat: 1, clearcoatRoughness: .16, side: THREE.FrontSide, envMapIntensity: 1 }; if (see) { Object.assign(o, clearness(kind, this.unit), { envMapIntensity: 1.5, bumpMap: null }); if (o.transmission) o.attenuationColor = new THREE.Color(...(this.model.skin.clear || [.7, .85, .85])); } const chitin = this.ph.cover === 'chitin' || this.ph.cover === 'shell'; if (chitin) Object.assign(o, { iridescence: .55, iridescenceIOR: 1.5, iridescenceThicknessRange: [180, 420] });
    return dressed(new THREE.MeshPhysicalMaterial(o), { name: 'skin' + (see ? kind : ''), uniforms: this.uniforms({ tKind: { value: this.kind }, hide: { value: this.hide } }), defines: { SKIN: 1, ...(this.hide && !see ? { HIDE: 1 } : {}), ...(!this.hide && !see && this.ph.plan?.figure ? { PORES: 1 } : {}), ...(this.kind ? { KINDS: 1 } : {}), ...(see ? { SEE: kind } : {}) } });
  }
  // --- fur ---------------------------------------------------------------------------------------------------------------
  // Thin skins over the skin, each a slice through every hair. All of them are one draw call.
  fur(g, s, D, shells) {
    const least = .0035 * this.unit, tri = s.tri, G = D.groom, on = []; for (let t = 0; t < tri.length; t += 3) if ((G[tri[t] * 4 + 3] + G[tri[t + 1] * 4 + 3] + G[tri[t + 2] * 4 + 3]) / 3 > least) on.push(tri[t], tri[t + 1], tri[t + 2]); if (on.length < 90) return;
    const q = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight', 'groom', 'shelter', 'lid', 'wear', 'piece']) q.setAttribute(k, g.attributes[k]); q.setIndex(attr(Uint32Array.from(on), 1)); q.instanceCount = shells; let a = 0, b = 0; for (let t = 0; t < on.length; t += 3 * 17) { const i = on[t], j = on[t + 1]; a += Math.hypot(s.pos[i * 3] - s.pos[j * 3], s.pos[i * 3 + 1] - s.pos[j * 3 + 1], s.pos[i * 3 + 2] - s.pos[j * 3 + 2]); b += Math.hypot(s.uv[i * 2] - s.uv[j * 2], s.uv[i * 2 + 1] - s.uv[j * 2 + 1]); }
    const cells = (a / (b || 1)) / (.0046 * this.unit), m = dressed(new THREE.MeshStandardMaterial({ map: this.map, roughness: .9, metalness: 0, alphaToCoverage: true, envMapIntensity: 1, ...COVER }), { name: this.ph.looks?.all?.material === 'wool' ? 'curls' : 'fur', uniforms: this.uniforms({ cells: { value: cells } }), defines: { FURRY: 1, ...(this.ph.looks?.all?.material === 'wool' ? { CURLS: 1 } : {}) }, vertex: HAIR, fragment: FUR }); this.coat = this.add(q, m); this.coat.renderOrder = 1; this.shellCount = shells;
  }
  hair(h, map) {
    const g = geometry(h), vane = COVERED(this.ph) === 'feathers'; this.hairImage = image(new Uint8Array(map.data.buffer, map.data.byteOffset, map.data.length), map.width, map.height, THREE.RGBAFormat, true); this.trash.push(this.hairImage); const m = dressed(new THREE.MeshStandardMaterial({ map: this.hairImage, vertexColors: true, roughness: vane ? .55 : .7, side: THREE.DoubleSide, alphaToCoverage: true, envMapIntensity: 1 }), { name: vane ? 'vane' : 'hair', uniforms: this.uniforms(), defines: { LOCKS: 1, ...(vane ? { VANE: 1 } : {}) } }); this.locks = this.add(g, m, { shadow: false }); this.locks.renderOrder = 2;
  }
  // --- wings, horns, shells, moss, crystals ----------------------------------------------------------------------------------
  extra(e) {
    const g = geometry(e), id = Math.max(0, PART_NAMES.indexOf(PART_NAMES.includes(e.part) ? e.part : e.name)), k = e.mat || 0, two = e.twoSided !== false, wing = /wing|fin/.test(e.part || e.name || ''), moss = /moss|flower/.test(e.name || ''), see = SEE.has(k), o = { vertexColors: true, side: two ? THREE.DoubleSide : THREE.FrontSide, roughness: clamp(.86 - .75 * (e.gloss || 0), .15, .95), metalness: k === 1 || k === 2 ? 1 : 0, clearcoat: k ? 0 : clamp(((e.gloss || 0) - .35) * 1.7), clearcoatRoughness: .2 }; if (k === 1 || k === 2) o.roughness = k === 1 ? .30 : .22; const film = wing && k === 3; if (film) Object.assign(o, { transparent: true, depthWrite: true, side: THREE.DoubleSide, roughness: .22, clearcoat: .6, clearcoatRoughness: .1, iridescence: .7, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 420], envMapIntensity: 1.1 }); else if (see) Object.assign(o, clearness(k, this.unit), { side: THREE.FrontSide, envMapIntensity: 1.5 }); if (k === 4 || k === 5) o.flatShading = true; if (wing && !k && (e.gloss || 0) > .2) Object.assign(o, { iridescence: .5, iridescenceIOR: 1.4, iridescenceThicknessRange: [160, 460] });
    for (let i = 0, p = e.pos, m = this.middle; i < p.length; i += 3) this.far = Math.max(this.far || 0, Math.hypot(p[i] - m.x, p[i + 1] - m.y, p[i + 2] - m.z));      // a peacock's fan stands far outside the body
    g.setAttribute('piece', attr(e.parts ? Float32Array.from(e.parts) : new Float32Array(e.pos.length / 3).fill(id), 1));
    const m = this.add(g, dressed(new THREE.MeshPhysicalMaterial(o), { name: 'extra' + k + wing + moss + film, uniforms: this.uniforms(), defines: { EXTRA: 1, ...(!k && !see && (e.gloss || 0) < .3 && !wing ? { CLOTH: 1 } : {}), ...(wing ? { THIN: 1 } : {}), ...(film ? { FILM: 1 } : {}), ...(moss ? { MOSS: 1 } : {}), ...(k === 7 ? { FIRE: 1 } : {}), ...(k === 8 ? { MIST: 1 } : {}) } }), { shadow: k !== 8, see }); (this.more ||= []).push(m);
  }
  // --- eyes ------------------------------------------------------------------------------------------------------------------
  eye(e, i) {
    const y = { iris: [.3, .18, .05], pupil: [.36, .36], size: .8, white: [.035, .024, .018], ...this.model.eye }, m = dressed(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: y.mat === 1 || y.mat === 2 ? .25 : .32, metalness: y.mat === 1 || y.mat === 2 ? 1 : 0, clearcoat: 1, clearcoatRoughness: .015, envMapIntensity: 1.25 }), { name: 'eye', uniforms: { ...this.uniforms(), iris: { value: new THREE.Color(...y.iris) }, white: { value: new THREE.Color(...(y.white || [.035, .024, .018])) }, pupil: { value: new THREE.Vector2(...y.pupil) }, irisSize: { value: y.size || .8 }, made: { value: new THREE.Vector4(...(y.made || [0, 0, 0]), y.made ? (y.mat === 7 ? 2 : 1) : 0) } }, defines: { EYE: 1 } });
    this.ball ||= new THREE.SphereGeometry(1, 48, 32); const mesh = new THREE.Mesh(this.ball, m); mesh.matrixAutoUpdate = false; mesh.frustumCulled = false; mesh.receiveShadow = true; this.group.add(mesh); this.trash.push(m); const [X, Y, Z] = frame(e.dir); return { mesh, e, X, Y, Z };
  }
  // --- every frame --------------------------------------------------------------------------------------------------------------
  // M: twelve numbers per bone, from the movement. look and lids: where it looks and how far its eyes are shut.
  move(M, { look = null, lids = 0, face, doing } = {}) {
    this.pose.set(M); if (this.screen) this.show({ look, lids, face, doing }); this.mine.blink.value = lids > .01 ? lids : 0; const L = look || { x: 0, y: 0, tx: 0, ty: 0 }, gx = clamp((L.tx - L.x) * .5 + L.x * .12, -.45, .45), gy = clamp((L.ty - L.y) * .5 + L.y * .12, -.3, .3);
    for (const { mesh, e, X, Y, Z } of this.eyes) { const o = e.bone * 12, R = v => new V(M[o] * v[0] + M[o + 1] * v[1] + M[o + 2] * v[2], M[o + 4] * v[0] + M[o + 5] * v[1] + M[o + 6] * v[2], M[o + 8] * v[0] + M[o + 9] * v[1] + M[o + 10] * v[2]), at = R(e.at).add(new V(M[o + 3], M[o + 7], M[o + 11])), x = R(X), y = R(Y), z = R(Z), size = x.length() || 1; z.addScaledVector(x, gx).addScaledVector(y, gy).normalize(); x.addScaledVector(z, -x.dot(z)).normalize(); y.crossVectors(z, x); mesh.matrix.makeBasis(x, y, z).scale(new V(1, 1, 1).multiplyScalar(e.r * size)).setPosition(at); mesh.matrixWorldNeedsUpdate = true; }
  }
  dispose() { for (const t of this.trash) t?.dispose?.(); this.ball?.dispose(); this.pose.boneTexture.dispose(); this.group.removeFromParent(); }
}
const mix = (a, b, t) => a + (b - a) * t, COVERED = ph => ph.looks?.all?.material || ph.cover;
export function frame(dir) { const l = Math.hypot(...dir) || 1, Z = dir.map(v => v / l), h = Math.hypot(Z[0], Z[2]) || 1, X = [Z[2] / h, 0, -Z[0] / h]; return [X, [Z[1] * X[2], Z[2] * X[0] - Z[0] * X[2], -Z[1] * X[0]], Z]; }
// Glass bends what is behind it, crystal and ice are thicker and colder, slime is cloudy, smoke hardly there.
function clearness(kind, U) {
  if (kind === 8) return { transparent: true, opacity: .8, depthWrite: false, roughness: 1, clearcoat: 0 };
  return { 3: { transmission: .97, thickness: .07 * U, ior: 1.46, roughness: .015, attenuationDistance: .9 * U, dispersion: .4, clearcoat: 1, clearcoatRoughness: .02, iridescence: .12 }, 4: { transmission: .92, thickness: .30 * U, ior: 1.7, roughness: .06, attenuationDistance: .28 * U, dispersion: 2.5, clearcoat: 1, clearcoatRoughness: .03, iridescence: .35 }, 5: { transmission: .88, thickness: .26 * U, ior: 1.31, roughness: .20, attenuationDistance: .5 * U, clearcoat: 1, clearcoatRoughness: .10 }, 6: { transmission: .72, thickness: .35 * U, ior: 1.38, roughness: .16, attenuationDistance: .16 * U, clearcoat: 1, clearcoatRoughness: .04 } }[kind] || {};
}
export { NOISE };
