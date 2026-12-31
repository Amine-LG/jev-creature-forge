// The download: a creature as one .glb, written from the finished Model alone. Skeleton, skin with its picture,
// hair cards, wings and horns, eyes, three movements, and the names of the people whose sculptures it is made of.
import { SEE } from './skin/matter.js';
import { Glb, png, zip } from './export/files.js';
import { about } from '../about.js';
import { Motion, loops } from './motion.js';
import { creditsFor, creditsText, loadCredits, oneLine } from './export/credits.js';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), srgb = v => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// up: how far the picture's own ground lies under zero. In the file the soles stand at height zero, where every other program has its floor.
const raised = (a, k, up) => { const o = floats(a, k); for (let i = 1; i < o.length; i += 3) o[i] += up; return o; };
const floats = (a, k = 1) => { const o = new Float32Array(a.length), n = a instanceof Uint16Array ? k / 65535 : a instanceof Uint8Array || a instanceof Uint8ClampedArray ? k / 255 : k; for (let i = 0; i < a.length; i++) o[i] = a[i] * n; return o; };
const ROUGH = { fur: .92, feathers: .8, skin: .55, wet: .28, scales: .45, chitin: .3, stone: .88, bark: .95, metal: .46 };

// glTF wants unit normals, one entry per bone and weights that sum to one
function normals(a) { const o = floats(a); for (let i = 0; i < o.length; i += 3) { const l = Math.hypot(o[i], o[i + 1], o[i + 2]); if (l > 1e-8) { o[i] /= l; o[i + 1] /= l; o[i + 2] /= l; } else { o[i] = 0; o[i + 1] = 1; o[i + 2] = 0; } } return o; }
function bound(J, W, bones) {
  const joints = new Uint16Array(J.length), weights = new Float32Array(J.length); for (let i = 0; i < J.length; i += 4) { const sum = new Map(); for (let k = 0; k < 4; k++) if (W[i + k] > 0 && J[i + k] < bones) sum.set(J[i + k], (sum.get(J[i + k]) || 0) + W[i + k]); let all = 0, n = 0; for (const w of sum.values()) all += w; if (!all) { sum.set(0, 1); all = 1; } for (const [j, w] of sum) { joints[i + n] = j; weights[i + n++] = w / all; } }
  return { joints, weights };
}
// The baked light becomes a soft grey shade, so the file still looks right under anyone's own lamps.
function shaded(light, color, amount = .55) {
  const n = (light || color).length / 3, lum = new Float32Array(n), out = new Float32Array(n * 4); let top = 1; if (light) { for (let i = 0; i < n; i++) lum[i] = .2126 * light[i * 3] + .7152 * light[i * 3 + 1] + .0722 * light[i * 3 + 2]; const s = Float32Array.from(lum).sort(); top = s[Math.floor((n - 1) * .85)] || 1; } else lum.fill(1);
  for (let i = 0; i < n; i++) { const l = 1 - amount * (1 - clamp(lum[i] / top)); for (let k = 0; k < 3; k++) out[i * 4 + k] = clamp(l * (color ? color[i * 3 + k] : 1)); out[i * 4 + 3] = 1; } return out;
}
// One eye: a globe whose picture runs from the pupil (top row) to the back of the eye (bottom row).
function globe(rings = 14, sides = 24) { const position = [], normal = [], uv = [], index = []; for (let r = 0; r <= rings; r++) for (let s = 0; s <= sides; s++) { const a = r / rings * Math.PI, b = s / sides * Math.PI * 2, p = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]; position.push(...p); normal.push(...p); uv.push(s / sides, r / rings); if (r && s) { const i = r * (sides + 1) + s, w = sides + 1; if (r > 1) index.push(i - w - 1, i - 1, i - w); if (r < rings) index.push(i - w, i - 1, i); } } return { position, normal, uv, index }; }
function iris(eye) {
  const w = 256, h = 256, data = new Uint8ClampedArray(w * h * 4), I = eye?.iris || [.4, .25, .05], P = eye?.pupil || [.36, .36], size = clamp((eye?.size ?? 1) * .80, .2, .95), white = eye?.white || [.045, .028, .02], edge = I.map(v => v * .16);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = (y + .5) / h * Math.PI, a = x / w * Math.PI * 2, r = t < Math.PI / 2 ? Math.sin(t) : 1.2, q = r / size, u = Math.hypot(Math.cos(a) * r / (P[0] * size), Math.sin(a) * r / (P[1] * size)), fibre = .5 + .5 * Math.sin(a * 46 + 3 * Math.sin(a * 7)), k = (y * w + x) * 4; for (let c = 0; c < 3; c++) { let v = I[c] * (1.05 + .22 * fibre * (1 - q)); v += (edge[c] - v) * smooth(.62, 1, q); v = .002 + (v - .002) * smooth(.92, 1.06, u); v += (white[c] - v) * smooth(.97, 1.07, q); data[k + c] = srgb(clamp(v)); } data[k + 3] = 255; }
  return { data, width: w, height: h };
}
function eyeMeshes(eyes, scale) { const g = globe(), out = { position: [], normal: [], uv: [], index: [], joints: [], weights: [] }; for (const e of eyes) { const l = Math.hypot(...e.dir) || 1, z = e.dir.map(v => v / l), up = Math.abs(z[1]) > .95 ? [0, 0, -1] : [0, 1, 0], x0 = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]], m = Math.hypot(...x0), x = x0.map(v => v / m), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], from = out.position.length / 3; for (let i = 0; i < g.position.length; i += 3) for (const [list, k] of [[out.position, e.r], [out.normal, 0]]) { const p = [0, 1, 2].map(c => x[c] * g.position[i] + y[c] * g.position[i + 1] + z[c] * g.position[i + 2]); list.push(...(k ? p.map((v, c) => (e.at[c] + v * k) * scale) : p)); } out.uv.push(...g.uv); out.index.push(...g.index.map(i => i + from)); for (let i = 0; i < g.position.length / 3; i++) { out.joints.push(e.bone, 0, 0, 0); out.weights.push(1, 0, 0, 0); } } return out; }

