// Plan in, living body out. The plan (made by code from Jev's answers) names a body scheme, parts, sockets and proportions, never an animal.
// One skeleton is laid out first. Parts and muscles are then placed on it as volumes and fused into a single skin.
import { beak, fin, REGION, spines, stalk } from './grown.js';
import { mirrored, outward, strap } from './flesh.js';
import { border, fuse, rings, shorten } from './skin.js';
import { add, apply, boneMatrix, cross, dot, len, mix, mul, normals, pitch, posed, radius, sub, unit } from './pose.js';
import { ring } from './arms.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const roll = (v, a) => [v[0] * Math.cos(a) + v[1] * Math.sin(a), v[1] * Math.cos(a) - v[0] * Math.sin(a), v[2]];     // positive drops the +X side

export async function assemble(plan, load, detail = 1) { try { return await grow(plan, load, detail, true); } catch (e) { if (!/sewn/.test(e.message)) throw e; if (globalThis.FORGE_LOG) console.log(e.message); return grow(plan, load, detail, false); } }

// A run of spine with its own ribs and girth: the barrel of a horse, the upright trunk of a person, the body of an owl.
async function torso(T, load, U, bone, { origin = [0, 0, 0], parent = -1, tag = '' } = {}) {
  const part = await load(T.part), s = U * (T.size ?? 1) / part.height, rest = part.bones.slice(0, 6).map(b => b.head); rest.push(part.bones[5].tail);
  const N = T.neck || {}, lift = T.pitch || 0, joints = [origin]; let at = origin; for (let i = 0; i < 6; i++) { const neck = i >= 4, seg = sub(rest[i + 1], rest[i]), bend = neck ? lift * (part.upright ? 1 : .35) + (N.pitch || 0) * (i === 4 ? .6 : 1) : lift + (T.arch || 0) * (1.2 - i * .8); at = add(at, pitch(mul(seg, s * (neck ? N.length ?? 1 : T.length ?? 1)), bend)); joints.push(at); }
  const g = i => { const t = clamp(i / 3, 0, 1), k = (T.hips ?? 1) * (1 - t) + (T.chest ?? 1) * t; return i >= 4 ? [s * (N.girth ?? 1) * (T.width ?? 1) ** .5, s * (N.girth ?? 1)] : [s * k * (T.width ?? 1), s * k * (T.depth ?? 1)]; }, mats = joints.slice(0, 6).map((h, i) => boneMatrix(rest[i], rest[i + 1], h, joints[i + 1], g(i)));
  const o = { part, s, joints, mats, spec: T, local: (k, p) => apply(mats[k], p), move(d) { for (const j of new Set(joints)) for (let c = 0; c < 3; c++) j[c] += d[c]; for (const m of mats) for (let c = 0; c < 3; c++) m[9 + c] += d[c]; } };
  joints[0] = [...origin]; return o;
}

