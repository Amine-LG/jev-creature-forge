// File formats in plain bytes: PNG, ZIP, binary glTF and STL. No renderer, no page: usable in a worker and in Node.
const CRC = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (...parts) => { let c = 0xffffffff; for (const b of parts) for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const text = s => new TextEncoder().encode(s);
async function squeeze(bytes, kind) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream(kind))).arrayBuffer()); }

// Keeps colour under transparent pixels, which a canvas would throw away and which mipmaps need.
export async function png({ data, width: w, height: h }, channels = 4) {
  const row = w * channels, raw = new Uint8Array((row + 1) * h), cur = new Uint8Array(row), old = new Uint8Array(row), tries = [1, 2, 4].map(f => ({ f, b: new Uint8Array(row) }));
  for (let y = 0; y < h; y++) {
    for (let x = 0, s = y * w * 4, d = 0; x < w; x++, s += 4) for (let k = 0; k < channels; k++) cur[d++] = data[s + k];
    let best = null; for (const t of tries) { let sum = 0; for (let i = 0; i < row; i++) { const a = i >= channels ? cur[i - channels] : 0, b = old[i]; let p; if (t.f === 1) p = a; else if (t.f === 2) p = b; else { const c = i >= channels ? old[i - channels] : 0, q = a + b - c, da = Math.abs(q - a), db = Math.abs(q - b), dc = Math.abs(q - c); p = da <= db && da <= dc ? a : db <= dc ? b : c; } const v = (cur[i] - p) & 255; t.b[i] = v; sum += v < 128 ? v : 256 - v; } if (!best || sum < best.sum) best = { sum, t }; }
    raw[y * (row + 1)] = best.t.f; raw.set(best.t.b, y * (row + 1) + 1); old.set(cur);
  }
  const head = new Uint8Array(13), dv = new DataView(head.buffer); dv.setUint32(0, w); dv.setUint32(4, h); head[8] = 8; head[9] = channels === 4 ? 6 : 2; const out = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])];
  for (const [name, body] of [['IHDR', head], ['IDAT', await squeeze(raw, 'deflate')], ['IEND', new Uint8Array(0)]]) { const a = new Uint8Array(8), t = text(name), e = new Uint8Array(4); new DataView(a.buffer).setUint32(0, body.length); a.set(t, 4); new DataView(e.buffer).setUint32(0, crc(t, body)); out.push(a, body, e); } return join(out);
}
export function join(parts) { const o = new Uint8Array(parts.reduce((s, p) => s + p.length, 0)); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; }

export async function zip(files, when = new Date()) {
  const out = [], list = []; let at = 0; const time = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1, date = Math.max(0, when.getFullYear() - 1980) << 9 | when.getMonth() + 1 << 5 | when.getDate();
  for (const { name, data } of files) { const body = typeof data === 'string' ? text(data) : data, packed = await squeeze(body, 'deflate-raw'), small = packed.length < body.length, use = small ? packed : body, n = text(name), sum = crc(body), h = new DataView(new ArrayBuffer(30)); [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x800, 2], [8, small ? 8 : 0, 2], [10, time, 2], [12, date, 2], [14, sum, 4], [18, use.length, 4], [22, body.length, 4], [26, n.length, 2]].forEach(([o, v, s]) => s === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true)); out.push(new Uint8Array(h.buffer), n, use); list.push({ n, sum, packed: use.length, whole: body.length, how: small ? 8 : 0, at }); at += 30 + n.length + use.length; }
  const start = at; for (const f of list) { const h = new DataView(new ArrayBuffer(46)); [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x800, 2], [10, f.how, 2], [12, time, 2], [14, date, 2], [16, f.sum, 4], [20, f.packed, 4], [24, f.whole, 4], [28, f.n.length, 2], [42, f.at, 4]].forEach(([o, v, s]) => s === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true)); out.push(new Uint8Array(h.buffer), f.n); at += 46 + f.n.length; }
  const e = new DataView(new ArrayBuffer(22)); [[0, 0x06054b50, 4], [8, list.length, 2], [10, list.length, 2], [12, at - start, 4], [16, start, 4]].forEach(([o, v, s]) => s === 4 ? e.setUint32(o, v, true) : e.setUint16(o, v, true)); out.push(new Uint8Array(e.buffer)); return join(out);
}