const isRoot = (b, i, model) => !(b.parent >= 0 && b.parent !== i && model.bones[b.parent]);
// Everything a caller may want to show or save next to the file.
export async function creditsOf(ph, title, book, used) { const credits = creditsFor(ph, book || await loadCredits(), used); return { ...credits, line: credits.sources.length ? `Contains modified work: ${oneLine(credits)}` : `Made with ${about.name} by ${about.author}`, text: creditsText(credits, { title }) }; }

export async function toGLB(model, ph, { title = 'Creature', book } = {}) {
  const box = model.box, tall = model.height || box.max[1] - box.min[1] || 1, scale = (ph?.height_m || 1) / tall, credits = await creditsOf(ph, title, book, model.used), n = model.bones.length, lift = -new Motion(model, ph?.manner, { steady: true }).ground * scale;
  const glb = new Glb({ generator: `${about.name} ${about.version} (${about.repo})`, copyright: credits.line, extras: { title, made_with: `${about.name} by ${about.author}`, source: about.repo, credits: credits.sources, credits_text: credits.text } }), J = glb.json, rough = ROUGH[ph?.cover] ?? .7, clear = !!model.skin?.clear;
  J.scenes[0].name = title; J.scenes[0].extras = { height_m: ph?.height_m };
  // skeleton: one node per bone, standing at its joint, under one root
  const top = glb.add('nodes', { name: 'Skeleton', children: [] }), nodes = model.bones.map(b => glb.add('nodes', { name: b.name })), inverse = new Float32Array(n * 16);
  model.bones.forEach((b, i) => { const up = b.parent >= 0 && b.parent !== i && model.bones[b.parent] ? b.parent : -1, from = up < 0 ? [0, -lift / scale, 0] : model.bones[up].head, parent = J.nodes[up < 0 ? top : nodes[up]]; J.nodes[nodes[i]].translation = [0, 1, 2].map(k => (b.head[k] - from[k]) * scale); (parent.children ??= []).push(nodes[i]); inverse.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -b.head[0] * scale, -b.head[1] * scale - lift, -b.head[2] * scale, 1], i * 16); });
  const skin = glb.add('skins', { name: 'Skeleton', joints: nodes, skeleton: top, inverseBindMatrices: glb.accessor(inverse, 16) }), scene = J.scenes[0].nodes; scene.push(top);
  const put = (name, v, material) => { const mesh = glb.mesh(name, { ...v, color: undefined }, material); if (v.color) J.meshes[mesh].primitives[0].attributes.COLOR_0 = glb.accessor(v.color, 4, { target: 34962 }); scene.push(glb.add('nodes', { name, mesh, skin })); };
  const part = p => ({ position: raised(p.pos, scale, lift), normal: normals(p.normal), ...(p.uv ? { uv: floats(p.uv) } : {}), color: shaded(p.light, p.color), ...bound(p.joints, p.weights, n), index: p.tri });
  const picture = async (image, name, channels) => glb.texture(await png(image, channels), 'image/png', name);
  if (model.skin && model.map.hard) {          // a machine: each of its paints says how rough and how metallic it is, and its lamps give light
    const m = model.map, image = data => ({ data, width: m.size, height: m.size }), index = await picture(image(m.color), 'Paint', 3), rough = await picture(image(m.hard), 'Roughness and metal', 3), lit = await picture(image(m.lamps), 'Lamps', 3);
    put('Skin', part({ ...model.skin, color: null }), glb.material({ name: 'Paint', pbrMetallicRoughness: { baseColorTexture: { index }, metallicFactor: 1, roughnessFactor: 1, metallicRoughnessTexture: { index: rough } }, emissiveTexture: { index: lit }, emissiveFactor: [1, 1, 1] }));
  } else if (model.skin) { const m = model.map, w = m.width || m.size, base = await picture({ data: m.color, width: w, height: m.height || w }, 'Skin colour', 3);
    // Only one part of it may be glass or ice: a picture then says where light goes through, and the rest stays as dull as it is.
    const some = clear && m.kind && m.kind.some(v => !SEE[v >> 4]), where = some && new Uint8Array(m.kind.length * 4).fill(255); if (some) m.kind.forEach((v, i) => { const glass = SEE[v >> 4]; where[i * 4] = glass ? 255 : 0; where[i * 4 + 1] = Math.round(255 * (glass ? .06 : rough)); if (glass) where[i * 4 + 2] = 0; });
    const mask = some && { index: await picture({ data: where, width: w, height: m.height || w }, 'Where it is clear', 3) }; put('Skin', part(model.skin), glb.material({ name: 'Skin', pbrMetallicRoughness: { baseColorTexture: { index: base }, metallicFactor: ph?.cover === 'metal' ? .85 : 0, roughnessFactor: mask ? 1 : clear ? .06 : rough, ...(mask ? { metallicRoughnessTexture: mask } : {}) }, ...(clear ? { extensions: { KHR_materials_transmission: { transmissionFactor: .8, ...(mask ? { transmissionTexture: mask } : {}) } } } : {}) })); }
  if (model.hair && model.hairMap && model.hair.tri.length) { const { width, height, data } = model.hairMap, count = width * height, w = data.length / count, rgba = new Uint8ClampedArray(count * 4); for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) rgba[i * 4 + k] = w >= 4 ? data[i * w + k] : k < 3 ? 255 : data[i * w]; put('Coat', part(model.hair), glb.material({ name: 'Coat', doubleSided: true, alphaMode: 'MASK', alphaCutoff: .4, pbrMetallicRoughness: { baseColorTexture: { index: await picture({ data: rgba, width, height }, 'Coat', 4) }, metallicFactor: 0, roughnessFactor: .9 } })); }
  for (const e of model.extras || []) if (e.tri.length) put(e.name[0].toUpperCase() + e.name.slice(1), part(e), glb.material({ name: e.name, doubleSided: !!e.twoSided, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: clamp(.9 - .7 * (e.gloss ?? .2), .1, 1) }, ...(e.live ? { emissiveFactor: [...e.color.slice(0, 3)].map(v => clamp(v)) } : {}) }));
  if (model.eyes?.length) { const e = eyeMeshes(model.eyes, scale); put('Eyes', { position: raised(Float32Array.from(e.position), 1, lift), normal: normals(e.normal), uv: Float32Array.from(e.uv), index: e.index, ...bound(e.joints, e.weights, n) }, glb.material({ name: 'Eyes', pbrMetallicRoughness: { baseColorTexture: { index: await picture(iris(model.eye || ph?.eye), 'Eye', 3) }, metallicFactor: 0, roughnessFactor: .08 } })); }
  // Rest, Walk and Dance: only the bones that really move get a track.
  for (const clip of loops(model, ph?.manner)) {
    const a = { name: clip.name, channels: [], samplers: [] }, input = glb.accessor(clip.times, 1, { bounds: true }), track = (node, path, rows, width) => { a.samplers.push({ input, output: glb.accessor(Float32Array.from(rows.flat()), width), interpolation: 'LINEAR' }); a.channels.push({ sampler: a.samplers.length - 1, target: { node, path } }); };
    model.bones.forEach((b, i) => { const up = b.parent >= 0 && b.parent !== i && model.bones[b.parent] ? model.bones[b.parent].head : [0, 0, 0], rest = [0, 1, 2].map(k => b.head[k] - up[k]); if (clip.turns[i].some(q => Math.abs(q[3]) < .999999)) track(nodes[i], 'rotation', clip.turns[i], 4); if (clip.places[i].some(p => Math.hypot(p[0] - rest[0], p[1] - rest[1], p[2] - rest[2]) > 1e-4)) track(nodes[i], 'translation', clip.places[i].map(p => p.map((v, k) => v * scale + (k === 1 && isRoot(b, i, model) ? lift : 0))), 3); });
    if (a.channels.length) glb.add('animations', a);
  }
  return new Blob([glb.bytes()], { type: 'model/gltf-binary' });
}

const save = (blob, name) => { const a = document.createElement('a'), url = URL.createObjectURL(blob); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000); };
export const fileName = title => (title || 'creature').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase().slice(0, 60) || 'creature';
// One click, one file. The credits travel inside the .glb; `boxed` saves a .zip that also holds them as CREDITS.txt.
export async function download(model, ph, title = 'Creature', { boxed = false } = {}) {
  const blob = await toGLB(model, ph, { title }), name = fileName(title), credits = await creditsOf(ph, title, undefined, model.used); if (!boxed) { save(blob, `${name}.glb`); return { blob, name: `${name}.glb`, credits: credits.text }; }
  const packed = new Blob([await zip([{ name: `${name}.glb`, data: new Uint8Array(await blob.arrayBuffer()) }, { name: 'CREDITS.txt', data: credits.text }])], { type: 'application/zip' }); save(packed, `${name}.zip`); return { blob: packed, name: `${name}.zip`, credits: credits.text };
}
