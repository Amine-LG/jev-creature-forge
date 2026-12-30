// People: one body whose parts can change shape. A part with `moves` knows, for every shape axis, where its corners go (deltas), where its
// joints, sockets and eyes go (moves) and how much taller or shorter the whole figure gets (tall). `figure` in the plan says how much of
// each (backend/people.py). The part that comes out is an ordinary part, so nothing behind this line knows that it was mixed.
const plus = (p, d, w, at = 0) => [p[0] + d[at] * w, p[1] + d[at + 2] * w, p[2] - d[at + 1] * w];          // files are Z-up, bodies are Y-up
export function shaped(part, figure) {
  if (!part.moves || !figure) return part; const mix = Object.entries(figure.axes || {}).filter(([k, w]) => w && part.tall), pos = Float32Array.from(part.pos), bones = part.bones.map(b => ({ ...b })), out = { ...part, pos, bones, sockets: part.sockets && { ...part.sockets } }; let height = 1;
  for (const [k, w] of mix) {
    height += (part.tall[k] || 0) * w; const d = part.deltas[k], m = part.moves[k]; if (!d || !m) continue; for (let i = 0; i < pos.length; i++) pos[i] += d[i] * w;
    bones.forEach((b, i) => { b.head = plus(b.head, m.bones[i], w); b.tail = plus(b.tail, m.bones[i], w, 3); }); if (m.eyeRadius) out.eyeRadius += m.eyeRadius * w;
    for (const s of ['eye', 'horn']) if (m[s] && out[s]) out[s] = plus(out[s], m[s], w); if (out.sockets) for (const s of Object.keys(out.sockets)) if (m[s]) out.sockets[s] = plus(out.sockets[s], m[s], w);
  }
  if (part.eye) out.cuts = [-.5, -.35, -.7, -1, 0, .4];          // where the head is sewn on: below the chin, whatever its shape, and a chin hangs lower than the top of its neck
  out.height = Math.max(.2, height * (figure.room || 1)); return out;
}
// The same loader, for this one person. The mixed parts are kept as long as the loader is.
export const figured = (load, figure) => { if (!figure) return load; const made = new Map(); return name => { if (!made.has(name)) made.set(name, load(name).then(p => shaped(p, figure))); return made.get(name); }; };
