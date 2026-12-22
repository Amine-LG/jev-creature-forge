// Turns the creature's own shaders into ordinary textures. Each surface is drawn flat, laid out by its texture
// coordinates, with every light replaced by a probe, so what is stored is the material and not the weather.
import * as THREE from 'three';
import { LIGHT } from '../glsl.js';
const G3 = THREE.GLSL3, HEAD = 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DShadow;\n', K = '.01';
// bakeMode 0: colour. 1: surface direction. 2: roughness and shade. The last two are scaled down so limits meant for light never cut them.
const PROBE = /* glsl */`
uniform vec3 sunDir, sunColor; uniform float bakeLight; uniform int bakeMode;
vec3 spot(vec3 c, vec3 p) { return c; } vec3 ambient(vec3 n) { return vec3(bakeLight); } vec3 env(vec3 d, float l) { return vec3(0.); } float sunVisible(vec3 p, float b) { return 1.; }
float hash12(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 wetLight(vec3 a, vec3 N, vec3 V, float rough, float vis, float ao) { return bakeMode == 0 ? a : bakeMode == 1 ? N * ${K} : vec3(rough, ao, 1.) * ${K}; }
vec3 hairLight(vec3 a, vec3 T, vec3 N, vec3 V, float ao, float vis, float shine) { return bakeMode == 0 ? a : bakeMode == 1 ? N * ${K} : vec3(.85, min(1., ao / .55), 1.) * ${K}; }
`;
// The coat, pressed flat: noise combed along the groom stands in for strands the engine may never draw.
const COMBED = /* glsl */`
float combed(vec3 p, vec3 T, float f, float reach) { float s = 0., w = 0.; for (int i = -7; i <= 7; i++) { float k = float(i) / 7., g = 1. - .7 * k * k; s += g * pn((p + T * (k * reach)) * f); w += g; } return clamp((s / w - .5) * 2.6 + .5, 0., 1.); }
void coat(float bare, inout vec3 c, float wetness) {
  float len = vA.w; vec3 T = normalize(vT), N = normalize(vN); float deep = smoothstep(.010, .040, len / unit), dens = mix(760., 430., smoothstep(.006, .05, len)) / unit, reach = clamp(len * .5, .004 * unit, .030 * unit);
  float fine = combed(vR, T, dens, reach), lock = combed(vR + 3.1, T, dens * .22, reach * 1.6), h = clamp(mix(fine, .62 * fine + .38 * lock, .3 + .7 * deep), 0., 1.);
  if (bakeMode == 0) { vec3 col = mix(mix(vA.rgb, vC.rgb, .25 + .55 * deep), vA.rgb, smoothstep(.12, .55, h)); col = mix(col, vB.rgb, smoothstep(1. - vB.w * 1.1, 1., fine) * .75); col = patterned(col, vR, vG, vK); col *= mix(.96 + .08 * lock, .74 + .44 * lock, deep) * mix(.90 + .13 * h, .52 + .56 * h, deep) * (1. - .42 * wetness); c = mix(col, c, bare); }
  else if (bakeMode == 1) c = mix(bump(N, vP, h * unit * mix(.0007, .0024, deep)) * ${K}, c, bare);
  else c = mix(vec3(mix(.88, .55, wetness), vO * mix(.75 + .25 * h, .45 + .55 * h, deep), 1.) * ${K}, c, bare);
}`;

function capture(material, { fur = false, view }) {
  let fs = material.fragmentShader, vs = material.vertexShader; if (!fs.includes(LIGHT)) throw new Error('This surface has no light to take out');
  const out = fs.match(/out\s+vec4\s+(\w+)\s*;/)[1];
  fs = fs.replace(LIGHT, PROBE).replaceAll('gl_FrontFacing', 'true').replace(/(uniform\s+vec3\s+)cameraPosition\b/, '$1bakeCamera').replace(/\bcameraPosition\b/g, `(${view})`).replace(/\bvoid\s+main\s*\(\s*\)/, 'void surface()');
  fs += `\nin vec4 bT; in vec3 bN; uniform float metal;${fur ? COMBED : ''}
  void main() { surface(); vec3 c = ${out}.rgb; ${fur ? 'float L = vA.w * (1. - scarred(vR)), bareSkin = 1. - smoothstep(.0008, .0035, L); if (bareSkin < 1. && bakeCoat > 0.) coat(bareSkin, c, wet);' : ''}
    if (bakeMode == 1) { vec3 N = normalize(bN), T = normalize(bT.xyz - N * dot(N, bT.xyz)), B = cross(N, T) * bT.w; vec3 n = normalize(c + N * 1e-9); c = vec3(dot(n, T), dot(n, B), max(.12, dot(n, N))); c = normalize(c); }
    else if (bakeMode == 2) { c /= max(c.z, 1e-7); c = vec3(c.y, c.x, metal); }
    ${out} = vec4(c, ${out}.a); }`;
  if (fur) fs = fs.replace('void surface()', 'uniform float bakeCoat; void surface()');
  vs = vs.replace(/\bvoid\s+main\s*\(\s*\)/, 'in vec2 bakeUV; in vec4 bakeT; in vec3 bakeN; out vec4 bT; out vec3 bN; void place()') + '\nvoid main() { place(); bT = bakeT; bN = bakeN; gl_Position = vec4(bakeUV * 2. - 1., 0., 1.); }';
  const strip = s => s.startsWith('precision') ? s.replace(/^(precision[^;]*;\s*)+/, '') : s;
  return { vertexShader: HEAD + strip(vs), fragmentShader: HEAD + strip(fs) };
}