// A small binary glTF writer: hand it typed arrays, get a .glb.
const KIND = new Map([[Float32Array, 5126], [Uint32Array, 5125], [Uint16Array, 5123], [Uint8Array, 5121]]), SHAPE = { 1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4' };
export class Glb {
  constructor(asset) { this.json = { asset: { version: '2.0', ...asset }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }], skins: [], animations: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] }; this.parts = []; this.at = 0; this.extensions = new Set(); }
  view(bytes, target) { const pad = (4 - this.at % 4) % 4; if (pad) { this.parts.push(new Uint8Array(pad)); this.at += pad; } this.json.bufferViews.push({ buffer: 0, byteOffset: this.at, byteLength: bytes.byteLength, ...(target ? { target } : {}) }); this.parts.push(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)); this.at += bytes.byteLength; return this.json.bufferViews.length - 1; }
  accessor(array, width, { target, bounds = false, normalized = false } = {}) { const a = { bufferView: this.view(array, target), componentType: KIND.get(array.constructor), count: array.length / width, type: SHAPE[width], ...(normalized ? { normalized: true } : {}) }; if (bounds) { a.min = new Array(width).fill(Infinity); a.max = new Array(width).fill(-Infinity); for (let i = 0; i < array.length; i++) { const k = i % width; if (array[i] < a.min[k]) a.min[k] = array[i]; if (array[i] > a.max[k]) a.max[k] = array[i]; } } this.json.accessors.push(a); return this.json.accessors.length - 1; }
  add(list, item) { this.json[list].push(item); return this.json[list].length - 1; }
  texture(bytes, mimeType, name) { return this.add('textures', { sampler: 0, source: this.add('images', { bufferView: this.view(bytes), mimeType, name }), name }); }
  material(m) { for (const k of Object.keys(m.extensions || {})) this.extensions.add(k); return this.add('materials', m); }
  // vertices: { position, normal, tangent, uv, joints, weights, index, morphs: [{ name, position }] }
  mesh(name, v, material) {
    const T = 34962, u = v.index, small = v.position.length / 3 < 65535, a = { POSITION: this.accessor(v.position, 3, { target: T, bounds: true }), NORMAL: this.accessor(v.normal, 3, { target: T }) }; if (v.tangent) a.TANGENT = this.accessor(v.tangent, 4, { target: T }); if (v.uv) a.TEXCOORD_0 = this.accessor(v.uv, 2, { target: T });
    if (v.joints) { a.JOINTS_0 = this.accessor(v.joints.every(j => j < 256) ? Uint8Array.from(v.joints) : Uint16Array.from(v.joints), 4, { target: T }); a.WEIGHTS_0 = this.accessor(v.weights, 4, { target: T }); }
    const p = { attributes: a, indices: this.accessor(small ? Uint16Array.from(u) : Uint32Array.from(u), 1, { target: 34963 }), material }, m = { name, primitives: [p] }; if (v.morphs?.length) { p.targets = v.morphs.map(x => ({ POSITION: this.accessor(x.position, 3, { target: T, bounds: true }) })); m.weights = v.morphs.map(() => 0); m.extras = { targetNames: v.morphs.map(x => x.name) }; } return this.add('meshes', m);
  }
  bytes() {
    const J = this.json; J.buffers[0].byteLength = this.at + (4 - this.at % 4) % 4; if (this.extensions.size) J.extensionsUsed = [...this.extensions]; for (const k of Object.keys(J)) if (Array.isArray(J[k]) && !J[k].length) delete J[k]; if (!J.images) delete J.samplers;
    let j = text(JSON.stringify(J)); j = join([j, new Uint8Array((4 - j.length % 4) % 4).fill(32)]); const bin = join([...this.parts, new Uint8Array((4 - this.at % 4) % 4)]), h = new DataView(new ArrayBuffer(20)), b = new DataView(new ArrayBuffer(8)); h.setUint32(0, 0x46546c67, true); h.setUint32(4, 2, true); h.setUint32(8, 28 + j.length + bin.length, true); h.setUint32(12, j.length, true); h.setUint32(16, 0x4e4f534a, true); b.setUint32(0, bin.length, true); b.setUint32(4, 0x004e4942, true);
    return join([new Uint8Array(h.buffer), j, new Uint8Array(b.buffer), bin]);
  }
}

export function stl(pos, tri, note) {
  const n = tri.length / 3, out = new Uint8Array(84 + n * 50), dv = new DataView(out.buffer); out.set(text(note.replace(/[^\x20-\x7e]/g, '?')).subarray(0, 80)); dv.setUint32(80, n, true); let o = 84;
  for (let t = 0; t < n; t++) { const p = [0, 1, 2].map(k => [0, 1, 2].map(c => pos[tri[t * 3 + k] * 3 + c])), u = p[1].map((v, k) => v - p[0][k]), v = p[2].map((x, k) => x - p[0][k]), N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...N) || 1; for (const q of [N.map(x => x / l), ...p]) for (let c = 0; c < 3; c++) { dv.setFloat32(o, q[c], true); o += 4; } o += 2; } return out;
}