async function grow(plan, load, detail, graft) {
  const U = plan.unit, bones = [], meshes = [], details = [], zones = [], carve = [], flesh = [], legs = [], arms = [], chains = [], eyes = [], sockets = {}, bone = (name, parent, head, tail) => bones.push({ name, parent, head, tail }) - 1, h = U / 118 / Math.max(.4, detail) * (plan.ring ? 1.22 : 1);
  const T = plan.trunk, base = await torso(T, load, U, bone), L = plan.limbs || [], R = plan.ring, soft = l => l.part === 'flipper', on = l => l.on === 'rise' ? upper : base, grounded = L.filter(l => l.role === 'leg' && !soft(l)); let upper = null;
  const parts = await Promise.all(L.map(l => soft(l) ? null : load(l.part))), sock = l => { const B = on(l), f = B.local(3, B.part.sockets.fore), q = B.local(0, B.part.sockets.hind), p = mix(q, f, l.at ?? 1); p[0] *= l.spread ?? 1; return p; };
  // Stand the body on its legs: the trunk is lowered or raised until the longest pair just reaches the ground.
  const lift = R ? R.stand * U - base.joints[0][1] : grounded.length ? Math.max(...L.map((l, i) => l.role === 'leg' && !soft(l) && l.on !== 'rise' ? parts[i].bones[0].head[1] * (U / parts[i].height) * (l.length ?? 1) * (1 - .45 * (l.splay || 0)) - sock(l)[1] : -9)) : (plan.stand ?? .42) * U - Math.min(...L.filter(l => l.on !== 'rise').map(l => sock(l)[1]), 0); base.move([0, lift, 0]);
  // A torso that brings its own arms: they are posed with it, so the shoulder stretches like skin instead of being joined.
  const reach = (B, tag) => { const l = { drop: .3, bend: .3, swing: 0, ...(B.spec.arms || {}) }, r = B.part.bones.slice(8, 12), R0 = [...r.map(b => b.head), r[3].tail], f = B.s * (l.length ?? 1); let a = B.local(3, B.part.sockets.fore); const J = [a]; for (let n = 0; n < 4; n++) { a = add(a, pitch(roll(mul(sub(R0[n + 1], R0[n]), f), l.drop * (n ? .8 : 1)), l.swing + (n ? l.bend : 0))); J.push(a); }
    const out = { mats: [], ids: [] }; for (const side of [1, -1]) { const flip = q => [q[0] * side, q[1], q[2]], ids = []; J.slice(0, 4).forEach((q, n) => { ids.push(bone(r[n].name.replace(/\.L$/, '') + tag + (side > 0 ? '.L' : '.R'), n ? ids[n - 1] : B.sc[side > 0 ? 0 : 1], flip(q), flip(J[n + 1]))); const w = B.s * (l.thick ?? 1); out.mats.push(boneMatrix(flip(R0[n]), flip(R0[n + 1]), flip(q), flip(J[n + 1]), [w, w])); }); out.ids.push(...ids); arms.push({ bones: ids, parent: B.sc[side > 0 ? 0 : 1], front: true, side, pair: 0, at: 1 }); }
    out.bare = m => { const w = i => { let s = 0; for (let j = 0; j < 4; j++) if (B.part.joints[i * 4 + j] >= 8) s += B.part.weights[i * 4 + j]; return s; }, keep = []; for (let t = 0; t < m.tri.length; t += 3) if (Math.max(w(m.tri[t]), w(m.tri[t + 1]), w(m.tri[t + 2])) < .4) keep.push(m.tri[t], m.tri[t + 1], m.tri[t + 2]); return { ...m, tri: Uint32Array.from(keep) }; };
    out.cuts = () => [0, 1].map(k => { const side = k ? -1 : 1, mine = new Float32Array(B.part.count), base_ = 8 + k * 4; for (let i = 0; i < mine.length; i++) for (let j = 0; j < 4; j++) { const b = B.part.joints[i * 4 + j]; if (b >= base_ && b < base_ + 4) mine[i] += B.part.weights[i * 4 + j]; } const p = q => [q[0] * side, q[1], q[2]]; return { at: p(mix(J[1], J[2], .45)), dir: p(unit(sub(J[2], J[1]))), margin: .025 * U * (B.spec.size ?? 1), mine }; }); return out; };
  const settleBones = (B, parent, tag = '') => { B.ids = []; B.joints.slice(0, 6).forEach((q, i) => B.ids.push(bone(B.part.bones[i].name + tag, i ? B.ids[i - 1] : parent, q, B.joints[i + 1]))); B.sc = [6, 7].map(i => bone(B.part.bones[i].name + tag, B.ids[3], B.local(3, B.part.bones[i].head), B.local(3, B.part.bones[i].tail))); B.arm = B.part.armed ? reach(B, tag) : { mats: [], ids: [] }; B.mesh = posed(B.part, [...B.mats, B.mats[3], B.mats[3], ...B.arm.mats], [...B.ids, ...B.sc, ...B.arm.ids]); B.bare = B.arm.bare ? B.arm.bare(B.mesh) : B.mesh; if (graft && B.arm.cuts) B.mesh.graft = B.arm.cuts(); B.donor = B.part.donor; B.mesh.owner = B.spec.owner || 0; meshes.push(B.mesh); };
  settleBones(base, -1);

  // --- a second torso rising from the first: its hips sink into the chest it grows from
  if (plan.rise) {
    const Q = plan.rise; upper = await torso(Q, load, U, bone); const seat = add(base.joints[4], [0, (Q.seat?.[0] ?? 0) * U, (Q.seat?.[1] ?? 0) * U]); upper.move(sub(seat, upper.joints[0])); settleBones(upper, base.ids[3], '.up'); const pelvis = upper.joints[0], w = outward([upper.bare], upper.joints[1], [1, 0, 0]);
    upper.mesh.blend = { k: .13 * U, r: w * 1.7, at: add(pelvis, [0, -.01 * U, 0]), w: .1 * U }; const both = [base.mesh, upper.bare];
    // The flanks sweeping back over the shoulders, the back running on into the withers.
    const waist = upper.joints[2], hip = upper.joints[0], chest = base.joints[3], shoulder = base.local(3, base.part.sockets.fore), onto = (c, d) => add(c, unit(d), outward(both, c, unit(d))), onUp = (c, d) => add(c, unit(d), outward([upper.bare], c, unit(d))), onLow = (c, d) => add(c, unit(d), outward([base.mesh], c, unit(d)));
    const S = o => { const v = strap(both, o); flesh.push(v); if (Math.abs(v.path[4][0]) > .004 * U) flesh.push(mirrored(v)); };
    S({ from: onUp(waist, [1, .05, .35]), to: onLow(shoulder, [1, .25, .35]), core: t => mix(waist, add([0, shoulder[1], shoulder[2]], [0, .02 * U, 0]), t), r: .085 * U, belly: .6 });
    S({ from: onUp(waist, [1, .05, -.35]), to: onLow(add(chest, [0, .02 * U, -.10 * U]), [1, .55, -.1]), core: t => mix(waist, add(chest, [0, 0, -.10 * U]), t), r: .085 * U, belly: .5 });
    S({ from: onUp(mix(upper.joints[2], upper.joints[3], .7), [.24, 0, -1]), to: onLow(add(base.joints[2], [0, 0, .02 * U]), [.20, 1, 0]), core: t => mix(upper.joints[3], base.joints[2], ease(t)), r: .062 * U, belly: .55, n: 13 });
  }
  const top = upper || base, neckR = radius(top.mesh.pos, mix(top.joints[5], top.joints[6], .25), sub(top.joints[6], top.joints[5]), .05 * U * (top.spec.size ?? 1));

  // --- heads
  for (const [n, H] of (plan.heads || []).entries()) {
    const p = await load(H.part), [nb, hb] = p.bones, r0 = radius(p.pos, mix(nb.head, nb.tail, .25), sub(nb.tail, nb.head), .05 * p.height), hs0 = U / p.height * (H.size ?? 1),
      hs = r0 && p.donor !== top.donor ? clamp(neckR / r0 / 1.18, hs0, hs0 * 1.55) : hs0,          // a head is never lost in a neck much wider than itself: it grows to carry it
      nose = sub(hb.tail, hb.head), root = top.joints[5], h1 = top.joints[6], tip = add(h1, pitch(mul(nose, hs), H.pitch || 0)), own_ = p.donor === top.donor && Math.abs(hs0 / top.s - 1) < .02, k = own_ ? hs : r0 ? neckR / r0 : hs;
    const earless = H.ears === 0, nm = boneMatrix(nb.head, nb.tail, root, h1, [k, k]), hm = boneMatrix(hb.head, hb.tail, h1, tip, [hs, hs]), hi = bone(n ? `head${n + 1}` : 'head', top.ids[5], h1, tip), ears = [2, 3].map(i => bone(p.bones[i].name + (n ? n + 1 : ''), hi, apply(hm, p.bones[i].head), apply(hm, p.bones[i].tail)));
    const gone = [2, 3].map(i => { const q = p.bones[i].head, c = [q[0] * .72, q[1] - .035 * p.height, q[2]], m = new Float64Array(12); for (let r = 0; r < 3; r++) { for (let k = 0; k < 3; k++) m[r * 3 + k] = hm[r * 3 + k] * .06; const o = apply(hm, c); m[9 + r] = o[r] - (m[r * 3] * q[0] + m[r * 3 + 1] * q[1] + m[r * 3 + 2] * q[2]); } return m; });
    // Wide ears: the sculpted range covers a little, the ear bone does the rest, so the skull between the ears never tears.
    const wide = H.axes?.ear_width || 0, W = Math.min(wide, 0), grow = 1 + (wide - W) * .32, wider = [2, 3].map(i => { const b = p.bones[i], q = apply(hm, b.head), t = apply(hm, b.tail); return boneMatrix(b.head, b.tail, q, t, [hs * grow, hs * grow]); });
    const m = posed(p, [nm, hm, ...(earless ? gone : grow > 1.01 ? wider : [hm, hm])], [top.ids[5], hi, ...ears], { axes: { ...H.axes, ear_width: W } }); if (p.donor !== top.donor) { const D = sub(h1, root), L = len(D) || 1, d = mul(D, 1 / L); for (let i = 0; i < m.pos.length; i += 3) { const q = [m.pos[i] - root[0], m.pos[i + 1] - root[1], m.pos[i + 2] - root[2]], h = dot(q, d) / L; let neck = 0; for (let j = 0; j < 4; j++) if (p.joints[i / 3 * 4 + j] === 0) neck += p.weights[i / 3 * 4 + j]; if (h > .42 || h < -1.5 || neck < .3) continue; const f = 1 - .38 * (1 - ease(h / .42)) * ease((neck - .3) / .5); for (let j = 0; j < 3; j++) { const on = d[j] * h * L; m.pos[i + j] = root[j] + on + (q[j] - on) * f; } } }          // the borrowed neck narrows into the body it joins, so its open end never shows
    m.owner = H.owner || 0; m.blend = { k: own_ && p.donor !== 'owl' ? .004 * U : .06 * U * (top.spec.size ?? 1) ** .5 * (own_ ? 1.1 : 1), r: Math.max(.16 * U * (H.size ?? 1), neckR * (own_ ? 2 : 1.4)), at: mix(root, h1, .3), w: .07 * U }; meshes.push(m);
    const lo = [9, 9, 9], hi_ = [-9, -9, -9]; for (let i = 0; i < p.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] >= 1) w += p.weights[i * 4 + j]; if (w > .6) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], m.pos[i * 3 + c]); hi_[c] = Math.max(hi_[c], m.pos[i * 3 + c]); } } const mid = mix(lo, hi_, .5), across = Math.max(...sub(hi_, lo)), carved = carve.length;
    const shift = eyeShift(p, H.axes), own = p.eye ? [1, -1].map(side => { const e = add(p.eye, shift), gz = p.gaze || [.64, .1, .77]; return { bone: hi, at: apply(hm, [e[0] * side, e[1], e[2]]), r: p.eyeRadius * hs, dir: unit(pitch([gz[0] * side, gz[1], gz[2]], H.pitch || 0)), side }; }) : [];
    if (earless) for (const i of [2, 3]) { const c = apply(hm, p.bones[i].head), Q = .036 * U * (H.size ?? 1); c[0] *= .66; c[1] -= .034 * U * (H.size ?? 1); carve.push({ at: c, r: Q * 1.6, apply: (S, x, y, z) => { const d = Math.hypot(x - c[0], y - c[1], z - c[2]) - Q, k = Q * 1.1, t = Math.max(k - Math.abs(S - d), 0) / k; return Math.min(S, d) - t * t * k * .25; }, paint: (x, y, z, W, i) => { for (const e of [REGION.ear_in, REGION.ear_out]) { W[i + REGION.nape] += W[i + e]; W[i + e] = 0; } } }); }
    placeEyes(n ? { count: 2, size: 1 } : plan.eyes || {}, own, m, p, h1, hi, { eyes, zones, carve }); if (H.beak && !p.beaked) { let front = [0, 0, -9], z = -9; for (let i = 0; i < p.count; i++) if (Math.abs(m.pos[i * 3]) < .012 * U && m.pos[i * 3 + 2] > z) { z = m.pos[i * 3 + 2]; front = [0, m.pos[i * 3 + 1], z]; } details.push(beak({ at: add(front, [0, -.005 * U, -.012 * U]), size: H.beak.size * U, hook: H.beak.hook, depth: H.beak.depth, bone: hi })); }
    // An untouched head keeps its own sculpted skin and is sewn on at the neck; only a head that is changed goes through the lattice.
    const neckless = p.donor === 'owl' || top.donor === 'owl'; const cut = graft && carve.length === carved && !earless && !neckless ? [0, -.7, -.35, .35].flatMap(a => [.62, .74, .50, .86, .38].map(t => ({ at: mix(root, h1, t), dir: unit(pitch(sub(h1, root), a)), margin: .03 * U }))).find(c => rings(m, c) === 1) : null; const end = cut || p.donor !== top.donor && { at: mix(root, h1, .45), dir: unit(sub(h1, root)) }, k_ = meshes.indexOf(top.mesh); if (end && k_ >= 0) top.mesh = meshes[k_] = shorten(top.mesh, end, .05 * U, neckR * 2.6); if (cut) m.graft = cut; else zones.push({ at: mid, r: across * .5, h: Math.min(h, across / (neckless ? 36 : 42)) });
    if (!n) { sockets.horn = p.horn ? apply(hm, p.horn) : null; sockets.nose = tip; sockets.squint = p.squint ?? .05; }
  }

  // --- limbs: legs reach the ground, arms hang free, both sides mirrored
  L.forEach((l, i) => {
    const B = on(l), sc = B.sc, ids = B.ids;
    if (soft(l)) { for (const side of [1, -1]) {                // broad blade: narrow wrist, wide palm, thin trailing edge, swept back
      const root = sock(l); root[0] *= side; const parent = ids[l.at > .5 ? 3 : 1], Q = (l.length ?? 1) * .52 * U, at = (o, d, b) => add(root, [side * o * Q, -d * Q, -b * Q]), w = (l.thick ?? 1) * .10 * U, g = stalk({ points: [at(-.22, -.06, -.06), at(.06, .10, 0), at(.34, .34, .10), at(.64, .56, .30), at(.88, .70, .62)], radius: t => [w * (.85 + 1.15 * Math.sin(Math.PI * Math.min(1, .10 + t * .80)) ** 1.4) * (1 - .55 * t ** 5), w * (.80 * (1 - t) ** 1.5 + .11)], bones, parent, name: `flipper#${i}${side > 0 ? '.L' : '.R'}`, K: 5, first: unit([side * .55, .83, 0]), regions: ['leg_upper', 'leg_lower', 'paw'] });
      g.mesh.blend = { k: .09 * U, r: .17 * U, at: root, w: .07 * U }; meshes.push(g.mesh); arms.push({ bones: g.ids, parent, front: l.at > .5, side, pair: i, at: l.at, soft: true }); chains.push({ kind: 'tentacle', bones: g.ids, phase: side > 0 ? 0 : .5 }); } return; }
    const p = parts[i], size = l.on === 'rise' ? upper.spec.size ?? 1 : 1, k = U / p.height * size, r = p.bones.map(b => b.head).concat([p.bones[p.bones.length - 1].tail]), root = sock(l), foot = k * (l.foot ?? 1), last = r.length - 2; let J;
    if (l.role === 'leg') { const f = (root[1] - r[last][1] * foot) / (r[0][1] - r[last][1]), reach = root[1], o = l.splay || 0; J = r.map((q, n) => { const t = (r[0][1] - q[1]) / (r[0][1] - r[last][1]), low = n >= last; return [root[0] + (q[0] - r[0][0]) * k + o * reach * [0, .62, .66, .74, .8][n], low ? q[1] * foot : root[1] - (r[0][1] - q[1]) * f + o * reach * [0, .34, .05, 0, 0][n], root[2] + (q[2] - r[0][2]) * (k * .35 + f * .65) + (l.lean || 0) * reach * t]; }); J[last + 1] = add(J[last], mul(sub(r[last + 1], r[last]), foot)); }
    else { const f = k * (l.length ?? 1); let a = root; J = [root]; for (let n = 0; n <= last; n++) { a = add(a, pitch(roll(mul(sub(r[n + 1], r[n]), f), l.drop || 0), (l.swing || 0) + (n > 0 ? l.bend || 0 : 0))); J.push(a); } }
    const th = k * (l.thick ?? 1), same = p.donor === B.donor && Math.abs(th / B.s - 1) < .08 && !(l.splay > .1), Gi = r.slice(0, -1).map((_, n) => n === last ? foot : n === 0 ? th * .5 + k * .5 * (l.root ?? 1) : th), M = Gi.map((w, n) => boneMatrix(r[n], r[n + 1], J[n], J[n + 1], [w, w], n === last ? foot : null)), front = l.at === undefined || l.at > .5, tag = i ? `#${i}` : '#0';
    for (const side of [1, -1]) {
      const flip = q => [q[0] * side, q[1], q[2]], parent = front ? sc[side > 0 ? 0 : 1] : ids[l.at < .25 ? 0 : 1], b = []; J.slice(0, -1).forEach((q, n) => b.push(bone(p.bones[n].name.replace(/\.L$/, '') + tag + (side > 0 ? '.L' : '.R'), n ? b[n - 1] : parent, flip(q), flip(J[n + 1])))); const m = posed(p, M, b, { mirror: side < 0 }); m.owner = l.owner || 0; m.blend = { k: (same ? l.role === 'arm' ? .035 : .012 : .10) * U * size, r: (.22 * Math.max(1, l.thick ?? 1)) * U * size, at: flip(root), w: .075 * U * size };
      if (graft) { const n = Math.min(1, last), t = l.role === 'leg' ? .55 : .5, at = mix(J[n], J[n + 1], t); m.graft = { at: flip(at), dir: flip(unit(sub(J[n + 1], J[n]))), margin: .03 * U * size }; } meshes.push(m); (l.role === 'leg' ? legs : arms).push({ bones: b, parent, front, side, pair: i, at: l.at });
      if (side > 0) l.made = { J, b, root, same, front, size };
    }
    if (l.role === 'arm' && B.part.upright) shoulder(l.made, B, meshes, flesh, U);
    if (!same && l.role === 'leg') haunch(l.made, B, meshes, flesh, U);
  });

  // --- arms in a ring, joined by a web
  if (R) { const g = await ring(R, base, load, { U, bones, meshes, flesh, graft, neck: top }); for (const a of g.arms) { legs.push(a); chains.push({ kind: 'tentacle', bones: a.bones, phase: a.phase }); } }

  // --- tail
  if (plan.tail) {
    const Q = plan.tail, ids = base.ids, joints = base.joints; let J, b;
    if (Q.part === 'stalk') {                                    // the hips run on into one tapering, driving tail
      const root = joints[0], d = unit(sub(joints[0], joints[1])), at = radius(base.mesh.pos, mix(joints[0], joints[1], .35), d, .05 * U), Z = (Q.length ?? 1) * .95 * U, flat = unit([0, d[1] * .35, d[2]]), pts = [add(root, d, -.12 * U), add(root, d, .06 * U), add(root, flat, Z * .34), add(add(root, flat, Z * .68), [0, 1, 0], .02 * Z), add(add(root, flat, Z), [0, 1, 0], .10 * Z)];
      const g = stalk({ points: pts, radius: t => { const f = (1 - t) ** .85; return [at * (Q.thick ?? 1) * (.80 * f + .10), at * (Q.thick ?? 1) * (.98 * f + .13)]; }, bones, parent: ids[0], name: 'tail', K: 8 }); b = g.ids; J = b.map(q => bones[q].head).concat([bones[b.at(-1)].tail]);
      g.mesh.blend = { k: .14 * U, r: at * 2.2, at: root, w: .10 * U }; meshes.push(g.mesh); chains.push({ kind: 'tail', bones: b });
    } else {
    const p = await load(Q.part), k = U / p.height, r = p.bones.map(b => b.head).concat([p.bones.at(-1).tail]), root = base.local(0, base.part.sockets.tail), span = sub(r.at(-1), r[0]), even = r.map((q, n) => add(r[0], span, n / (r.length - 1))); J = r.map((q, n) => add(root, pitch(mul(sub(Q.fin ? add(mul(q, .12), even[n], .88) : q, r[0]), k * (Q.length ?? 1)), -(Q.lift || 0)))); const M = r.slice(0, -1).map((_, n) => boneMatrix(r[n], r[n + 1], J[n], J[n + 1], [k * (Q.thick ?? 1), k * (Q.thick ?? 1)])); b = []; J.slice(0, -1).forEach((q, n) => b.push(bone(p.bones[n].name, n ? b[n - 1] : ids[0], q, J[n + 1]))); const m = posed(p, M, b); m.owner = Q.owner || 0; const broad = Math.max(1, (Q.thick ?? 1) / 1.8), same = p.donor === base.donor; m.blend = { k: (same ? .02 : .05) * U * broad, r: .10 * U * broad, at: root, w: .05 * U * broad }; if (graft && len(sub(J[1], J[0])) > .05 * U) m.graft = { at: J[1], dir: unit(sub(J[2], J[0])), margin: .02 * U }; meshes.push(m); chains.push({ kind: 'tail', bones: b });
    // The spine's own muscle runs out along the root of the tail.
    if (!same) for (const x of [1, -1]) { const w = radius(m.pos, mix(J[0], J[1], .6), sub(J[1], J[0]), .02 * U), c = joints[0], to = add(mix(J[0], J[1], .9), [x * w * .5, 0, 0]); flesh.push(strap([base.mesh, m], { from: add(c, unit([x * .5, .8, -.2]), outward([base.mesh], c, unit([x * .5, .8, -.2]))), to, core: t => mix(c, mix(J[0], J[1], .9), t), r: w * 1.3 })); }
    }
    if (Q.fin) { const n = J.length - 1, d = unit(sub(J[n], J[n - 1])), flat = Q.fin === 'flukes', side = flat ? [1, 0, 0] : unit(sub([0, 1, 0], mul(d, d[1]))), S = .52 * U * (Q.fin === 'flukes' ? .9 : 1); for (const g of [1, -1]) { const from = add(J[n], d, -.11 * U), rootLine = [0, .33, .66, 1].map(t => add(add(from, d, t * .13 * U), side, g * .004 * U)), rise = [0, .33, .66, 1].map(t => unit(add(mul(side, g), d, .35 + .9 * t))); details.push(fin({ root: rootLine, rise, size: S, profile: s => .18 + .82 * Math.sin(Math.PI * Math.min(1, .12 + s * .62)) ** .8 * (1 - .55 * s), bones: () => [[b[b.length - 1], 1]], region: 'tail', rays: 6 })); } }
  }
  // --- along the back
  const spine = base.joints.slice(0, 7), back = t => { const x = clamp(t, 0, 1) * 5.6, i = Math.min(5, Math.floor(x)), p = mix(spine[i], spine[i + 1], x - i), d = unit(sub(spine[i + 1], spine[i])), n = unit(sub([0, 1, 0], mul(d, d[1]))); return { p: add(p, n, crest(base.mesh, p, n)), n, back: mul(d, -1), bone: base.ids[Math.min(5, i)] }; };
  for (const D of plan.back || []) {
    if (D.kind === 'sail') { const pts = [0, .2, .4, .6, .8, 1].map(t => back(D.from + (D.to - D.from) * t)); details.push(fin({ root: pts.map(q => q.p), rise: pts.map(q => unit(add(q.n, q.back, .35))), size: D.size * U, profile: s => Math.sin(Math.PI * Math.min(1, .08 + s * .9)) ** .7, bones: s => { const q = back(D.from + (D.to - D.from) * s); return [[q.bone, 1]]; }, rays: 9 })); }
    else { const N = D.count || 14, points = Array.from({ length: N }, (_, i) => { const t = i / (N - 1), q = back(D.to + (D.from - D.to) * t); return { ...q, k: .45 + .55 * Math.sin(Math.PI * (.12 + .80 * t)) }; }); details.push(spines({ points, size: D.size * U, kind: D.kind })); }
  }
  const skin = fuse(meshes, h, { zones, carve, flesh, details, U });
  if (plan.relief) roughen(skin, plan.relief.amount * U, U);
  // Distance travelled from the nose, along the body and down each limb: patterns run along it.
  const along = new Float32Array(skin.count), lead = plan.heads?.length ? sockets.nose : top.joints[6]; for (let i = 0; i < skin.count; i++) { const p = [skin.pos[i * 3], skin.pos[i * 3 + 1], skin.pos[i * 3 + 2]]; along[i] = Math.max(0, lead[2] - p[2]) + Math.max(0, base.joints[0][1] - p[1]) * .55 + Math.abs(p[0]) * .15; }
  const { ids } = base, { hold, gn, cut, side, kin, ...out } = skin; out.kin = border(skin, U); void kin; void hold; void gn; void cut; void side; return { ...out, along, bones, legs, arms, chains, eyes, sockets, unit: U / .75, height: U, scheme: R ? 'ring' : upper ? 'stacked' : 'standing', upper: upper && { ids: upper.ids, scapulae: upper.sc }, ids: { pelvis: ids[0], spine1: ids[1], spine2: ids[2], chest: ids[3], neck1: top.ids[4], neck2: top.ids[5] } };
}
// A foreign leg gets the muscle its own hip or shoulder would have had: buttock or shoulder cap, the front of the thigh, the back of it.
function haunch({ J, root, front }, B, meshes, flesh, U) {
  const trunk = [B.mesh], limb = meshes.slice(-2), all = [B.mesh, ...limb], c = [0, root[1] + .04 * U, root[2]], mid = mix(J[0], J[1], .75), shin = mix(J[1], J[2], .28), at = (o, d) => add(o, unit(d), outward(trunk, o, unit(d))), knee = len(sub(J[1], J[0])), r = Math.max(.05 * U, Math.min(.10 * U, knee * .34)), run = (from, to, rad, o = {}) => { const v = strap(all, { from, to, core: t => mix(c, to === shin ? mix(J[1], J[2], .28) : mid, ease(t)), r: rad, ...o }); flesh.push(v, mirrored(v)); };
  const side = front ? -1 : 1; run(at(c, [.55, 1, -.55 * side]), add(mid, [.03 * U, 0, 0]), r * 1.15); run(at(c, [.8, .35, .9 * side]), add(mid, [0, 0, .035 * U * side]), r); run(at(c, [.6, .1, -1 * side]), add(shin, [0, 0, -.03 * U * side]), r * .9, { belly: .35 });
}
// An arm on an upright body: cap of the shoulder, breast muscle, the broad muscle of the back and the slope up to the neck.
function shoulder({ J, size }, B, meshes, flesh, U) {
  const u = U * size, body = [B.mesh], all = [B.mesh, ...meshes.slice(-2)], chest = B.joints[3], neck = B.joints[4], tip = J[0], arm = t => mix(J[0], J[1], t), at = (o, d) => add(o, unit(d), outward(body, o, unit(d))), run = (from, to, core, r, o = {}) => { const v = strap(all, { from, to, core, r: r * u, ...o }); flesh.push(v, mirrored(v)); };
  run(add(mix(neck, tip, .72), [0, .012 * u, .004 * u]), add(arm(.52), [.028 * u, 0, 0]), t => mix(add(tip, [-.03 * u, -.02 * u, 0]), arm(.5), ease(t)), .046, { belly: .42 });
  run(at(mix(chest, neck, .45), [.16, -.1, 1]), add(arm(.36), [0, 0, .02 * u]), t => mix(mix(chest, neck, .5), arm(.3), ease(t)), .050, { belly: .5 });
  run(at(mix(chest, neck, .1), [.75, 0, -.8]), add(arm(.32), [0, 0, -.02 * u]), t => mix(mix(chest, neck, .3), arm(.28), ease(t)), .046, { belly: .45 });
  run(add(B.joints[5], [.02 * u, .01 * u, -.012 * u]), add(tip, [.01 * u, .018 * u, -.01 * u]), t => mix(neck, add(tip, [-.02 * u, -.03 * u, 0]), t), .030, { belly: .5 });
}
function eyeShift(p, axes = {}) {                    // the eye rides on the skin around it when the face changes shape
  if (!p.eye) return [0, 0, 0]; let n = 0, d = [0, 0, 0]; for (let i = 0; i < p.count; i++) { const q = [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]]; if (q[0] < 0 || len(sub(q, p.eye)) > p.eyeRadius * 1.6) continue; n++; for (const [k, w] of Object.entries(axes)) { const a = p.deltas[k]; if (a && w) d = add(d, [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]], w); } } return n ? mul(d, 1 / n) : d;
}
// Height of the trunk's top above a point inside it.
function crest(m, p, n) { let best = 0; for (let i = 0; i < m.pos.length; i += 3) { const d = [m.pos[i] - p[0], m.pos[i + 1] - p[1], m.pos[i + 2] - p[2]], h = dot(d, n); if (h > best && len(sub(d, mul(n, h))) < .018) best = h; } return best; }

