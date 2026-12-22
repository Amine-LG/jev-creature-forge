// Reads the files the Download button makes, without any of the code that wrote them.
export function openGlb(bytes) {
  const b = Buffer.from(bytes), n = b.readUInt32LE(12), doc = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
  const TYPES = { 5121: [Uint8Array, 1], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const read = i => { const a = doc.accessors[i], v = doc.bufferViews[a.bufferView], [T, size] = TYPES[a.componentType], w = WIDE[a.type], step = v.byteStride || w * size, at = (v.byteOffset || 0) + (a.byteOffset || 0), out = new T(a.count * w); for (let k = 0; k < a.count; k++) out.set(new T(Uint8Array.from(bin.subarray(at + k * step, at + k * step + w * size)).buffer), k * w); return out; };
  return { doc, read };
}
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const turn = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
// World place and turn of every joint at every key of one clip, by plain forward kinematics.
export function playClip({ doc, read }, name) {
  const clip = doc.animations.find(a => a.name === name); if (!clip) return null; const parent = []; doc.nodes.forEach((n, i) => (n.children || []).forEach(c => { parent[c] = i; }));
  const tracks = new Map(); let times = []; for (const c of clip.channels) { const s = clip.samplers[c.sampler]; if (c.target.path === 'weights') continue; const t = read(s.input); if (t.length > times.length) times = t; tracks.set(`${c.target.node} ${c.target.path}`, read(s.output)); }
  const joints = doc.skins[0].joints, frames = Array.from(times, (_, k) => { const done = new Map(), at = i => { if (i === undefined) return { p: [0, 0, 0], q: [0, 0, 0, 1], s: 1 }; if (done.has(i)) return done.get(i); const n = doc.nodes[i], T = tracks.get(`${i} translation`), R = tracks.get(`${i} rotation`), p = T ? [...T.subarray(k * 3, k * 3 + 3)] : n.translation || [0, 0, 0], q = R ? [...R.subarray(k * 4, k * 4 + 4)] : n.rotation || [0, 0, 0, 1], o = at(parent[i]), r = { p: turn(o.q, p.map(v => v * o.s)).map((v, j) => v + o.p[j]), q: qmul(o.q, q), s: o.s * (n.scale?.[0] ?? 1) }; done.set(i, r); return r; }; return new Map(joints.map(j => [doc.nodes[j].name, at(j)])); });
  return { times, frames, extras: clip.extras };
}
// While a foot is low it must travel straight back at the speed the clip states. Returns the worst drift of any planted foot, in metres.
export function footSlide(clip) {
  const speed = clip.extras.ground_speed_m_per_s, feet = [...clip.frames[0].keys()].filter(n => /paw|foot|hoof|hand/i.test(n)), rows = {};
  for (const f of feet) { const y = clip.frames.map(m => m.get(f).p[1]), low = Math.min(...y), high = Math.max(...y); let worst = 0, planted = 0, from = null;
    clip.frames.forEach((m, k) => { const p = m.get(f).p, q = m.get(f).q; if (y[k] > low + (high - low) * .02) { from = null; return; } planted++; const z = p[2] + speed * clip.times[k]; if (!from) from = [p[0], z]; worst = Math.max(worst, Math.hypot(p[0] - from[0], z - from[1])); });
    rows[f] = { lift: high - low, planted: planted / y.length, slide: worst }; } return rows;
}
// Every edge of a printable solid is shared by exactly two triangles that run along it in opposite directions.
export function readStl(bytes) {
  const b = Buffer.from(bytes), n = b.readUInt32LE(80), seen = new Map(), P = [], T = new Uint32Array(n * 3), edges = new Map(); let volume = 0, low = Infinity;
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const o = 96 + t * 50 + k * 12, key = b.toString('latin1', o, o + 12); let i = seen.get(key); if (i === undefined) { i = P.length; seen.set(key, i); P.push([b.readFloatLE(o), b.readFloatLE(o + 4), b.readFloatLE(o + 8)]); low = Math.min(low, P[i][2]); } T[t * 3 + k] = i; }
  const up = P.map((_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; let degenerate = 0;
  for (let t = 0; t < n; t++) { const [i, j, k] = T.subarray(t * 3, t * 3 + 3), [a, c, d] = [P[i], P[j], P[k]]; if (i === j || j === k || i === k) degenerate++; volume += (a[0] * (c[1] * d[2] - c[2] * d[1]) - a[1] * (c[0] * d[2] - c[2] * d[0]) + a[2] * (c[0] * d[1] - c[1] * d[0])) / 6; for (const [x, y] of [[i, j], [j, k], [k, i]]) { const key = x < y ? x * 4194304 + y : y * 4194304 + x, e = edges.get(key) || [0, 0]; e[0]++; e[1] += x < y ? 1 : -1; edges.set(key, e); up[find(x)] = find(y); } }
  let boundary = 0, crowded = 0, twisted = 0; for (const [c, d] of edges.values()) { if (c === 1) boundary++; else if (c > 2) crowded++; else if (d) twisted++; } return { triangles: n, boundary, crowded, twisted, degenerate, volume, low, shells: new Set(P.map((_, i) => find(i))).size, header: b.toString('latin1', 0, 80).replace(/\0+$/, '') };
}