const FULL = `in vec3 position; void main() { gl_Position = vec4(position.xy, 0., 1.); }`;
export class Baker {
  constructor(renderer) {
    this.r = renderer; this.camera = new THREE.Camera(); this.scene = new THREE.Scene(); const g = this.full = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.targets = [];
    const flat = (fs, uniforms) => { const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: G3, depthTest: false, depthWrite: false, vertexShader: HEAD + FULL, fragmentShader: HEAD + fs, uniforms })); m.frustumCulled = false; return m; };
    // Colours bleed a few texels past every chart, so mipmaps and filtering never pick up the empty background.
    this.spread = flat(`uniform sampler2D t; layout(location=0) out vec4 o; void main() { ivec2 q = ivec2(gl_FragCoord.xy), s = textureSize(t, 0) - 1; vec4 c = texelFetch(t, q, 0); if (c.a > 0.) { o = c; return; } vec4 a = vec4(0.); float n = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 b = texelFetch(t, clamp(q + ivec2(x, y), ivec2(0), s), 0); if (b.a > 0.) { a += b; n += 1.; } } o = n > 0. ? vec4(a.rgb / n, .002) : vec4(0.); }`, { t: { value: null } });
    this.store = flat(`uniform sampler2D t; uniform int mode; uniform vec3 blank; uniform float keep; layout(location=0) out vec4 o; void main() { vec4 c = texelFetch(t, ivec2(gl_FragCoord.xy), 0); if (c.a <= 0.) c = vec4(blank, 0.); if (mode == 0) c.rgb = mix(c.rgb * 12.92, 1.055 * pow(max(c.rgb, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c.rgb)); else if (mode == 1) c.rgb = c.a <= 0. ? vec3(.5, .5, 1.) : normalize(c.rgb) * .5 + .5; o = vec4(clamp(c.rgb, 0., 1.), keep > 0. ? (c.a <= .003 ? 0. : c.a) : 1.); }`, { t: { value: null }, mode: { value: 0 }, blank: { value: new THREE.Vector3() }, keep: { value: 0 } });
  }
  target(size, type) { const t = new THREE.WebGLRenderTarget(size, size, { type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false }); this.targets.push(t); return t; }
  draw(object, target, { clear = true } = {}) { const r = this.r, old = r.getRenderTarget(), auto = r.autoClear, c = new THREE.Color(), a = r.getClearAlpha(); r.getClearColor(c); r.setClearColor(0, 0); r.autoClear = clear; this.scene.add(object); r.setRenderTarget(target); r.render(this.scene, this.camera); this.scene.remove(object); r.setRenderTarget(old); r.autoClear = auto; r.setClearColor(c, a); }
  // geometry: split mesh with bakeUV, bakeN, bakeT and whatever the surface's own vertex shader reads.
  async surface(material, geometry, { size, matrix = null, uniforms = {}, fur = false, view = '(vP + normalize(vN))', alpha = false, light = 0, modes = [0, 1, 2], pause = async () => {} }) {
    const zero = new THREE.Vector4(), m = new THREE.RawShaderMaterial({ glslVersion: G3, ...capture(material, { fur, view }), defines: { ...material.defines }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { ...material.uniforms, sunColor: { value: new THREE.Vector3() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, bakeMode: { value: 0 }, bakeLight: { value: light }, bakeCoat: { value: 1 }, metal: { value: 0 }, glass: { value: zero }, ...uniforms } }), mesh = new THREE.Mesh(geometry, m); mesh.frustumCulled = false; if (matrix) { mesh.matrixAutoUpdate = false; mesh.matrix.copy(matrix); }
    const a = this.target(size, THREE.HalfFloatType), b = this.target(size, THREE.HalfFloatType), c = this.target(size, THREE.UnsignedByteType), out = [], tiles = size >= 2048 ? 4 : size >= 1024 ? 2 : 1;
    try {
      for (const mode of modes) {
        m.uniforms.bakeMode.value = mode; a.scissorTest = true; for (let y = 0; y < tiles; y++) for (let x = 0; x < tiles; x++) { const s = size / tiles; a.scissor.set(x * s, y * s, s, s); this.draw(mesh, a); this.r.getContext().flush(); await pause(); } a.scissorTest = false; a.scissor.set(0, 0, size, size);
        let from = a, to = b; for (let i = 0; i < 10; i++) { this.spread.material.uniforms.t.value = from.texture; this.draw(this.spread, to); [from, to] = [to, from]; }
        const u = this.store.material.uniforms; u.t.value = from.texture; u.mode.value = mode; u.keep.value = alpha && mode === 0 ? 1 : 0; u.blank.value.copy(mode === 2 ? new THREE.Vector3(1, .8, 0) : new THREE.Vector3(.05, .05, .05)); this.draw(this.store, c); const data = new Uint8Array(size * size * 4); await this.r.readRenderTargetPixelsAsync(c, 0, 0, size, size, data); out.push({ data, width: size, height: size }); await pause();
      }
    } finally { m.dispose(); for (const t of [a, b, c]) { t.dispose(); this.targets.splice(this.targets.indexOf(t), 1); } } return out;
  }
  // Reads values the coat shader would give at chosen spots: one row per strand.
  async points(material, geometry, count, outputs) { const w = 256, h = Math.ceil(count / w), t = new THREE.WebGLRenderTarget(w, h, { count: outputs, type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }), p = new THREE.Points(geometry, material); p.frustumCulled = false; this.targets.push(t); this.draw(p, t); const rows = []; for (let k = 0; k < outputs; k++) { const d = new Float32Array(w * h * 4); this.r.readRenderTargetPixels(t, 0, 0, w, h, d, undefined, k); rows.push(d); } t.dispose(); this.targets.pop(); return rows; }
  dispose() { for (const t of this.targets) t.dispose(); this.spread.material.dispose(); this.store.material.dispose(); this.full.dispose(); }
}
