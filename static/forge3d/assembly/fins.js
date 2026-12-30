// Fins, as data in the plan: plan.fins = [{ kind, shape, size, from, to, at, low }] and plan.tail.fin. Each is one closed fold of skin with rays in it,
// rooted under the skin of whatever body it stands on, so a cat can carry a shark's fin and a salmon can lose its own.
//   dorsal, anal      along the back or the belly, from .. to along the spine (0 hips, 1 neck)
//   pectoral, pelvic  a pair on the flanks at `at` along the spine, `low` from -1 (belly) to 1 (back); wide: length of the root
import { fin, REGION, Sheet } from './grown.js';
import { outward } from './flesh.js';
import { add, cross, dot, len, mix, mul, sub, unit } from './pose.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), bump = (s, at, a = 1, b = 1) => s < at ? Math.max(0, s / at) ** a : Math.max(0, (1 - s) / (1 - at)) ** b;
// Height along the root, 0 the rear end and 1 the front.
const EDGE = {
  soft: { profile: s => Math.max(.06, bump(s, .62, .55, .7)), lean: .55, lag: .20, rays: 11, dent: .09 },
  spiny: { profile: s => Math.max(.05, .55 * bump(s, .35, .6, 1) + .62 * bump(s, .80, 1.3, .7)), lean: .35, lag: .12, rays: 12, dent: .30 },
  shark: { profile: s => Math.max(.03, bump(s, .40, 1.5, .92)), lean: .62, lag: .42, rays: 3, dent: .02, thick: .075 },
  low: { profile: s => Math.max(.05, bump(s, .5, .5, .5)), lean: .9, lag: .15, rays: 16, dent: .05 },
};
// Three bones along the root, from the rear to the front, let it ripple.
export function bodyFin(D, n, { back, under, U, bone }) {
  const E = EDGE[D.shape] || EDGE.soft, side = D.kind === 'anal' ? under : back, a = D.from ?? .2, b = D.to ?? .7, pts = [0, .2, .4, .6, .8, 1].map(t => side(a + (b - a) * t)), sunk = .010 * U;
  const size = (D.size ?? .16) * U, at = [.17, .5, .83], ids = at.map((s, k) => { const q = side(a + (b - a) * s), p = add(q.p, q.n, -sunk); return bone(`crest#${n}.${k}`, q.bone, p, add(p, unit(add(q.n, q.back, D.lean ?? E.lean)), size)); });
  const held = s => { const t = clamp((s - at[0]) / (at[1] - at[0]), 0, 2), k = Math.min(1, Math.floor(t)), w = t - k; return w < .001 ? [[ids[k], 1]] : w > .999 ? [[ids[k + 1], 1]] : [[ids[k], 1 - w], [ids[k + 1], w]]; };
  return fin({ root: pts.map(q => add(q.p, q.n, -sunk)), rise: pts.map(q => unit(add(q.n, q.back, D.lean ?? E.lean))), size, profile: E.profile, lag: E.lag, rays: D.rays ?? E.rays, dent: E.dent, thick: E.thick ?? .035, bones: held });
}
// One pair of side fins. Each has a bone of its own, so that it can fan.
export function pairFin(D, n, { spine, U, mesh, bone, ids, details }) {
  const at = clamp(D.at ?? .8, 0, 1) * 5.6, i = Math.min(5, Math.floor(at)), c = mix(spine[i], spine[i + 1], at - i), F = unit(sub(spine[i + 1], spine[i])), Y = unit([0, F[2], -F[1]]), stiff = D.shape === 'blade', low = D.low ?? -.35, wide = (D.wide ?? (stiff ? .13 : .075)) * U, size = (D.size ?? .2) * U, out = [];
  for (const side of [1, -1]) {
    const dir = unit(add(mul([side, 0, 0], Math.cos(low * 1.45)), Y, Math.sin(low * 1.45))), skin = q => add(q, dir, Math.max(.004 * U, outward([mesh], q, dir) - .012 * U)), root = [-.5, -.17, .17, .5].map(t => skin(add(c, F, t * wide))), mid = mix(root[1], root[2], .5);
    const away = unit(add(add(mul(dir, stiff ? 1 : .62), F, stiff ? -.62 : -.85), Y, D.droop ?? (stiff ? -.10 : -.12))), rise = [0, .33, .66, 1].map(t => stiff ? unit(add(away, F, -.35 + .5 * t)) : unit(add(add(away, F, .55 * (t - .5)), Y, .9 * (t - .5)))), id = bone(`fin#${n}${side > 0 ? '.L' : '.R'}`, ids[Math.min(5, i)], mid, add(mid, away, size));
    details.push(fin({ root, rise, size, profile: stiff ? s => Math.max(.03, bump(s, .74, 1.5, .55)) : s => .52 + .48 * Math.sin(Math.PI * clamp(.18 + .72 * s, 0, 1)), lag: stiff ? .22 : 0, rays: stiff ? 3 : D.rays ?? 8, dent: stiff ? .02 : .10, thick: stiff ? .060 : .030, N: 30, M: 12, bones: () => [[id, 1]] })); out.push({ bone: id, side, kind: D.kind, stiff });
  }
  return out;
}
// The fin at the end of a tail: every ray starts at the narrow end of the tail and fans out. half: how far the rays spread, in radians.
const FAN = {
  fork: { half: [.92, .92], r: s => .40 + .60 * Math.abs(2 * s - 1) ** 1.25, rays: 13, bend: .16, dent: .05 },
  round: { half: [1.0, 1.0], r: s => .86 + .14 * Math.sin(Math.PI * s), rays: 11, bend: .05, dent: .09 },
  veil: { half: [1.15, 1.15], r: s => .72 + .42 * Math.abs(2 * s - 1) ** 1.1, rays: 13, bend: .55, dent: .10 },
  shark: { half: [.86, .98], r: s => .34 + .82 * Math.max(0, 2 * s - 1) ** 1.2 + .40 * Math.max(0, 1 - 2 * s) ** 1.2, rays: 3, bend: .20, dent: .01, thick: .045 },
  flukes: { half: [1.20, 1.20], r: s => .36 + .64 * Math.abs(2 * s - 1) ** .85 - .10 * Math.exp(-(((s - .5) / .05) ** 2)), rays: 2, bend: .42, dent: .0, thick: .060 },
  // The two hind feet of a seal, held together and split down the middle.
  hindFeet: { half: [.53, .53], r: s => .12 + .88 * Math.sin(Math.PI * s) ** .35 * (1 - Math.exp(-(((s - .5) / .065) ** 2))), rays: 10, bend: .10, dent: .045, thick: .075 },
};
FAN.fish = FAN.fork;
export function tailFin({ kind, tip, out, root, size, bone, level = false }) {
  const E = FAN[kind] || FAN.fork, up = level ? [1, 0, 0] : unit(sub([0, 1, 0], mul(out, out[1]))), T = [0, .2, .4, .5, .6, .8, 1], ang = s => s < .5 ? -E.half[1] * (1 - 2 * s) : E.half[0] * (2 * s - 1);
  return fin({ root: T.map(s => add(add(tip, up, (2 * s - 1) * root), out, -.10 * size)), rise: T.map(s => add(mul(out, Math.cos(ang(s))), up, Math.sin(ang(s)))), size, profile: E.r, lag: 0, back: mul(out, E.bend), rays: E.rays, dent: E.dent, thick: E.thick ?? .030, N: 60, M: 16, bones: () => [[bone, 1]], region: 'tail' });
}
// The fin of an eel: from the middle of the back round the tip of the tail and forward again under the belly, without a gap.
export function ribbonFin({ path, half, ids, size, up }, back, under, U) {
  const N = path.length, at = t => { const i = Math.min(N - 1, Math.max(0, Math.round(t * (N - 1)))), T = unit(sub(path[Math.min(N - 1, i + 1)], path[Math.max(0, i - 1)])), y = unit(sub(up, mul(T, dot(up, T)))); return { p: path[i], T, y, r: half(t), bone: ids[Math.min(ids.length - 1, Math.floor(t * ids.length))] }; };
  const list = [], push = (p, d, bone) => list.push({ p, d, bone }); for (const t of [.62, .45, .30, .15, .04]) { const q = back(t); push(add(q.p, q.n, -.008 * U), unit(add(q.n, q.back, .35)), q.bone); }
  for (const t of [.25, .45, .65, .82, .94]) { const q = at(t); push(add(q.p, q.y, q.r * .8), unit(add(q.y, q.T, .35)), q.bone); } { const q = at(1); push(q.p, q.T, q.bone); } for (const t of [.94, .82, .65, .45, .25]) { const q = at(t); push(add(q.p, q.y, -q.r * .8), unit(add(mul(q.y, -1), q.T, .35)), q.bone); }
  for (const t of [.04, .15, .30]) { const q = under(t); push(add(q.p, q.n, -.008 * U), unit(add(q.n, q.back, .35)), q.bone); }
  return fin({ root: list.map(q => q.p), rise: list.map(q => q.d), size: size * U, profile: s => Math.min(1, .15 + 6 * s, .15 + 6 * (1 - s)), lag: 0, rays: 44, dent: .05, thick: .05, N: 150, M: 8, bones: s => { const x = s * (list.length - 1), i = Math.min(list.length - 2, Math.floor(x)); return [[list[i].bone, 1 - x + i], [list[i + 1].bone, x - i]]; }, region: 'tail' });
}
// A crayfish's fan: a middle plate and two pairs beside it, each hard and round.
export function plateFan({ tip, out, size, bone, claw = 0 }) {
  const plates = [[0, .82, .30], [.52, .92, .30], [-.52, .92, .30], [1.0, .86, .28], [-1.0, .86, .28]]; void claw; const X = unit(cross([0, 1, 0], out)), n = cross(out, X);
  return plates.map(([a, l, w], i) => { const d = unit(add(mul(out, Math.cos(a)), X, Math.sin(a))), e = cross(n, d), from = add(add(tip, X, Math.sin(a) * .10 * size), n, (i ? -.012 - .008 * (i > 2) : .004) * size); return fin({ root: [-1, -.4, .4, 1].map(t => add(from, e, t * w * .42 * size)), rise: [-1, -.4, .4, 1].map(t => unit(add(d, e, t * .42))), size: l * size, profile: s => .74 + .26 * Math.sin(Math.PI * s), lag: 0, rays: 4, dent: .03, thick: .035, N: 18, M: 8, bones: () => [[bone, 1]], region: 'tail' }); });
}
// Short thorns all over a body, evenly spread, each leaning back a little.
export function prickles(D, mesh, bones, U) {
  const S = new Sheet(), gap = (D.gap ?? .062) * U, L = (D.size ?? .045) * U, taken = [], P = mesh.pos, N = mesh.normal, n = P.length / 3; for (let k = 0; k < n && taken.length < (D.many || 170); k++) { const i = (k * 7919) % n, p = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], m = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; if (Math.hypot(...m) < .5 || taken.some(q => Math.abs(q[0] - p[0]) < gap && Math.abs(q[1] - p[1]) < gap && Math.abs(q[2] - p[2]) < gap && len(sub(q, p)) < gap)) continue; taken.push(p);
    const d = D.straight ? m : unit(add(m, [0, .05, -.45])), b = [0, 1, 2, 3].map(j => [mesh.joints[i * 4 + j], mesh.weights[i * 4 + j]]).filter(q => q[1] > .02), at = [-.25, .3, .75, 1].map(t => add(p, d, L * t)); S.tube(at, s => { const r = L * ((D.thin ?? .13) * (1 - s) + .004); return [r, r]; }, () => ({ region: REGION.nose, claw: 1, dir: d, bones: b }), 5, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0]); }
  void bones; return S.v.length ? { ...S.build(), grown: 3 } : null;
}
