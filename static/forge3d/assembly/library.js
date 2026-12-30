// Reads part files into plain arrays. No renderer here, so the same code runs in the page, in a worker and in tests.
import { MeshoptDecoder } from '../../vendor/three/addons/libs/meshopt_decoder.module.js';
import { REGION } from './grown.js';
import { complete, grownParts } from './registry.js';
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, UNIT = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
// Asset files are Z-up facing -Y; bodies are Y-up facing +Z with +X on their left.
// Some sculpted heads were saved with both ears on the left ear's bone: the right one gets its own, or it would move and shrink about the wrong side.
const sides = (joints, pos, bones) => { const L = bones.findIndex(b => b.name === 'ear.L'), R = bones.findIndex(b => b.name === 'ear.R'); if (L < 0 || R < 0 || joints.includes(R)) return; for (let i = 0; i < joints.length; i++) if (joints[i] === L && pos[Math.floor(i / 4) * 3] < 0) joints[i] = R; };
const swap = a => { for (let i = 0; i < a.length; i += 3) { const y = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = -y; } return a; }, turn = p => [p[0], p[2], -p[1]];

export async function readPart(buffer) {
  await MeshoptDecoder.ready; const bytes = new Uint8Array(buffer), view = new DataView(bytes.buffer, bytes.byteOffset), jl = view.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jl))), bin = bytes.subarray(28 + jl), cache = [];
  const chunk = i => cache[i] ??= (() => { const v = doc.bufferViews[i], x = v.extensions?.EXT_meshopt_compression; if (!x) return { data: bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), stride: v.byteStride || 0 }; const out = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, bin.subarray(x.byteOffset || 0, (x.byteOffset || 0) + x.byteLength), x.mode, x.filter); return { data: out, stride: x.byteStride }; })();
  const read = (i, width = 0) => { const a = doc.accessors[i], T = TYPES[a.componentType], n = WIDTH[a.type], { data, stride } = chunk(a.bufferView), step = (stride || n * T.BYTES_PER_ELEMENT), out = new Float32Array(a.count * (width || n)), k = a.normalized ? 1 / UNIT[a.componentType] : 1, dv = new DataView(data.buffer, data.byteOffset), get = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType], base = a.byteOffset || 0; for (let r = 0; r < a.count; r++) for (let c = 0; c < Math.min(n, width || n); c++) out[r * (width || n) + c] = dv[get](base + r * step + c * T.BYTES_PER_ELEMENT, true) * k; return out; };
  const mesh = doc.meshes[0], prim = mesh.primitives[0], at = Object.fromEntries(Object.entries(prim.attributes).map(([k, v]) => [k.toUpperCase(), v])), node = doc.nodes.find(n => n.mesh === 0) || {}, s = node.scale || [1, 1, 1], t = node.translation || [0, 0, 0], meta = mesh.extras?.part ? mesh.extras : prim.extras || mesh.extras;
  const pos = read(at.POSITION, 3), n = pos.length / 3; for (let i = 0; i < pos.length; i++) pos[i] = pos[i] * s[i % 3] + t[i % 3];
  const d4 = read(at._DIR, 4), dir = new Float32Array(n * 3), claw = new Float32Array(n), aux = read(at._AO), aw = aux.length / n, ao = new Float32Array(n), cap = new Float32Array(n); for (let i = 0; i < n; i++) { dir.set(d4.subarray(i * 4, i * 4 + 3), i * 3); claw[i] = d4[i * 4 + 3]; ao[i] = aux[i * aw]; cap[i] = aux[i * aw + 1]; }
  const regions = new Float32Array(n * 24); for (let k = 0; k < 6; k++) { const r = read(at[`_R${k}`], 4); for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) regions[i * 24 + k * 4 + c] = r[i * 4 + c]; }
  // Where each corner lies in the sculptor's own picture of folds and markings, and which picture that is.
  let duv = null; if (at._UV !== undefined && meta.sheet) { const uv = read(at._UV, 2), id = sheetId(meta.sheet); duv = new Float32Array(n * 3); for (let i = 0; i < n; i++) { duv[i * 3] = uv[i * 2]; duv[i * 3 + 1] = uv[i * 2 + 1]; duv[i * 3 + 2] = claw[i] < -.6 || cap[i] > .5 ? 0 : id; } }
  const deltas = {}; (prim.targets || []).forEach((q, k) => { const d = read(q.POSITION, 3); for (let i = 0; i < d.length; i++) d[i] *= s[i % 3]; deltas[meta.axes[k]] = swap(d); });
  const extra = {}; for (const k of ['eye', 'gaze', 'horn']) if (meta[k]) extra[k] = turn(meta[k]); if (meta.sockets) extra.sockets = Object.fromEntries(Object.entries(meta.sockets).map(([k, v]) => [k, turn(v)]));
  const joints = read(at.JOINTS_0, 4); sides(joints, pos, meta.bones);
  return { ...meta, ...extra, name: meta.part, count: n, pos: swap(pos), normal: swap(read(at.NORMAL, 3)), tri: Uint32Array.from(read(prim.indices)), dir: swap(dir), claw, ao, cap, duv, regions, joints, weights: read(at.WEIGHTS_0, 4), deltas, bones: meta.bones.map(b => ({ name: b.name, parent: b.parent, head: turn(b.head), tail: turn(b.tail) })) };
}
export const SHEETS = ['']; export const sheetId = name => { let i = SHEETS.indexOf(name); if (i < 0) i = SHEETS.push(name) - 1; return i; };
const store = new Map();
// A part comes from its file, or from the rule that sculpts it (registry.js); nobody behind this line can tell which.
export function loadPart(name, fetcher = async n => (await fetch(new URL(`../../assets3d/lite/${n}.glb`, import.meta.url))).arrayBuffer()) { if (!store.has(name)) { const make = Object.hasOwn(grownParts, name) && grownParts[name], job = make ? Promise.resolve().then(() => make({ name, height: .75, REGION, load: n => loadPart(n, fetcher) })).then(p => complete(p, name)) : fetcher(name).then(readPart); job.catch(() => store.delete(name)); store.set(name, job); } return store.get(name); }
// The full sculpture instead of its light copy, for the parts that have one with a picture of its own. Only High asks for it.
export const loadFine = async name => (await loadPart(name)).sheet ? loadPart(`${name}*`, async () => (await fetch(new URL(`../../assets3d/parts/${name}.glb`, import.meta.url))).arrayBuffer()) : loadPart(name);
// A loader that writes down what it was asked for: these names decide whose work is credited on a card, a picture and a 3D file.
export const noting = load => { const names = new Set(); return { load: name => { names.add(name); return load(name); }, get used() { return [...names].sort(); } }; };