// Eyes. The sculpted pair stays when two ordinary eyes are wanted; otherwise sockets are sealed and new ones opened in the skin.
const LAYOUT = { pair: [[1.5, .42, .78], [.52, .62, .66], [1.95, .02, .6], [.62, -.42, .5], [1.2, .85, .5]] };
function placeEyes({ count = 2, size = 1, disc = 0, forward = 0 }, own, m, p, pivot, bone, { eyes, zones, carve }) {
  if (!own.length) return; if (!p.sealed && count === 2 && Math.abs(size - 1) < .28 && !disc) { eyes.push(...own); return; }
  const r0 = own[0].r, seal = e => { const c = add(e.at, e.dir, -e.r * .42), R = e.r * 1.22; zones.push({ at: e.at, r: e.r * 1.4, h: e.r / 3.6 }); carve.push({ at: c, r: e.r * 1.7, apply: (S, x, y, z) => { const d = Math.hypot(x - c[0], y - c[1], z - c[2]) - R, k = e.r * .9, t = Math.max(k - Math.abs(S - d), 0) / k; return Math.min(S, d) - t * t * k * .25; }, paint: (x, y, z, W, i) => { if (Math.hypot(x - c[0], y - c[1], z - c[2]) > e.r * 1.9) return; W[i + REGION.eyering] += W[i + REGION.lid]; W[i + REGION.lid] = 0; } }); };
  own.forEach(seal); if (!count) return;
  const ray = (az, el, side) => { const d = [Math.sin(az) * Math.cos(el) * side, Math.sin(el), Math.cos(az) * Math.cos(el)]; let best = -1, bi = 0; for (let i = 0; i < p.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] === 1) w += p.weights[i * 4 + j]; if (w < .6) continue; const q = [m.pos[i * 3] - pivot[0], m.pos[i * 3 + 1] - pivot[1], m.pos[i * 3 + 2] - pivot[2]], c = dot(unit(q), d) + len(q) * .02; if (c > best) { best = c; bi = i; } } return { at: [m.pos[bi * 3], m.pos[bi * 3 + 1], m.pos[bi * 3 + 2]], n: [m.normal[bi * 3], m.normal[bi * 3 + 1], m.normal[bi * 3 + 2]] }; };
  const open = (at, dir, r, side) => { const X = unit(cross([0, 1, 0], dir)), Y = cross(dir, X); zones.push({ at, r: r * (disc ? 2.4 : 1.5), h: r / 4.4 });
    carve.push({ at, r: r * (disc ? 2.9 : 1.9), apply: (S, x, y, z) => { const q = [x - at[0], y - at[1], z - at[2]], d = len(q), u = dot(q, X) / (r * 1.02), v = dot(q, Y) / r, f = dot(q, dir), k = r * .7, b = d - r * 1.24, t = Math.max(k - Math.abs(S - b), 0) / k; S = Math.min(S, b) - t * t * k * .25; if (disc) { const w = Math.hypot(q[0], q[1] * .92), rim = Math.min(Math.hypot(w - r * 2.0, f - r * .05) - r * .30 * disc, Math.max(w - r * 1.95, Math.abs(f + r * .55) - r * .38)), K = r * .8, e = Math.max(K - Math.abs(S - rim), 0) / K; S = Math.min(S, rim) - e * e * K * .25; } const ball_ = d - r * 1.01, lids = f > 0 ? (Math.hypot(u, v / (v > 0 ? .66 : .56)) - 1) * r * .55 : r; return Math.max(S, -Math.min(ball_, Math.max(lids, -f))); }, paint: (x, y, z, W, i) => { const q = [x - at[0], y - at[1], z - at[2]], d = len(q), f = dot(q, dir) / d; if (d > r * 1.9) return; const e = Math.hypot(dot(q, X) / (r * 1.02), dot(q, Y) / (r * .6)), lid = f > 0 ? clamp(1 - (e - 1.02) / .22, 0, 1) : 0, ring = clamp(1.9 - d / r, 0, 1) * (1 - lid), k = Math.min(1, lid + ring); for (let c = 0; c < 24; c++) W[i + c] *= 1 - k; W[i + REGION.lid] += lid; W[i + REGION.eyering] += ring; } });
    eyes.push({ bone, at, r, dir, side }); };
  if (forward) for (const o of own) { o.dir = unit(mix(o.dir, [o.dir[0] * .35, .02, 1], forward)); }
  const e = own[0], q0 = sub(e.at, pivot), az = Math.atan2(q0[0], q0[2]), el = Math.asin(q0[1] / len(q0)), odd = count % 2, pairs = (count - odd) / 2;
  if (pairs) for (const o of own) open(add(o.at, o.dir, -(r0 * size - r0) * .55), o.dir, r0 * size, o.side);
  for (let k = 1; k < pairs; k++) { const [a, b, z] = LAYOUT.pair[(k - 1) % 5]; for (const side of [1, -1]) { const s = ray(az * a, el + b * .75, side), r = r0 * size * z, d = unit(add(s.n, [0, 0, .25])); open(add(s.at, d, -r * .62), d, r, side); } }
  if (odd) { const s = ray(0, el + (pairs ? .55 : .30), 1), r = r0 * size * (pairs ? .95 : 1.7), d = unit([0, s.n[1] * .8, Math.max(.35, s.n[2])]); s.at[0] = 0; open(add(s.at, d, -r * .62), d, r, 1); }
}
// Weathered stone and bark: real relief, not only shading.
function roughen(b, amount, U) {
  const h = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }, vn = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = [x - X, y - Y, z - Z].map(t => t * t * (3 - 2 * t)); let s = 0; for (let k = 0; k < 8; k++) s += h(X + (k & 1), Y + (k >> 1 & 1), Z + (k >> 2)) * (k & 1 ? f[0] : 1 - f[0]) * (k & 2 ? f[1] : 1 - f[1]) * (k & 4 ? f[2] : 1 - f[2]); return s; };
  for (let i = 0; i < b.count; i++) { if (b.claw[i]) continue; const x = b.pos[i * 3] / U, y = b.pos[i * 3 + 1] / U, z = b.pos[i * 3 + 2] / U, face = b.regions[i * 24 + REGION.lid] * 3 + b.regions[i * 24 + REGION.eyering] + b.regions[i * 24 + REGION.lip] + b.regions[i * 24 + REGION.nose], ridged = 1 - Math.abs(vn(x * 11, y * 11, z * 11) * 2 - 1), e = ((ridged - .6) * .9 + (vn(x * 27, y * 27, z * 27) - .5) * .5) * amount * Math.max(0, 1 - face); for (let k = 0; k < 3; k++) b.pos[i * 3 + k] += b.normal[i * 3 + k] * e; }
  const n = normals(b.pos, b.tri); for (let i = 0; i < n.length; i++) b.normal[i] = b.normal[i] * .35 + n[i] * .65; for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(b.normal[i], b.normal[i + 1], b.normal[i + 2]) || 1; for (let k = 0; k < 3; k++) b.normal[i + k] /= l; }
}
