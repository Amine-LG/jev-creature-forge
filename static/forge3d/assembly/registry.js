// Parts that are sculpted by rule while the body is built, instead of being read from a file.
// name -> async ({ name, load, REGION, height }) => part. The names follow the files: head_frog, trunk_beetle, leg_mantis, wing_moth ...
// Each book is a small list of such entries; the sculpting code itself is imported only when a plan asks for the part:
//   export const others = { head_frog: c => import('./other-frog.js').then(m => m.head(c)) };
// A part made here is used exactly like one from a file: it joins the one skin, stretches, takes a colour, is swapped and removed.
//
// What a maker returns (everything in body axes: y up, facing +z, +x the creature's left; the left limb only, the right one is mirrored):
//   pos      n*3, one closed surface                    tri      m*3, seen from outside counter-clockwise
//   bones    [{ name, parent, head: [x,y,z], tail }]    joints, weights   n*4 each (left out: everything on bone 0)
//   regions  n*24 by grown.js REGION (left out: saddle above, belly below, flank between)
//   height   how tall the whole animal is in these units (.75); a part is scaled by plan.unit / height
// By kind:
//   head   bones 0 neck2 (its tail is where the neck ends), 1 head, 2 and 3 ears (added when missing), 4+ extra ones such as feelers
//          eye [x,y,z], eyeRadius, gaze [x,y,z] of the left eye; leave them out for a face without eyes. horn [x,y,z]: where horns stand
//   trunk  bones 0 to 3 pelvis to chest, 4 and 5 the neck, 6 and 7 the shoulder blades (added when missing); sockets { fore, hind, tail } on the left side
//   leg    bones hip or shoulder to toe, the last one the foot; arm the same to the hand; tail and feeler from root to tip
// Optional: normal, dir (where hair or grain runs), claw (1 horn, -1 ivory), ao, cap (1 on a cut end), deltas { axis: n*3 }, donor, beaked, squint.
import { normals } from './pose.js';
import { insects } from './insect-parts.js';
import { aliens } from './alien-parts.js';
import { others } from './other-parts.js';
import { waters } from './water-parts.js';
export const grownParts = { ...insects, ...aliens, ...others, ...waters };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick = (v, T, n, fill = 0) => v ? v instanceof T ? v : T.from(v) : new T(n).fill(fill);
export function complete(p, name) {
  const [kind, donor] = name.split(/_(.*)/s), n = p.pos.length / 3, pos = pick(p.pos, Float32Array), tri = pick(p.tri, Uint32Array), normal = pick(p.normal ?? normals(pos, tri), Float32Array), bones = p.bones.map(b => ({ ...b }));
  if (kind === 'head') for (const s of [1, -1]) if (bones.length < (s > 0 ? 3 : 4)) { const h = bones[1].head, x = s * .04; bones.push({ name: s > 0 ? 'ear.L' : 'ear.R', parent: 1, head: [x, h[1] + .04, h[2]], tail: [x * 1.5, h[1] + .06, h[2]] }); }
  if (kind === 'trunk') for (const s of [1, -1]) if (bones.length < (s > 0 ? 7 : 8)) { const h = bones[3].head, f = p.sockets?.fore || [.05, h[1], h[2]]; bones.push({ name: s > 0 ? 'scapula.L' : 'scapula.R', parent: 3, head: [s * f[0] * .3, f[1], f[2]], tail: [s * f[0], f[1], f[2]] }); }
  let weights = p.weights; if (!weights) { weights = new Float32Array(n * 4); for (let i = 0; i < n; i++) weights[i * 4] = 1; }
  let regions = p.regions; if (!regions) { regions = new Float32Array(n * 24); for (let i = 0; i < n; i++) { const y = normal[i * 3 + 1], up = clamp((y - .1) / .5, 0, 1), low = clamp((-y - .3) / .4, 0, 1); regions[i * 24 + 22] = up; regions[i * 24 + 21] = low; regions[i * 24 + 23] = 1 - up - low; } }
  let dir = p.dir; if (!dir) { dir = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const N = [normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]], g = [0, -.35, -1], d = N[0] * g[0] + N[1] * g[1] + N[2] * g[2], q = g.map((v, k) => v - N[k] * d), l = Math.hypot(...q) || 1; for (let k = 0; k < 3; k++) dir[i * 3 + k] = q[k] / l; } }
  return { height: .75, axes: Object.keys(p.deltas || {}), sockets: undefined, ...p, donor: p.donor || donor, kind, part: name, name, count: n, pos, tri, normal, bones, dir: pick(dir, Float32Array), claw: pick(p.claw, Float32Array, n), ao: pick(p.ao, Float32Array, n, 1), cap: pick(p.cap, Float32Array, n), regions: pick(regions, Float32Array), joints: pick(p.joints, Float32Array, n * 4), weights: pick(weights, Float32Array), deltas: p.deltas || {} };
}
