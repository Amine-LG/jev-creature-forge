// A trunk or a long snout on any head. It is fused with the muzzle it grows from, in a small fine lattice of its own, and the rest of
// the face is sewn back on: one skin, and the face keeps its sculpted detail.
import { add, boneMatrix, dot, mix, mul, posed, sub, unit } from './pose.js';
import { fuse, rims, rings } from './skin.js';
import { REGION } from './grown.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), turn = (v, a) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], v[2] * Math.cos(a) - v[0] * Math.sin(a)];

// Where the nose of a posed head is, which way it points, and how wide the face is there.
export function muzzle(m, p, h1, swing, eyes = []) {
  const F = turn([0, 0, 1], swing), X = turn([1, 0, 0], swing), n = p.count; let c = [0, 0, 0], s = 0, wide = 0; const on = i => { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] === 1) w += p.weights[i * 4 + j]; return w > .7; }, at = i => [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]];
  for (let i = 0; i < n; i++) { if (!on(i)) continue; const q = at(i); wide = Math.max(wide, Math.abs(dot(sub(q, h1), X))); if (p.regions[i * 24 + REGION.nose] > .5 && !(m.claw[i] < -.5)) { c = add(c, q); s++; } }
  if (s) c = mul(c, 1 / s); else { let z = -9; for (let i = 0; i < n; i++) { const q = at(i), e = sub(q, h1), f = dot(e, F); if (on(i) && Math.abs(dot(e, X)) < .12 * wide && f > z) { z = f; c = q; } } } c = add(c, X, -dot(sub(c, h1), X));
  let half = 0, top = -9, low = 9; for (let i = 0; i < n; i++) { const q = at(i), d = dot(sub(q, c), F); if (!on(i) || d > .1 * wide || d < -.7 * wide) continue; half = Math.max(half, Math.abs(dot(sub(q, c), X))); if (Math.abs(dot(sub(q, c), X)) < .3 * wide) { top = Math.max(top, q[1]); low = Math.min(low, q[1]); } }
  const room = Math.min(9, ...eyes.map(e => { const v = sub(e.at, c), d = Math.hypot(dot(v, X), v[1]); return Math.max(.18 * wide, (d - e.r * 1.15) * .92); })); return { at: c, F, X, wide, half: half || wide * .5, top, low, room };
}

export async function growNose(spec, m, p, face, bone, parent, tag, load, U) {
  const long = spec.kind === 'snout', part = await load(long ? 'arm_snout' : 'arm_trunk'), scale = clamp(spec.scale ?? 1, .4, 2.2), r = Math.min(clamp(face.half * .82, .32 * face.wide, .54 * face.wide) * scale ** .35, face.room), g = r / .094, drop = long ? .18 : .73, F = face.F, from = add(add(face.at, F, -.55 * r), [0, .10 * r, 0]);
  // It ends well above the ground: on a low animal the same length reaches forward instead of down.
  const room = .85 * from[1] / drop, want = (long ? 4.0 : 4.9) * face.wide * scale * (spec.long ?? 1) / .75, K = Math.min(want, room * 1.7), low = Math.min(1, room / K), ahead = 1 + 1.3 * (1 - low);
  const rest = [...part.bones.map(b => b.head), part.bones.at(-1).tail], J = rest.map(q => { const v = sub(q, rest[0]); const d = (spec.droop || 0) * K * Math.min(1, Math.hypot(...v) * 1.1) ** 2; return add(add(from, F, (v[2] - v[1] * (ahead - 1) * .55) * K * ahead - d * .45), [0, v[1] * K * low - d, 0]); }), M = part.bones.map((_, i) => { const w = g * (1 - .10 * i / rest.length); return boneMatrix(rest[i], rest[i + 1], J[i], J[i + 1], [w, w]); }), ids = []; part.bones.forEach((b, i) => ids.push(bone(b.name + tag, i ? ids[i - 1] : parent, J[i], J[i + 1])));
  // A nostril of the light part may miss a corner: it is closed once, so the skin has no hole.
  if (!part.closed) { const more = rims(part.tri).flatMap(l => l.slice(1, -1).flatMap((_, q) => [l[q + 2], l[q + 1], l[0]])); if (more.length) part.tri = Uint32Array.from([...part.tri, ...more]); part.closed = true; }
  const t = posed(part, M, ids); t.owner = m.owner || 0; t.blend = { k: .55 * r, r: 1.5 * r, at: from, w: .1 * U }; t.graft = { at: mix(J[0], J[1], .72), dir: unit(sub(J[2] || J[1], J[0])), margin: .30 * r };
  const head = { ...m, past: null }, back = [1.3, 1.6, 1.0, 1.9, 2.3].map(k => ({ at: add(face.at, F, -k * r), dir: mul(F, -1), margin: .35 * r })).find(c => rings(head, c) === 1); if (back) head.graft = back; else delete head.graft;
  const o = fuse([head, t], r / 7.5, { U }); for (const k of ['pos', 'normal', 'dir', 'claw', 'ao', 'regions', 'joints', 'weights', 'kin', 'duv', 'tri', 'count']) m[k] = o[k]; return ids;
}
