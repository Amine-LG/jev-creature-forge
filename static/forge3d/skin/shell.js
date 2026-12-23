// A second surface laid over part of the skin: a helmet on a skull, cloth on a body. The part is chosen by a number at every corner
// (inside where it is above zero), and each triangle is cut along the line where that number is zero, so an edge is one smooth
// hem and never a row of teeth. The new corners move with the bones of the skin under them. Plain arithmetic, no DOM.
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

// body: pos, normal, joints, weights, tri. field(i): above zero inside. Returns the corners and triangles of the part inside,
// each corner with the skin corners it came from (a, b, t), so that anything known about the skin can be read for it.
export function cut(body, field) {
  const n = body.count, f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = field(i);
  const from = [], tri = [], seen = new Map(), at = (a, b, t) => { from.push([a, b, t]); return from.length - 1; };
  const own = a => { let k = seen.get(a); if (k === undefined) seen.set(a, k = at(a, a, 0)); return k; };
  const edge = (a, b) => { if (a > b) [a, b] = [b, a]; const key = n + a * n + b; let k = seen.get(key); if (k === undefined) seen.set(key, k = at(a, b, f[a] / (f[a] - f[b]))); return k; };
  const T = body.tri; for (let t = 0; t < T.length; t += 3) {
    const v = [T[t], T[t + 1], T[t + 2]], inside = v.map(i => f[i] > 0); if (!inside[0] && !inside[1] && !inside[2]) continue;
    const poly = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (inside[k]) poly.push(own(a)); if (inside[k] !== inside[(k + 1) % 3]) poly.push(edge(a, b)); }
    for (let k = 2; k < poly.length; k++) tri.push(poly[0], poly[k - 1], poly[k]);
  }
  return { from, tri };
}

// The cut part as a surface of its own, `off` outward from the skin. smooth: rounds off what lies under it (a helmet is not a second
// face), never letting it sink back towards the skin.
export function lay(body, { from, tri }, off, smooth = 0) {
  const n = from.length, pos = new Float32Array(n * 3), normal = new Float32Array(n * 3), joints = new Uint16Array(n * 4), weights = new Float32Array(n * 4), deep = typeof off === 'function' ? off : () => off;
  for (let i = 0; i < n; i++) {
    const [a, b, t] = from[i], N = unit(...[0, 1, 2].map(c => body.normal[a * 3 + c] * (1 - t) + body.normal[b * 3 + c] * t)), d = deep(i, a, b, t);
    for (let c = 0; c < 3; c++) { normal[i * 3 + c] = N[c]; pos[i * 3 + c] = body.pos[a * 3 + c] * (1 - t) + body.pos[b * 3 + c] * t + N[c] * d; }
    const share = new Map(); for (const [v, w] of [[a, 1 - t], [b, t]]) for (let j = 0; j < 4; j++) { const q = body.weights[v * 4 + j] * w; if (q > 0) share.set(body.joints[v * 4 + j], (share.get(body.joints[v * 4 + j]) || 0) + q); }
    const best = [...share].sort((p, q) => q[1] - p[1]).slice(0, 4), all = best.reduce((s, q) => s + q[1], 0) || 1; best.forEach(([j, w], k) => { joints[i * 4 + k] = j; weights[i * 4 + k] = w / all; });
  }
  if (smooth) {
    const near = Array.from({ length: n }, () => new Set()), edges = new Map(); for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = tri[t + k], b = tri[t + (k + 1) % 3]; near[a].add(b); near[b].add(a); const key = a < b ? a * n + b : b * n + a; edges.set(key, (edges.get(key) || 0) + 1); }
    const rim = new Uint8Array(n); for (const [key, many] of edges) if (many === 1) rim[Math.floor(key / n)] = rim[key % n] = 1; const first = pos.slice();
    for (let round = 0; round < smooth; round++) { const was = pos.slice(); for (let i = 0; i < n; i++) { if (rim[i] || !near[i].size) continue; for (let c = 0; c < 3; c++) { let s = 0; for (const j of near[i]) s += was[j * 3 + c]; pos[i * 3 + c] = was[i * 3 + c] * .35 + s / near[i].size * .65; } let out = 0; for (let c = 0; c < 3; c++) out += (pos[i * 3 + c] - first[i * 3 + c]) * normal[i * 3 + c]; if (out < 0) for (let c = 0; c < 3; c++) pos[i * 3 + c] -= out * normal[i * 3 + c]; } }
  }
  return { pos, normal, joints, weights, tri: Uint32Array.from(tri) };
}

// The open edges of a surface as lines of corner numbers, each running round one opening.
export function hems({ tri }) {
  const next = new Map(), seen = new Set(), key = (a, b) => a * 1e7 + b; for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) seen.add(key(tri[t + k], tri[t + (k + 1) % 3]));
  for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = tri[t + k], b = tri[t + (k + 1) % 3]; if (!seen.has(key(b, a))) next.set(a, b); }
  const out = []; while (next.size) { let a = next.keys().next().value; const line = [a]; while (next.has(a)) { const b = next.get(a); next.delete(a); line.push(a = b); } if (line.length > 3) out.push(line); }
  return out;
}
