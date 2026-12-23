// Plan in, living body out. The plan (made by code from Jev's answers) names a body scheme, parts, sockets and proportions, never an animal.
// One skeleton is laid out first. Parts and muscles are then placed on it as volumes and fused into a single skin.
import { beak, bill, fin, REGION, spines, stalk } from './grown.js';
import { mirrored, outward, strap } from './flesh.js';
import { border, fuse, rings, shorten } from './skin.js';
import { add, apply, boneMatrix, cross, dot, len, lying, mix, mul, normals, pitch, posed, radius, sub, thickness, unit } from './pose.js';
import { ring } from './arms.js';
import { hard } from './hard.js';
import { belly } from './belly.js';
import { growNose, muzzle } from './nose.js';
import { feelers } from './feelers.js';
import { bodyFin, pairFin, plateFan, prickles, ribbonFin, tailFin } from './fins.js';
import { earKinds as EARS, greatEars, onBack, ownFeatures, smallEars, tusks } from './worn.js';
import { grown, reshape } from './forms.js';
import { neckness, noEars, profile, slimNeck, suit, supple, taper, waist } from './neck.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const yaw = (v, a) => [v[0] * Math.cos(a) + v[2] * Math.sin(a), v[1], v[2] * Math.cos(a) - v[0] * Math.sin(a)];     // positive turns the front to the creature's left
const roll = (v, a) => [v[0] * Math.cos(a) + v[1] * Math.sin(a), v[1] * Math.cos(a) - v[0] * Math.sin(a), v[2]];     // positive drops the +X side

// A person who ends in a tail: the hips themselves run on into it, as wide and as long as the body below the waist was asked to be.
// An elephant whose trunk was taken away has a whole face: the same skull, closed by a blunt muzzle with a mouth of its own.
const faced = p => p.nose === 0 && p.heads?.some(h => h.part === 'head_elephant') ? { ...p, heads: p.heads.map(h => h.part === 'head_elephant' ? { ...h, part: 'head_elephant_bare' } : h) } : p;
// An upright swimmer that stands on fore and hind legs goes level, like every body on four feet.
const level = p => p.trunk?.pitch > .5 && !p.rise && p.limbs?.some(l => l.role === 'leg' && l.at > .5) && p.limbs.some(l => l.role === 'leg' && l.at <= .5) ? { ...p, trunk: { ...p.trunk, pitch: .18 }, heads: p.heads?.map(({ pitch: _, ...h }) => h) } : p;
const merged = p => { const T = p.trunk, R = p.rise, Q = p.tail; if (!T?.slim || !R || p.limbs?.length || p.ring || Q?.part !== 'stalk') return p; const { seat, ...rest } = R; void seat; return { ...p, rise: undefined, trunk: { length: 1, width: 1, depth: 1, neck: { length: 1, girth: 1 }, ...rest }, tail: { ...Q, thick: (Q.thick ?? .64) * (T.width ?? 1), length: (Q.length ?? 1.47) * (T.length ?? 1) } }; };
export async function assemble(plan, load, detail = 1) { plan = faced(merged(level(plan))); try { return await grow(plan, load, detail, !globalThis.FORGE_PARTS); } catch (e) { if (!/sewn/.test(e.message)) throw e; if (globalThis.FORGE_LOG) console.log(e.message); return grow(plan, load, detail, false); } }

// A run of spine with its own ribs and girth: the barrel of a horse, the upright trunk of a person, the body of an owl.
async function torso(T, load, U, bone, { origin = [0, 0, 0], parent = -1, tag = '' } = {}) {
  const part = await load(T.part), s = U * (T.size ?? 1) / part.height, rest = part.bones.slice(0, 6).map(b => b.head); rest.push(part.bones[5].tail);
  const N = T.neck || {}, lift = T.pitch || 0, joints = [origin]; let at = origin; for (let i = 0; i < 6; i++) { const neck = i >= 4, seg = sub(rest[i + 1], rest[i]), bend = neck ? (N.aim !== undefined ? N.aim - Math.atan2(seg[1], seg[2]) : lift * (part.upright ? 1 : .35) + (N.pitch || 0) * (i === 4 ? .6 : 1) + (N.lean || 0)) + (N.curve || 0) * (i === 4 ? 1 : -1) : lift + (T.arch || 0) * (1.2 - i * .8); at = add(at, pitch(mul(seg, s * (neck ? (N.length ?? 1) * (i === 5 ? N.tip ?? 1 : 1) : T.length ?? 1)), bend)); joints.push(at); }
  // The plain figure stands for anybody: a straight waist, square shoulders. The woman's trunk keeps its own shape.
  const figure = /_human$/.test(T.part) ? [.92, 1.15, 1.15, 1.10] : [1, 1, 1, 1], flat = /_human$/.test(T.part) ? .94 : 1;
  const g = i => { const t = clamp(i / 3, 0, 1), k = (T.hips ?? 1) * (1 - t) + (T.chest ?? 1) * t; return i >= 4 ? [s * (N.girth ?? 1) * (N.own ? 1 : (T.width ?? 1) ** .5), s * (N.girth ?? 1)] : [s * k * (T.width ?? 1) * figure[i], s * k * (T.depth ?? 1) * (i === 3 ? flat : 1)]; }, mats = joints.slice(0, 6).map((h, i) => boneMatrix(rest[i], rest[i + 1], h, joints[i + 1], g(i)));
  const o = { part, s, joints, mats, spec: T, rest, girth: g, local: (k, p) => apply(mats[k], p), move(d) { for (const j of new Set(joints)) for (let c = 0; c < 3; c++) j[c] += d[c]; for (const m of mats) for (let c = 0; c < 3; c++) m[9 + c] += d[c]; } };
  joints[0] = [...origin]; return o;
}

async function grow(plan, load, detail, graft) {
  const U = plan.unit, bones = [], meshes = [], details = [], zones = [], carve = [], flesh = [], legs = [], arms = [], chains = [], eyes = [], sockets = {}, bone = (name, parent, head, tail) => bones.push({ name, parent, head, tail }) - 1, h = U / 118 / Math.max(.4, detail) * (plan.ring ? 1.22 : 1);
  const crown = plan.heads?.[0], crowned = crown && await load(crown.part), fit = async T => suit(T, await load(T.part), crowned, crown, U), T = plan.rise ? plan.trunk : await fit(plan.trunk), base = await torso(T, load, U, bone), L = plan.limbs || [], R = plan.ring, soft = l => l.part === 'flipper', on = l => l.on === 'rise' ? upper : base, parts = await Promise.all(L.map(l => soft(l) ? null : load(l.part))), stiff = l => !!parts[L.indexOf(l)]?.hard || /arthropod|pincer|claw/.test(l.part), grounded = L.filter(l => l.role === 'leg' && !soft(l) && !stiff(l)); let upper = null;
  const sock = l => { const B = on(l), f = B.local(3, B.part.sockets.fore), q = B.local(0, B.part.sockets.hind), p = mix(q, f, l.at ?? 1); p[0] *= l.spread ?? 1; return p; };
  // Stand the body on its legs: the trunk is lowered or raised until the longest pair just reaches the ground.
  const lift = R ? R.stand * U - base.joints[0][1] : grounded.length ? Math.max(...L.map((l, i) => l.role === 'leg' && !soft(l) && !stiff(l) && l.on !== 'rise' ? parts[i].bones[0].head[1] * (U / parts[i].height) * (l.length ?? 1) * (1 - .45 * (l.splay || 0)) - sock(l)[1] : -9)) : L.some(stiff) ? base.s * base.part.bones[0].head[1] * (plan.stand ?? .42) / .42 - base.joints[0][1] : (plan.stand ?? .42) * U - Math.min(...L.filter(l => l.on !== 'rise').map(l => sock(l)[1]), 0); base.move([0, lift, 0]); const stands = !plan.swims && !plan.float && L.some(l => l.role === 'leg');
  // The body itself never sinks into the ground: a sitting owl and a belly on stumps are lifted, and the legs follow.
  if (stands && !upper) { let low = 0; const P = base.part; for (let i = 0; i < P.count; i++) { const j = P.joints[i * 4]; if (j < 4 && P.weights[i * 4] > .5) low = Math.min(low, apply(base.mats[j], [P.pos[i * 3], P.pos[i * 3 + 1], P.pos[i * 3 + 2]])[1]); } if (low < -.02 * U) base.move([0, Math.min(.3 * U, -low - .01 * U), 0]); }
  // A torso that brings its own arms: they are posed with it, so the shoulder stretches like skin instead of being joined.
  const reach = (B, tag) => { const l = { drop: .3, bend: .3, swing: 0, ...(B.spec.arms || {}) }, r = B.part.bones.slice(8, 12), R0 = [...r.map(b => b.head), r[3].tail], f = B.s * (l.length ?? 1); let a = B.local(3, B.part.sockets.fore); const J = [a]; for (let n = 0; n < 4; n++) { a = add(a, pitch(roll(mul(sub(R0[n + 1], R0[n]), f), l.drop * (n ? .8 : 1)), l.swing + (n ? l.bend : 0))); J.push(a); }
    const out = { mats: [], ids: [] }; for (const side of [1, -1]) { const flip = q => [q[0] * side, q[1], q[2]], ids = []; J.slice(0, 4).forEach((q, n) => { ids.push(bone(r[n].name.replace(/\.L$/, '') + tag + (side > 0 ? '.L' : '.R'), n ? ids[n - 1] : B.sc[side > 0 ? 0 : 1], flip(q), flip(J[n + 1]))); const w = B.s * (l.thick ?? 1); out.mats.push(boneMatrix(flip(R0[n]), flip(R0[n + 1]), flip(q), flip(J[n + 1]), [w, w])); }); out.ids.push(...ids); arms.push({ bones: ids, parent: B.sc[side > 0 ? 0 : 1], front: true, side, pair: 0, at: 1 }); }
    out.bare = m => { const w = i => { let s = 0; for (let j = 0; j < 4; j++) if (B.part.joints[i * 4 + j] >= 8) s += B.part.weights[i * 4 + j]; return s; }, keep = []; for (let t = 0; t < m.tri.length; t += 3) if (Math.max(w(m.tri[t]), w(m.tri[t + 1]), w(m.tri[t + 2])) < .4) keep.push(m.tri[t], m.tri[t + 1], m.tri[t + 2]); return { ...m, tri: Uint32Array.from(keep) }; };
    out.cuts = () => [0, 1].map(k => { const side = k ? -1 : 1, mine = new Float32Array(B.part.count), base_ = 8 + k * 4; for (let i = 0; i < mine.length; i++) for (let j = 0; j < 4; j++) { const b = B.part.joints[i * 4 + j]; if (b >= base_ && b < base_ + 4) mine[i] += B.part.weights[i * 4 + j]; } const p = q => [q[0] * side, q[1], q[2]]; return { at: p(mix(J[1], J[2], .45)), dir: p(unit(sub(J[2], J[1]))), margin: .025 * U * (B.spec.size ?? 1), mine }; }); return out; };
  const settleBones = (B, parent, tag = '') => { B.ids = []; B.joints.slice(0, 6).forEach((q, i) => B.ids.push(bone(B.part.bones[i].name + tag, i ? B.ids[i - 1] : parent, q, B.joints[i + 1]))); B.sc = [6, 7].map(i => bone(B.part.bones[i].name + tag, B.ids[3], B.local(3, B.part.bones[i].head), B.local(3, B.part.bones[i].tail))); B.arm = B.part.armed ? reach(B, tag) : { mats: [], ids: [] }; B.mesh = posed(B.part, [...B.mats, B.mats[3], B.mats[3], ...B.arm.mats], [...B.ids, ...B.sc, ...B.arm.ids]); B.bare = B.arm.bare ? B.arm.bare(B.mesh) : B.mesh; if (graft && B.arm.cuts) B.mesh.graft = B.arm.cuts(); B.donor = B.part.donor; B.mesh.owner = B.spec.owner || 0; meshes.push(B.mesh); };
  settleBones(base, -1);
  const core = await belly(base.part, load); if (core) { const m = posed(core, base.mats.slice(0, 4), base.ids.slice(0, 4)); m.owner = T.owner || 0; m.blend = { k: .05 * U, r: .5 * U, at: base.joints[2], w: .1 * U }; meshes.push(m);
    // The rump was cut away with the tail as well: it comes back without the tail, so any other tail grows from whole skin.
    const Q = plan.tail; if (!Q || Q.part !== `tail_${base.part.donor}`) { const p = await load(`tail_${base.part.donor}`), k = base.s, at = base.local(0, base.part.sockets.tail), r = p.bones[0].head, flat = p.bones.map((b, i) => { const w = i ? .05 : 1, o = i ? sub(b.head, [0, 0, -.02 * p.height]) : b.head; return [k * w, 0, 0, 0, k * w, 0, 0, 0, k * w, ...[0, 1, 2].map(c => at[c] + k * (o[c] - r[c]) - k * w * b.head[c])]; }), q = posed(p, flat, p.bones.map(() => base.ids[0])); q.owner = T.owner || 0; q.blend = { k: .085 * U, r: .30 * U, at, w: .05 * U }; meshes.push(q); } }

  // --- a second torso rising from the first: its hips sink into the chest it grows from
  if (plan.rise) {
    const Q = await fit(plan.rise); upper = await torso(Q, load, U, bone); const seat = add(base.joints[4], [0, (Q.seat?.[0] ?? 0) * U, (Q.seat?.[1] ?? 0) * U]); upper.move(sub(seat, upper.joints[0])); settleBones(upper, base.ids[3], '.up'); const pelvis = upper.joints[0], w = outward([upper.bare], upper.joints[1], [1, 0, 0]);
    upper.mesh.blend = { k: .13 * U, r: w * 1.7, at: add(pelvis, [0, -.01 * U, 0]), w: .1 * U }; const both = [base.mesh, upper.bare];
    // The flanks sweeping back over the shoulders, the back running on into the withers.
    const waist = upper.joints[2], hip = upper.joints[0], chest = base.joints[3], shoulder = base.local(3, base.part.sockets.fore), onto = (c, d) => add(c, unit(d), outward(both, c, unit(d))), onUp = (c, d) => add(c, unit(d), outward([upper.bare], c, unit(d))), onLow = (c, d) => add(c, unit(d), outward([base.mesh], c, unit(d)));
    const S = o => { const v = strap(both, o); flesh.push(v); if (Math.abs(v.path[4][0]) > .004 * U) flesh.push(mirrored(v)); };
    S({ from: onUp(waist, [1, .05, .35]), to: onLow(shoulder, [1, .25, .35]), core: t => mix(waist, add([0, shoulder[1], shoulder[2]], [0, .02 * U, 0]), t), r: .085 * U, belly: .6 });
    S({ from: onUp(waist, [1, .05, -.35]), to: onLow(add(chest, [0, .02 * U, -.10 * U]), [1, .55, -.1]), core: t => mix(waist, add(chest, [0, 0, -.10 * U]), t), r: .085 * U, belly: .5 });
    S({ from: onUp(mix(upper.joints[2], upper.joints[3], .7), [.24, 0, -1]), to: onLow(add(base.joints[2], [0, 0, .02 * U]), [.20, 1, 0]), core: t => mix(upper.joints[3], base.joints[2], ease(t)), r: .062 * U, belly: .55, n: 13 });
  }
  // A bell is the whole body of a jellyfish. Another head grows out of its front, just above the rim, and the threads stay under it.
  if (plan.bell && !upper && /jelly/.test(T.part)) {
    const H = plan.bell, p = await load(H.part), J = base.joints, [nb, hb] = p.bones, s = U / p.height * (H.size ?? 1), h1 = [...J[6]], id = base.ids[5], tip = add(h1, sub(hb.tail, hb.head), s), hm = boneMatrix(hb.head, hb.tail, h1, tip, [s, s]), m = posed(p, p.bones.map((_, i) => i ? hm : boneMatrix(nb.head, nb.tail, J[5], h1, [s, s])), p.bones.map(() => id));
    m.owner = T.owner || 0; m.blend = { k: .05 * U, r: .3 * U, at: h1, w: .06 * U }; meshes.push(m); for (const g of feelers(H.feelers || [], { m, h1, tip, eyes: [], F: [0, 0, 1], swing: 0, U, bones, bone: id, tag: '.bell' })) { g.mesh.owner = m.owner; details.push(g.mesh); chains.push({ kind: 'feeler', of: g.kind, bones: g.ids, phase: 0 }); }
    let lo = 9, hi = -9; for (let i = 1; i < m.pos.length; i += 3) { lo = Math.min(lo, m.pos[i]); hi = Math.max(hi, m.pos[i]); } const c = [0, lo + .45 * (hi - lo), h1[2]], out = outward([m], c, [0, 0, 1]) || .1 * U; J[5] = add(c, [0, 0, 1], out - .16 * U); J[6] = add(c, [0, .02 * U, out - .04 * U]); Object.assign(bones[id], { head: J[5], tail: J[6] });
  }
  const top = upper || base; let neckR, thick; neckR = thick = radius(top.mesh.pos, mix(top.joints[5], top.joints[6], .25), sub(top.joints[6], top.joints[5]), .05 * U * (top.spec.size ?? 1));
  if (top.spec.neck?.slim && crowned?.donor !== 'elephant') { slimNeck(top, neckR); neckR = thick = radius(top.mesh.pos, mix(top.joints[5], top.joints[6], .25), sub(top.joints[6], top.joints[5]), .05 * U * (top.spec.size ?? 1)); }

  // --- heads. Each head beyond the first brings a neck of its own: the same trunk with its neck turned to that side, melted into the first.
  const turned = (B, H, n) => { const a = (H.neck?.yaw || 0) * Math.PI / 180 * wideOut, k = (H.neck?.k ?? 1) * reachOut; if (!a && !n && k === 1) return B; const o = B.joints[4], J = B.joints.map((q, i) => i > 4 ? add(o, yaw(sub(q, o), a * (i === 5 ? .85 : 1)), k) : q), mats = B.mats.map((m, i) => i > 3 ? boneMatrix(B.rest[i], B.rest[i + 1], J[i], J[i + 1], B.girth(i).map(v => v * (many ? .88 : 1))) : m), ids = B.ids.slice();
    if (n) for (const i of [4, 5]) ids[i] = bone(`${B.part.bones[i].name}.h${n + 1}`, ids[i - 1], J[i], J[i + 1]); else for (const i of [4, 5]) Object.assign(bones[ids[i]], { head: J[i], tail: J[i + 1] }); const mesh = posed(B.part, [...mats, mats[3], mats[3], ...B.arm.mats], [...ids, ...B.sc, ...B.arm.ids]); if (!n) { B.mesh.pos.set(mesh.pos); B.mesh.normal.set(mesh.normal); B.joints.splice(0, 7, ...J); B.mats.splice(0, 6, ...mats); return B; }
    mesh.owner = B.spec.owner || 0; mesh.graft = B.mesh.graft; mesh.blend = { k: .05 * U, r: .5 * U, at: o, w: .1 * U }; meshes.push(mesh); return { ...B, joints: J, mats, ids, mesh, bare: mesh }; };
  // Several heads need room: their necks spread and grow until two neighbours no longer touch.
  const many = (plan.heads || []).length > 1, wideOut = many ? 1.35 : 1; let reachOut = 1; if (many) { let need = 0; for (const H of plan.heads.slice(0, 3)) { const q = await load(H.part); let x = 0; for (let i = 0; i < q.count; i++) if (q.joints[i * 4] === 1 && q.weights[i * 4] > .7) x = Math.max(x, q.pos[i * 3]); need = Math.max(need, x * 2.15 * U / q.height * (H.size ?? 1) * .86); } const turn = plan.heads.slice(0, 3).map(H => H.neck?.yaw || 0).sort((a, b) => a - b), gap = Math.min(...turn.slice(1).map((v, i) => v - turn[i])) * wideOut * Math.PI / 180; reachOut = clamp(need / (2 * Math.sin(Math.max(.2, gap) / 2) * len(sub(top.joints[6], top.joints[4]))), 1.1, 2.3); }
  // A great head on a low body is as large as there is room between the neck and the ground.
  const above = (p, b, y, k) => { if (!stands) return k; let low = 0; for (let i = 0; i < p.count; i++) if (p.joints[i * 4] === 1 && p.weights[i * 4] > .6) low = Math.max(low, b.head[1] - p.pos[i * 3 + 1]); return low * k > y - .015 * U ? Math.max(.3 * k, (y - .015 * U) / low) : k; };
  const noses = [], ivory = new Set(), body0 = top, thick0 = neckR; for (const [n, H] of (plan.heads || []).slice(0, 3).entries()) { const before = [meshes.length, details.length];
    const top = turned(body0, H, n), swing = (H.neck?.yaw || 0) * Math.PI / 180 * wideOut; neckR = thick = thick0; const great = !!H.ears?.kind && !(H.ears.kind === 'elephant' && /elephant/.test(H.part)), earless = H.ears === 0 && !/elephant/.test(H.part) || great, p = earless ? noEars(supple(await load(H.part))) : supple(await load(H.part)), [nb, hb] = p.bones, r0 = radius(p.pos, mix(nb.head, nb.tail, .25), sub(nb.tail, nb.head), .05 * p.height), hs0 = U / p.height * (H.size ?? 1) * (many ? .86 : 1),
      hs = above(p, hb, top.joints[6][1], r0 && p.donor !== top.donor ? clamp(neckR / (p.collar ?? r0) / 1.18, hs0, hs0 * 2.2) : hs0),          // a head is never lost in a neck much wider than itself: it grows to carry it
      nose = sub(hb.tail, hb.head), root = top.joints[5], h1 = top.joints[6], tip = add(h1, yaw(pitch(mul(nose, hs), H.pitch || 0), swing)), own_ = p.donor === top.donor && Math.abs(hs0 / top.s - 1) < .02 && Math.abs((top.spec.neck?.girth ?? 1) - 1) < .08, k = own_ || p.donor !== top.donor ? hs : r0 ? clamp(neckR / r0, hs * .72, hs * 1.12) : hs;          // a head's own throat never swells into a lump round a neck much thicker than its own
    const nm = boneMatrix(nb.head, nb.tail, root, h1, [k, k]), hm = boneMatrix(hb.head, hb.tail, h1, tip, [hs, hs]), hi = bone(n ? `head${n + 1}` : 'head', top.ids[5], h1, tip), ears = [2, 3].map(i => bone(p.bones[i].name + (n ? n + 1 : ''), hi, apply(hm, p.bones[i].head), apply(hm, p.bones[i].tail)));
    // A trunk longer than its creature is tall runs on along the ground, in front of the feet.
    const hang = p.bones.slice(4), line = hang.map(b => apply(hm, b.head)); if (hang.length) line.push(apply(hm, hang.at(-1).tail)); const lowest = (stands || R) && hang.length ? lying(line, thickness(p, 4).concat(0).map(v => v * hs), yaw([0, 0, 1], swing)) : line, bent = lowest.some((q, i) => Math.abs(q[1] - line[i][1]) > 1e-4) ? hang.map((b, i) => boneMatrix(b.head, i === hang.length - 1 ? b.tail : hang[i + 1].head, lowest[i], lowest[i + 1], [hs, hs])) : hang.map(() => hm);
    const extra = []; for (const [i, b] of hang.entries()) extra.push(bone(b.name + (n ? n + 1 : ''), b.parent === 1 ? hi : extra[b.parent - 4], lowest[i], lowest[i + 1])); if (extra.length && !/_bare$/.test(H.part)) { noses.push(...extra); chains.push({ kind: 'trunk', bones: extra, phase: 0 }); }          // a trunk grows from the face
    // Wide ears: the sculpted range covers a little, the ear bone does the rest, so the skull between the ears never tears.
    const wide = H.axes?.ear_width || 0, W = Math.min(wide, 0), grow = H.ears?.scale && !great ? H.ears.scale : Math.max(1 + (wide - W) * .32, 1 + .45 * Math.max(0, (H.axes?.ear_length || 0) - 1)),          // a very long ear is broad enough to stay whole
      wider = [2, 3].map(i => { const b = p.bones[i], q = apply(hm, b.head), t = apply(hm, b.tail); return boneMatrix(b.head, b.tail, q, t, [hs * grow, hs * grow]); });
    // m.past: ears and a hanging trunk are never on the neck's side of the cut.
    const m = posed(p, [nm, hm, ...(Math.abs(grow - 1) > .01 && !earless && p.donor !== 'elephant' ? wider : [hm, hm]), ...bent], [top.ids[5], hi, ...ears, ...extra], { axes: { ...H.axes, ear_width: W } }); if (p.donor === 'elephant') m.past = Uint8Array.from({ length: p.count }, (_, i) => { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] > 1) w += p.weights[i * 4 + j]; return w > .3; });
    if (p.donor === 'elephant') { ownFeatures(m, plan, H, { nose: { at: apply(hm, p.bones[4].head), ids: extra, X: yaw([1, 0, 0], swing) }, ears: ears.map((id, i) => ({ id, at: apply(hm, p.bones[2 + i].head) })) }); ivory.add(hi); }
    let seam = null; if (p.donor !== top.donor && (seam = waist(m, root, h1, p))) { const slab = Math.max(.014 * U, .06 * neckR), mine = profile(m.pos, seam.at, seam.dir, slab, neckR * 4); let own = null; if (mine) for (const k of [.10, .2, .35, .5, .8]) if (own = profile(top.mesh.pos, add(seam.at, seam.dir, -k * (.5 * neckR + .05 * U)), seam.dir, slab * 1.4, neckR * 2)) break;
      const g = own ? clamp(mine.mean / own.mean, .3, 2.6) * own.mean / mine.mean : 1, soft = neckness(p), ring = own ? mine.mean * g : neckR; if (Math.abs(g - 1) > .01) squeeze(m.pos, seam.at, seam.dir, g, h => 1 - ease(h / ring)); if (own) { taper(top.mesh, top.joints, seam.at, own, { ...mine, R: mine.R.map(v => v * g), read: (x, u) => mine.read(x, u) * g }, thick, U, new Set([...top.ids.slice(0, 6), ...(top.sc || [])])); if (top.bare !== top.mesh) top.bare.pos = top.mesh.pos; neckR = ring; }
      squeeze(m.pos, seam.at, seam.dir, .62, (h, i) => ease(-h / (.9 * ring)) * ease((soft[i] - .15) / .5)); }          // below the seam the borrowed neck narrows into the body it joins, so its open end never shows
    m.owner = H.owner || 0; m.blend = { k: own_ && p.donor !== 'owl' ? .004 * U : .06 * U * (top.spec.size ?? 1) ** .5 * (own_ ? 1.1 : 1), r: Math.max(.16 * U * (H.size ?? 1), neckR * (own_ ? 2 : 1.4)), at: mix(root, h1, .3), w: .07 * U }; meshes.push(m);
    const lo = [9, 9, 9], hi_ = [-9, -9, -9]; for (let i = 0; i < p.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] >= 1) w += p.weights[i * 4 + j]; if (w > .6) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], m.pos[i * 3 + c]); hi_[c] = Math.max(hi_[c], m.pos[i * 3 + c]); } } const mid = mix(lo, hi_, .5), across = Math.max(...sub(hi_, lo)), carved = carve.length;
    const shift = eyeShift(p, H.axes), own = p.eye ? [[p.eye, p.gaze], ...(p.more || [])].flatMap(([at0, g0]) => (at0[0] < 1e-4 ? [1] : [1, -1]).map(side => { const e = add(at0, shift), gz = g0 || [.64, .1, .77]; return { bone: hi, at: apply(hm, [e[0] * side, e[1], e[2]]), r: p.eyeRadius * hs, dir: unit(yaw(pitch([gz[0] * side, gz[1], gz[2]], H.pitch || 0), swing)), side, facets: !!p.facets }; })) : [];
    if (H.form) { reshape(m, p, H.form.shape || {}, { h1, F: yaw([0, 0, 1], swing), X: yaw([1, 0, 0], swing) }, own); }
    if (p.beaked || p.billed || H.beak) sockets.billed = true; placeEyes(plan.eyes || {}, own, m, p, h1, hi, { eyes, zones, carve }); if (H.beak && !p.beaked) { const fd = yaw([0, 0, 1], swing); let front = h1, z = -9; for (let i = 0; i < p.count; i++) { const q = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], e = sub(q, h1), f = dot(e, fd); if (Math.abs(e[0] * fd[2] - e[2] * fd[0]) < .012 * U && f > z) { z = f; front = add([h1[0], q[1], h1[2]], fd, f); } } details.push(beak({ dir: yaw([0, -.12, 1], swing), at: add(add(front, fd, -.012 * U), [0, -.005 * U, 0]), size: H.beak.size * U, hook: H.beak.hook, depth: H.beak.depth, long: H.beak.long, bone: hi })); }
    // An untouched head keeps its own sculpted skin and is sewn on at the neck; only a head that is changed goes through the lattice.
    const neckless = p.donor === 'owl'; const cut = graft && carve.length === carved && !neckless ? seam ? { ...seam, margin: .03 * U } : [0, -.7, -.35, .35].flatMap(a => (p.cut ? [p.cut] : [.62, .74, .50, .86, .38]).map(t => ({ at: mix(root, h1, t), dir: unit(pitch(sub(h1, root), a)), margin: .03 * U }))).find(c => rings(m, c) === 1) : null; if (!cut) m.thick = Float32Array.from({ length: m.pos.length / 3 }, (_, i) => { let w = 0; for (let j = 0; j < 4; j++) if (/^ear/.test(bones[m.joints[i * 4 + j]]?.name)) w += m.weights[i * 4 + j]; return w * .5 * h; });          // grown on the lattice with the rest, an ear is never thinner than it can hold
     const end = cut || seam, k_ = meshes.indexOf(top.mesh); if (end && k_ >= 0) top.mesh = meshes[k_] = shorten(top.mesh, end, .05 * U, Math.max(neckR, thick) * 2.6); if (cut) m.graft = cut; else zones.push({ at: mid, r: across * .5, h: Math.min(h, across / (neckless ? 36 : 42)) });
    const alien = p.donor !== 'elephant', face = alien && (plan.nose || plan.tusks || great || H.form) ? muzzle(m, p, h1, swing, own) : null;
    if (face && H.form) for (const g of grown(H.form.shape || {}, face, hi, m)) { g.owner = H.owner || 0; details.push(g); }
    if (face && great) (EARS.includes(H.ears.kind) ? smallEars(H.ears, m, p, face, own, h1, ears) : greatEars(await load('arm_ear'), H.ears, [2, 3].map(i => apply(hm, p.bones[i].head)), face, ears)).forEach((g, i) => { Object.assign(bones[ears[i]], { ...(g.root && { head: g.root }), tail: g.tip }); g.mesh.owner = H.owner || 0; details.push(g.mesh); });
    if (face && plan.tusks) details.push(tusks(plan.tusks, face, hi));
    if (face && plan.nose?.kind === 'bill') details.push(bill({ at: add(face.at, face.F, -.30 * face.wide), dir: add(face.F, [0, -.10, 0]), size: face.wide * clamp(plan.nose.scale ?? 1, .4, 2.2), bone: hi }));
    if (face && /^(trunk|snout)$/.test(plan.nose?.kind)) {
      const ids = await growNose({ ...plan.nose, long: H.form?.shape?.nose, droop: H.form?.shape?.sag }, m, p, face, bone, hi, n ? `.h${n + 1}` : '', load, U), away = new Set([...ears, ...extra, ...ids]); noses.push(...ids); chains.push({ kind: 'trunk', bones: ids, phase: 0 });
      m.past = Uint8Array.from({ length: m.count }, (_, i) => { let w = 0; for (let j = 0; j < 4; j++) if (away.has(m.joints[i * 4 + j])) w += m.weights[i * 4 + j]; return w > .3; }); }
    if (H.feelers?.length) for (const g of feelers(H.feelers, { m, h1, tip, eyes: own, F: yaw([0, 0, 1], swing), U, bones, bone: hi, tag: n ? `.h${n + 1}` : '' })) { g.mesh.owner = H.owner || 0; details.push(g.mesh); chains.push({ kind: 'feeler', of: g.kind, bones: g.ids, phase: 0 }); }
    if (!n) { sockets.horn = p.horn ? apply(hm, p.horn) : null; sockets.nose = tip; let w = 0; for (let i = 0; i < p.count; i++) if (p.joints[i * 4] === 1 && p.weights[i * 4] > .8) w = Math.max(w, Math.abs(p.pos[i * 3])); sockets.skull = w * hs; sockets.squint = p.squint ?? .05; }
    for (const g of [...meshes.slice(before[0]), ...details.slice(before[1])]) g.owner ??= H.owner || 0;          // a beak or a bill wears the paint of its own head
  }

  // --- limbs: legs reach the ground, arms hang free, both sides mirrored
  L.forEach((l, i) => {
    const B = on(l), sc = B.sc, ids = B.ids;
    if (soft(l)) { for (const side of [1, -1]) {                // broad blade: narrow wrist, wide palm, thin trailing edge, swept back
      const root = sock(l); root[0] *= side; const parent = ids[l.at > .5 ? 3 : 1], Q = (l.length ?? 1) * .52 * U, at = (o, d, b) => add(root, [side * o * Q, -d * Q, -b * Q]), w = (l.thick ?? 1) * .10 * U, g = stalk({ points: [at(-.22, -.06, -.06), ...(l.hang ? [at(.04, .12, 0), at(.22, .44, .02), at(.32, .78, .06), at(.34, 1.10, .16)] : l.sweep ? [at(.08, .03, 0), at(.42, .09, .06), at(.80, .17, .26), at(1.06, .22, .62)] : [at(.06, .10, 0), at(.34, .34, .10), at(.64, .56, .30), at(.88, .70, .62)])], radius: t => [w * (.85 + 1.15 * Math.sin(Math.PI * Math.min(1, .10 + t * .80)) ** 1.4) * (1 - .55 * t ** 5), w * (.80 * (1 - t) ** 1.5 + .11)], bones, parent, name: `flipper#${i}${side > 0 ? '.L' : '.R'}`, K: 5, first: unit([side * .55, .83, 0]), regions: ['leg_upper', 'leg_lower', 'paw'] });
      g.mesh.blend = { k: .09 * U, r: .17 * U, at: root, w: .07 * U }; meshes.push(g.mesh); arms.push({ bones: g.ids, parent, front: l.at > .5, side, pair: i, at: l.at, soft: true }); chains.push({ kind: 'tentacle', bones: g.ids, phase: side > 0 ? 0 : .5 }); } return; }
    if (stiff(l)) { for (const g of hard(l, i, parts[i], B, { U, bones, details, count: L.filter(q => q.role === 'leg').length })) { const { role, ...q } = g; (role === 'leg' ? legs : arms).push(q); } return; }
    const p = parts[i], size = l.on === 'rise' ? upper.spec.size ?? 1 : 1, k = U / p.height * size, r = p.bones.map(b => b.head).concat([p.bones[p.bones.length - 1].tail]), root = sock(l), foot = k * (l.foot ?? 1), last = r.length - 2; let J;
    if (l.role === 'leg') { const f = (root[1] - r[last][1] * foot) / (r[0][1] - r[last][1]), reach = root[1], o = l.splay || 0, h0 = r[0][1] - r[1][1], all = r[0][1] - r[last][1], h1 = f > k ? h0 * (k + (f - k) * .35) : h0 * f, drop = q => { const h = r[0][1] - q[1]; return h <= h0 ? h / h0 * h1 : h1 + (h - h0) / (all - h0) * (f * all - h1); };          // longer legs grow below the elbow and the knee: the shoulder and the haunch keep their shape
      J = r.map((q, n) => { const t = (r[0][1] - q[1]) / (r[0][1] - r[last][1]), low = n >= last; return [root[0] + (q[0] - r[0][0]) * k + o * reach * [0, .62, .66, .74, .8][n], low ? q[1] * foot : root[1] - drop(q) + o * reach * [0, .34, .05, 0, 0][n], root[2] + (q[2] - r[0][2]) * (k * .35 + f * .65) + (l.lean || 0) * reach * t]; }); J[last + 1] = add(J[last], mul(sub(r[last + 1], r[last]), foot)); if (l.hop) { const toe = len(sub(J[last + 1], J[last])), x = root[0], sole = r[last][1] * foot * .8, at = (dx, y, z) => [x + dx * reach, y, root[2] + z * reach]; J[1] = at(.05, .56 * reach, .30); J[2] = at(.07, .12 * reach, -.12); if (last > 2) J[last] = at(.08, sole, .24); J[last + 1] = add(J[last], [0, -.4 * sole, toe * 1.15]); }          // a leaper: knee high, heel low, a long flat foot
      if (l.under) { const toe = J[last + 1][2] - J[last][2], zig = q => root[2] + (q[2] - root[2]) * .62, back = root[2] + .015 * U - zig(J[last]) - toe / 2; J = J.map((q, n) => n > last ? q : [q[0], q[1], (n === 1 ? root[2] + (q[2] - root[2]) * .38 : zig(q)) + back * Math.min(1, n / last) ** 1.2]); J[last + 1][2] = J[last][2] + toe; } }          // an upright body stands over its feet
    else { const f = k * (l.length ?? 1); let a = root; J = [root]; for (let n = 0; n <= last; n++) { a = add(a, pitch(roll(mul(sub(r[n + 1], r[n]), f), l.drop || 0), (l.swing || 0) + (n > 0 ? l.bend || 0 : 0))); J.push(a); } if (stands) J = lying(J, J.map(() => .035 * U), unit([.35, 0, 1]));
      // A hand never ends inside its own belly: where the trunk is wider than the arm reaches in, the arm goes round it.
      // Before thighs drawn up under an upright body the hands rest on the knees, where they can be seen.
      const knees = L.some(q => q.under || q.round), front = knees ? sock(L.find(q => q.under || q.round)) : null;
      for (let n = 2; n < J.length; n++) { const wide = outward([B.mesh], [0, J[n][1], J[n][2]], [1, 0, 0]); let [x, y, z] = J[n]; if (wide) x = Math.max(x, wide + .045 * U); if (knees) { x = Math.max(x, Math.abs(root[0]) * (n > 2 ? 1.5 : 1.2)); z = Math.max(z, front[2] + .06 * U * (n - 1)); } J[n] = [x, y, z]; } }
    const th = k * (l.thick ?? 1), same = p.donor === B.donor && Math.abs(th / B.s - 1) < .08 && !(l.splay > .1), fits = l.role === 'leg' && p.donor !== B.donor && l.root === undefined && !l.round ? slender(p, r, k, [B.bare || B.mesh], root) : { r: 0 }, Gi = r.slice(0, -1).map((_, n) => n === last ? foot : n === 0 ? th * .5 + k * .5 * (l.root ?? 1) : th), pose = () => Gi.map((w, n) => boneMatrix(r[n], r[n + 1], J[n], J[n + 1], [w, w], n === last ? foot : null)), M = apart(pose, p, J, l.role === 'leg' && p.donor !== B.donor ? .016 * U : 0), front = l.at === undefined || l.at > .5, tag = i ? `#${i}` : '#0';
    for (const side of [1, -1]) {
      const flip = q => [q[0] * side, q[1], q[2]], parent = front ? sc[side > 0 ? 0 : 1] : ids[l.at < .25 ? 0 : 1], b = []; J.slice(0, -1).forEach((q, n) => b.push(bone(p.bones[n].name.replace(/\.L$/, '') + tag + (side > 0 ? '.L' : '.R'), n ? b[n - 1] : parent, flip(q), flip(J[n + 1])))); const m = posed(p, M, b, { mirror: side < 0 }); if (fits.most) cone(m, p, J, side, fits); if (l.under || l.round) thigh(m, p, J, side, Math.max(.055 * U, outward([B.bare || B.mesh], [0, root[1] + .02 * U, root[2]], [1, 0, 0]) - Math.abs(root[0]))); else if (!core && l.role === 'leg') tuck(m, p, B.mesh, root, U); m.owner = l.owner || 0; m.blend = { k: (same ? l.role === 'arm' ? .035 : core ? .075 : .012 : .10) * U * size, r: Math.max((same && core ? .42 : .22 * Math.max(1, l.thick ?? 1)) * U * size, fits.r), at: flip(root), w: .075 * U * size };
      if (graft) { const n = Math.min(1, last), t = l.role === 'leg' ? .55 : .5, at = mix(J[n], J[n + 1], t); m.graft = { at: flip(at), dir: flip(unit(sub(J[n + 1], J[n]))), margin: .03 * U * size }; } meshes.push(m); (l.role === 'leg' ? legs : arms).push({ bones: b, parent, front, side, pair: i, at: l.at });
      if (side > 0) l.made = { J, b, root, same, front, size };
    }
    if (l.role === 'arm' && B.part.upright) shoulder(l.made, B, meshes, flesh, U);
    if (!same && l.role === 'leg') haunch(l.made, B, meshes, flesh, U);
  });

  // --- arms in a ring, joined by a web
  if (R) { const g = await ring(R, base, load, { U, bones, meshes, flesh, graft, neck: top }); for (const a of g.arms) { legs.push(a); chains.push({ kind: 'tentacle', bones: a.bones, phase: a.phase }); } }

  // --- tail
  let ribbon = null;
  for (const [n, Q] of [plan.tail, ...(plan.tails || [])].filter(Boolean).slice(0, 9).entries()) {
    const swing = -(Q.yaw || 0) * Math.PI / 180, more = n ? `#${n}` : '', ids = base.ids, joints = base.joints; let J, b;
    if (Q.coil) {                                                // a snake: the body runs on, round itself on the ground, to a thin tip
      const root = joints[0], d = unit(sub(joints[0], joints[1])), a0 = radius(base.mesh.pos, mix(joints[0], joints[1], .5), d, .05 * U), W = a0 * (Q.thick ?? 1), turns = Q.coil, R0 = W * 3.4, gap = W * 2.35, y = W * .92, pts = [add(root, d, -.20 * U), add(root, d, -.06 * U), [root[0], mix([0, root[1], 0], [0, y, 0], .5)[1], root[2] - .10 * U]], N = Math.ceil(turns * 10), from = [0, y, root[2] - .16 * U];
      for (let i = 0; i <= N; i++) { const q = i / 10 * 2 * Math.PI, r = R0 + gap * i / 10, c = [from[0] + R0, 0, from[2]]; pts.push([c[0] - r * Math.cos(q), y * (1 - .55 * (i / N) ** 3), c[2] - r * Math.sin(q)]); }
      const thin = t => t < .30 ? 1 : Math.max(.10, 1 - ((t - .30) / .70) ** 1.7 * .92), g = stalk({ points: pts, radius: t => [W * thin(t), W * .92 * thin(t)], bones, parent: ids[0], name: 'tail' + more, K: Math.round(9 + turns * 7), n: 150 + Math.round(turns * 40), split: .16 }); b = g.ids; J = b.map(q => bones[q].head).concat([bones[b.at(-1)].tail]);
      g.mesh.blend = { k: .05 * U, r: a0 * 2, at: root, w: .06 * U }; meshes.push(g.mesh); details.push(g.free); chains.push({ kind: 'tail', bones: b });
    } else if (Q.part === 'stalk') {                                    // the hips run on into one tapering, driving tail
      const root = joints[0], d = unit(sub(joints[0], joints[1])), hips = radius(base.mesh.pos, mix(joints[0], joints[1], .35), d, .05 * U), behind = d[1] < -.75 && stands && !Q.fit, at = hips * (behind ? .62 : 1), Z = (Q.length ?? 1) * .95 * U, flat = unit([0, d[1] * .35, d[2]]), pts = [add(root, d, -.12 * U), add(root, d, .06 * U), add(root, flat, Z * .34), add(add(root, flat, Z * .68), [0, 1, 0], .02 * Z), add(add(root, flat, Z), [0, 1, 0], .10 * Z)];
      // An upright body runs straight down into its tail, which then sweeps back along the ground.
      // With legs under it the hips do not end in the tail: it leaves them at the back, clear of the thighs.
      if (behind) pts.splice(0, 5, root, ...[[.05, .85, .02], [.34, .95, .20], [.68, 1, .46], [.96, 1, .90]].map(([y, w, z]) => add(root, [0, -Math.min(y * root[1], y * Z), -w * hips - z * Z])));
      else if (d[1] < -.75) pts.splice(2, 3, ...[[.30, .0], [.56, .10], [.72, .36], [.70, .72]].map(([y, z]) => add(root, [0, -y * Z, -z * Z])));
      // Beside legs that stand on the ground a tail lies down on it: what is too long to hang goes backwards instead.
      if ((stands || R) && !Q.fit) { const thick = at * (Q.thick ?? 1) * .75; let lost = 0; for (const [i, q] of pts.entries()) { const low = thick * (1 - .6 * i / (pts.length - 1)); if (q[1] < low) lost = Math.max(lost, low - q[1]); if (lost) { q[2] -= lost; q[1] = Math.max(q[1], low); } } }
      // A fish or a whale: the narrow end of the body simply runs on, as flat or as round as it is there. A seahorse's tail rolls up towards its belly.
      const fit = Q.fit && [[1, 0, 0], unit([0, Math.abs(d[2]), d[1] * Math.sign(d[2] || -1)])].map(v => Math.max(.006 * U, outward([base.mesh], mix(joints[0], joints[1], .06), v))), thin = Q.fin && grounded.length && d[1] < -.4 ? Math.min(.3, Q.end ?? .5) : Q.end ?? .5, from = .10 * U / (Z + .10 * U);
      if (fit) { pts.length = 0; pts.push(add(root, d, -.10 * U), add(root, d, -.02 * U)); if (Q.curl) { let p = root, a = Math.atan2(d[2], -d[1]); const N = 26, step = Z / N; pts.push(p); for (let i = 1; i <= N; i++) { a += Q.curl * 2 * Math.PI * ((i / N) ** 1.9 - ((i - 1) / N) ** 1.9); p = add(p, [0, -Math.cos(a), Math.sin(a)], step); pts.push(p); } } else if (grounded.length && d[1] < -.4) { const drop = Math.min(.5 * Z, Math.max(.05 * U, root[1] - .06 * U)), long = Q.fin ? Math.max(Z, outward([base.mesh], [root[0], root[1] - .7 * drop, root[2]], [0, 0, -1]) + .07 * U) : Z; for (const [y, z] of [[.30, .10], [.66, .30], [.90, .62], [1, .95]]) pts.push([root[0], root[1] - y * drop, root[2] - z * long]); }      // a fish's tail under an upright body with legs: it sweeps back above the ground, never between the legs
        else for (const t of [.2, .5, .8, 1]) pts.push(add(root, d, Z * t)); }
      const g = stalk({ points: pts, radius: t => { if (fit) { const f = t < from ? 1 : 1 - (t - from) / (1 - from), rib = Q.ribs ? 1 + .09 * Math.abs(Math.cos(Math.PI * t * Q.ribs)) ** 8 : 1; return fit.map((w, i) => w * (Q.thick ?? 1) * rib * (thin + (1 - thin) * f ** (Q.curl ? .8 : 1.2)) * (i ? 1 : 1)); } const f = (1 - t) ** .85; return [at * (Q.thick ?? 1) * (.80 * f + .10), at * (Q.thick ?? 1) * (.98 * f + .13)]; }, bones, parent: ids[0], name: 'tail' + more, K: Q.curl ? 11 : 8, ...(fit ? { first: unit([0, Math.abs(d[2]) + .001, d[1] * Math.sign(d[2] || -1)]), n: Q.curl ? 150 : 48, ...(Q.curl ? { split: .16 } : {}) } : {}) }); b = g.ids; J = b.map(q => bones[q].head).concat([bones[b.at(-1)].tail]); if (g.free) details.push(g.free); if (fit) { g.mesh.blend = { k: .35 * fit[0], r: Math.max(...fit) * 2, at: root, w: .06 * U }; J.end = fit.map(w => w * thin); if (Q.ribbon) ribbon = { path: g.path, half: t => fit[1] * (t < from ? 1 : thin + (1 - thin) * (1 - (t - from) / (1 - from)) ** 1.2), ids: b, size: Q.ribbon, up: unit([0, Math.abs(d[2]) + .001, d[1] * Math.sign(d[2] || -1)]) }; meshes.push(g.mesh); chains.push({ kind: 'tail', bones: b }); } else {
      g.mesh.blend = { k: .14 * U, r: at * 2.2, at: root, w: .10 * U }; meshes.push(g.mesh); chains.push({ kind: 'tail', bones: b }); }
    } else {
    const p = await load(Q.part), k = U / p.height, r = p.bones.map(b => b.head).concat([p.bones.at(-1).tail]), root = base.local(0, base.part.sockets.tail), span = sub(r.at(-1), r[0]), even = r.map((q, n) => add(r[0], span, n / (r.length - 1))); J = r.map((q, n) => add(root, pitch(mul(sub(Q.fin ? add(mul(q, .12), even[n], .88) : q, r[0]), k * (Q.length ?? 1)), -(Q.lift || 0)))); if (swing) J = J.map((q, i) => add([root[0] - Math.sin(swing) * .045 * U * Math.min(1, i), root[1], root[2]], yaw(sub(q, root), swing))); if (stands || R) { const w = thickness(p).map(v => v * k * (Q.thick ?? 1)); const span = Q.fin && Q.fin !== 'fan' && Q.fin !== 'flukes' ? .24 * U * (Q.fan ?? 1) : 0; J = lying(J, J.map((_, n) => Math.max(w[Math.min(n, w.length - 1)] * (n === J.length - 1 ? .5 : 1), span * n / (J.length - 1))), yaw([0, 0, -1], swing)); } const M = r.slice(0, -1).map((_, n) => boneMatrix(r[n], r[n + 1], J[n], J[n + 1], [k * (Q.thick ?? 1), k * (Q.thick ?? 1)])); b = []; J.slice(0, -1).forEach((q, n) => b.push(bone(p.bones[n].name + more, n ? b[n - 1] : ids[0], q, J[n + 1]))); const m = posed(p, M, b); m.owner = Q.owner || 0; const broad = Math.max(1, (Q.thick ?? 1) / 1.8), same = p.donor === base.donor; const plate = same && core; m.blend = { k: (plate ? .085 : same ? .02 : .05) * U * broad, r: (plate ? .30 : .10) * U * broad, at: root, w: .05 * U * broad }; if (graft && len(sub(J[1], J[0])) > .05 * U) m.graft = { at: J[1], dir: unit(sub(J[2], J[0])), margin: .02 * U }; meshes.push(m); chains.push({ kind: 'tail', bones: b });
    // The spine's own muscle runs out along the root of the tail.
    if (!same) for (const x of [1, -1]) { const w = radius(m.pos, mix(J[0], J[1], .6), sub(J[1], J[0]), .02 * U), c = joints[0], to = add(mix(J[0], J[1], .9), [x * w * .5, 0, 0]); flesh.push(strap([base.mesh, m], { from: add(c, unit([x * .5, .8, -.2]), outward([base.mesh], c, unit([x * .5, .8, -.2]))), to, core: t => mix(c, mix(J[0], J[1], .9), t), r: w * 1.3 })); }
    }
    if (Q.fin) { const n = J.length - 1, d = unit(sub(J[n], J[n - 1])), size = .42 * U * (Q.fan ?? 1), last = b[b.length - 1]; if (Q.fin === 'fan') details.push(...plateFan({ tip: add(J[n], d, -.02 * U), out: d, size: .40 * U * (Q.fan ?? 1) * (Q.thick ?? 1), bone: last })); else details.push(tailFin({ kind: Q.fin, tip: J[n], out: d, root: J.end ? J.end[Q.fin === 'flukes' ? 0 : 1] * .85 : .035 * U, size, bone: last, level: Q.fin === 'flukes' })); 
      // The lower half of the blade folds up as far as the ground asks for it.
      if (stands || R) { const f = details.at(-1).pos, y0 = J[n][1], free = Math.max(.02 * U, y0 - .012 * U); let lo = y0; for (let i = 1; i < f.length; i += 3) lo = Math.min(lo, f[i]); if (y0 - lo > free) for (let i = 1; i < f.length; i += 3) if (f[i] < y0) f[i] = y0 - (y0 - f[i]) * free / (y0 - lo); } }
  }
  // --- along the back
  const spine = base.joints.slice(0, 7), back = t => { const x = clamp(t, 0, 1) * 5.6, i = Math.min(5, Math.floor(x)), p = mix(spine[i], spine[i + 1], x - i), d = unit(sub(spine[i + 1], spine[i])), n = unit([0, d[2], -d[1]]); return { p: add(p, n, crest(base.mesh, p, n)), n, back: mul(d, -1), bone: base.ids[Math.min(5, i)] }; };
  const shell = (plan.back || []).some(D => D.kind === 'shell') ? await load('trunk_shell') : null, girth = t => { const x = clamp(t, 0, 1) * 5.6, i = Math.min(5, Math.floor(x)); return outward([base.bare || base.mesh], mix(spine[i], spine[i + 1], x - i), [1, 0, 0]) || .1 * U; };
  const deep = t => { const q = back(t), down = mul(q.n, -1), x = clamp(t, 0, 1) * 5.6, i = Math.min(5, Math.floor(x)), c = mix(spine[i], spine[i + 1], x - i); return len(sub(q.p, c)) + (outward([base.bare || base.mesh], c, down) || .1 * U); };
  const under = t => { const x = clamp(t, 0, 1) * 5.6, i = Math.min(5, Math.floor(x)), p = mix(spine[i], spine[i + 1], x - i), d = unit(sub(spine[i + 1], spine[i])), n = unit([0, -d[2], d[1]]); return { p: add(p, n, crest(base.mesh, p, n)), n, back: mul(d, -1), bone: base.ids[Math.min(5, i)] }; }, fins = [];
  for (const [n, D] of (plan.fins || []).slice(0, 14).entries()) if (/^(pectoral|pelvic|mantle)$/.test(D.kind)) fins.push(...pairFin(D, n, { spine, U, mesh: base.bare || base.mesh, bone, ids: base.ids, details })); else details.push(bodyFin(D, n, { back, under, U, bone }));
  if (ribbon) details.push(ribbonFin(ribbon, back, under, U));
  for (const D of plan.back || []) {
    if (D.kind === 'prickles') { const g = prickles(D, base.bare || base.mesh, base.ids, U); if (g) details.push(g); }
    else if (/^(shell|snail|hump|quills|spines|plates)$/.test(D.kind)) onBack(D, { back, girth, deep, base, U, details, flesh, shell });
    else if (D.kind === 'sail') { const pts = [0, .2, .4, .6, .8, 1].map(t => back(D.from + (D.to - D.from) * t)); details.push(fin({ root: pts.map(q => q.p), rise: pts.map(q => unit(add(q.n, q.back, .35))), size: D.size * U, profile: D.shape === 'dorsal' ? s => s < .72 ? .06 + .94 * (s / .72) ** 1.5 : Math.max(.06, (1 - s) / .28) : s => Math.sin(Math.PI * Math.min(1, .08 + s * .9)) ** .7, bones: s => { const q = back(D.from + (D.to - D.from) * s); return [[q.bone, 1]]; }, rays: 9 })); }
    else { const N = D.count || 14, points = Array.from({ length: N }, (_, i) => { const t = i / (N - 1), q = back(D.to + (D.from - D.to) * t); return { ...q, k: .45 + .55 * Math.sin(Math.PI * (.12 + .80 * t)) }; }); details.push(spines({ points, size: D.size * U, kind: D.kind })); }
  }
  // A test that only asks where things sit needs no skin: it takes the parts as they are laid out.
  if (globalThis.FORGE_PARTS) { const laid = { meshes, details, flesh, bones, legs, arms, chains, eyes, sockets, fins, base, upper, top, swims: !!plan.swims, unit: U / .75, height: U }; if (globalThis.FORGE_PARTS(meshes, laid)) return laid; }
  const skin = fuse(meshes, h, { zones, carve, flesh, details, U, most: detail < .6 ? 6.5e5 : 1.15e6 });          // Light: a coarser grid for many-eyed, many-fingered beings; a plain animal needs a tenth of it
  express(skin, eyes, plan.eyes || {});
  const person = [plan.rise, plan.trunk].find(t => /_(human|woman)$/.test(t?.part || '')); if (person) doll(skin, bones, person === plan.rise ? '.up' : '', U);
  // What a visitor can name or tap apart from the skin around it: 5 a trunk or snout, 4 a tusk.
  if (ivory.size) for (let i = 0; i < skin.count; i++) if (skin.claw[i] < -.5 && ivory.has(skin.joints[i * 4])) skin.grown[i] = 4;
  if (noses.length) { const mine = new Set(noses); for (let i = 0; i < skin.count; i++) { if (skin.grown[i]) continue; let w = 0; for (let j = 0; j < 4; j++) if (mine.has(skin.joints[i * 4 + j])) w += skin.weights[i * 4 + j]; if (w > .5) skin.grown[i] = 5; } }
  if (plan.relief) roughen(skin, plan.relief.amount * U, U);
  // Distance travelled from the nose, along the body and down each limb: patterns run along it.
  const along = new Float32Array(skin.count), lead = plan.heads?.length ? sockets.nose : top.joints[6]; for (let i = 0; i < skin.count; i++) { const p = [skin.pos[i * 3], skin.pos[i * 3 + 1], skin.pos[i * 3 + 2]]; along[i] = Math.max(0, lead[2] - p[2]) + Math.max(0, base.joints[0][1] - p[1]) * .55 + Math.abs(p[0]) * .15; }
  const { ids } = base, { hold, gn, cut, side, kin, ...out } = skin; out.kin = border(skin, U); void kin; void hold; void gn; void cut; void side; return { ...out, along, bones, legs, arms, chains, eyes, sockets, fins, swims: !!plan.swims, unit: U / .75, height: U, scheme: R ? 'ring' : upper ? 'stacked' : 'standing', upper: upper && { ids: upper.ids, scapulae: upper.sc }, ids: { pelvis: ids[0], spine1: ids[1], spine2: ids[2], chest: ids[3], neck1: top.ids[4], neck2: top.ids[5] } };
}
// Under an upright body a thigh is round about its own bone. The haunch of a four-legged animal also carries flank and groin: whatever
// lies further from the bone than the hip is wide is drawn in, ring by ring, down to the knee.
function thigh(m, p, J, side, wide) {
  const f = q => [q[0] * side, q[1], q[2]], a = f(J[0]), b = f(J[1]), d = sub(b, a), L = len(d) || 1, u = mul(d, 1 / L), n = p.count, ring = []; const femur = i => { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] === 0) w += p.weights[i * 4 + j]; return w; };
  for (let i = 0; i < n; i++) { const q = sub([m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], a), t = dot(q, u) / L; if (t > .88 && t < 1.05) ring.push(len(sub(q, mul(u, t * L)))); } ring.sort((x, y) => x - y); const knee = ring.length ? Math.min(wide * .95, ring[ring.length >> 1] * 1.1) : wide * .6;
  for (let i = 0; i < n; i++) { const w = ease((femur(i) - .15) / .5); if (!w) continue; const P = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]], q = sub(P, a), t = dot(q, u) / L, c = add(a, u, L * clamp(t, 0, 1)), e = sub(P, c), r = len(e), R = wide * 1.02 + (knee - wide * 1.02) * ease(clamp(t, 0, 1)) , k = .62 * R; if (r <= k) continue; const s = 1 + w * ((k + (R - k) * (1 - Math.exp(-(r - k) / (R - k)))) / r - 1); for (let j = 0; j < 3; j++) m.pos[i * 3 + j] = c[j] + e[j] * s; }
  m.normal = normals(m.pos, m.tri);
}
// The inside of a borrowed thigh or shoulder reaches the middle of the animal it came from. Under a slimmer body it is drawn up into that body.
function tuck(m, p, trunk, root, U) {
  const n = 36, low = new Float32Array(n).fill(9), z0 = root[2] - .30 * U, dz = .60 * U / n; for (let i = 0; i < trunk.pos.length; i += 3) { if (Math.abs(trunk.pos[i]) > .05 * U) continue; const k = Math.floor((trunk.pos[i + 2] - z0) / dz); if (k >= 0 && k < n) low[k] = Math.min(low[k], trunk.pos[i + 1]); } for (let k = 1; k < n; k++) if (low[k] > 8) low[k] = low[k - 1]; for (let k = n - 2; k >= 0; k--) if (low[k] > 8) low[k] = low[k + 1]; if (low[0] > 8) return; let moved = 0;
  for (let i = 0; i < m.pos.length; i += 3) { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i / 3 * 4 + j] === 0) w += p.weights[i / 3 * 4 + j]; if (w < .4) continue; const line = low[clamp(Math.floor((m.pos[i + 2] - z0) / dz), 0, n - 1)] + .018 * U, y = m.pos[i + 1]; if (y >= line) continue; const f = (1 - ease((Math.abs(m.pos[i]) / Math.abs(root[0]) - .22) / .45)) * ease((w - .4) / .3); if (f > 0) { m.pos[i + 1] = y + (line - y) * f; moved++; } }
  if (moved) m.normal = normals(m.pos, m.tri);
}
// The thigh of a heavy animal on a light body: what is broader than the body it hangs on (loins, flank, the fold of the groin) is drawn in to a cone round the bone.
function slender(p, r, k, trunk, root) {
  const d = unit(sub(r[1], r[0])), L = len(sub(r[1], r[0])), tall = Math.max(...[0, .10, -.10].map(z => { const c = [0, root[1], root[2] + z]; return outward(trunk, c, [0, 1, 0]) + outward(trunk, c, [0, -1, 0]); })), top = [], low = []; for (let i = 0; i < p.count; i++) { const q = sub([p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]], r[0]), h = dot(q, d), out = len(sub(q, mul(d, h))); if (p.joints[i * 4] === 0 && p.weights[i * 4] > .6) top.push(out); if (p.joints[i * 4] === 1 && h > L * 1.05 && h < L * 1.45) low.push(out); }
  if (!top.length || !low.length || !(tall > 0)) return { r: 0 }; const at = (a, t) => a.sort((x, y) => x - y)[Math.floor(a.length * t)] * k, wide = at(top, .92), knee = at(low, .5), most = Math.max(knee * 1.5, tall * .46); if (globalThis.FORGE_LOG) console.log('thigh', p.donor, wide.toFixed(3), 'knee', knee.toFixed(3), 'on', tall.toFixed(3), 'most', most.toFixed(3)); return wide > most * 1.1 ? { r: most * 1.4, knee: knee * 1.12, most } : { r: 0 };
}
function cone(m, p, J, side, { knee, most }) {
  const a = [J[0][0] * side, J[0][1], J[0][2]], b = [J[1][0] * side, J[1][1], J[1][2]], d = unit(sub(b, a)), L = len(sub(b, a)); for (let i = 0; i < m.pos.length; i += 3) { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i / 3 * 4 + j] === 0) w += p.weights[i / 3 * 4 + j]; if (w < .02) continue; const q = sub([m.pos[i], m.pos[i + 1], m.pos[i + 2]], a), h = dot(q, d), v = sub(q, mul(d, h)), out = len(v), lim = knee + (most - knee) * ease(1 - clamp(h / L, 0, 1)), high = Math.max(h, -most * .8), f = out > lim ? (lim + (out - lim) * .10) / out : 1; for (let c = 0; c < 3; c++) m.pos[i + c] += (a[c] + d[c] * high + v[c] * f - m.pos[i + c]) * ease(w / .3); }
  m.normal = normals(m.pos, m.tri);
}
// Thick legs under narrow hips: from the knee down they stand far enough apart never to grow into each other.
function apart(pose, p, J, gap) {
  const M = pose(); if (!gap) return M; let inner = 9; for (let i = 0; i < p.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (p.joints[i * 4 + j] > 0) w += p.weights[i * 4 + j]; if (w < .9) continue; const k = p.joints[i * 4]; inner = Math.min(inner, apply(M[k], [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]])[0]); }
  if (inner >= gap || inner > 8) return M; for (let n = 1; n < J.length; n++) J[n] = add(J[n], [gap - inner, 0, 0]); return pose();
}
// Narrow or widen a neck about its own line; `where` says how much, by height along it.
function squeeze(P, root, d, by, where) { for (let i = 0; i < P.length; i += 3) { const q = [P[i] - root[0], P[i + 1] - root[1], P[i + 2] - root[2]], h = dot(q, d), w = where(h, i / 3); if (w <= 0) continue; const f = 1 + (by - 1) * w; for (let j = 0; j < 3; j++) { const on = d[j] * h; P[i + j] = root[j] + on + (q[j] - on) * f; } } }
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
function crest(m, p, n) {          // a coarse skin has no corner so close to the line: look a little wider, never at the inside
  for (let near = .018; near < .2; near *= 1.7) { let best = 0; for (let i = 0; i < m.pos.length; i += 3) { const d = [m.pos[i] - p[0], m.pos[i + 1] - p[1], m.pos[i + 2] - p[2]], h = dot(d, n); if (h > best && len(sub(d, mul(n, h))) < near) best = h; } if (best) return best; } return 0;
}

// An expression is made by moving the skin round the sculpted eyes, so nothing is cut or remeshed: the lids come down (or go up), more at one corner
// than the other when they slant, and a brow swells over the eye and is drawn down or up towards the nose.
function express(skin, eyes, { open = 1, low = 1, slant = 0, brow = 0, frown = 0, pop = 1 }) {
  if (open === 1 && low === 1 && !slant && !brow && pop === 1) return;
  const P = skin.pos, soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, moved = new Uint8Array(P.length / 3);
  for (const [n, e] of eyes.entries()) {
    const r = e.r, at = e.at, X = unit(cross([0, 1, 0], e.dir)), Y = cross(e.dir, X), out = dot(e.at, X) > 0 ? 1 : -1;
    for (let i = 0; i < P.length; i += 3) {
      const q = [P[i] - at[0], P[i + 1] - at[1], P[i + 2] - at[2]], d = len(q); if (d > r * 3) continue;
      const u = dot(q, X) * out / r, h = dot(q, Y) / r, f = dot(q, e.dir) / r; let to = q;
      const near = 1 - soft((d / r - 1.15) / 1.25), w = near * soft((Math.abs(h) - .02) / .25) * soft((f + .1) / .5);
      if (w > 0) {                                                    // a turn about the line through the eye's corners, as in a blink
        const edge = h > 0 ? clamp(.66 * open + slant * .55 * clamp(u, -1, 1), .04, .97) : -clamp(.56 * low - slant * .35 * clamp(u, -1, 1), .04, .97), a = w * (Math.asin(h > 0 ? .66 : -.56) - Math.asin(edge));
        const c = Math.cos(a), s = Math.sin(a), y = dot(to, Y), z = dot(to, e.dir); to = add(add(to, Y, y * c - z * s - y), e.dir, y * s + z * c - z);
      }
      if (brow) {
        const g = Math.exp(-(((h - 1.05 - frown * .5 * clamp(u, -1.2, 1.2)) / .42) ** 2)) * soft((1.9 - Math.abs(u)) / .6) * soft((f + .3) / .6);
        if (g > .02) to = add(add(to, e.dir, r * .62 * brow * g), Y, -r * .28 * brow * g);
      }
      if (pop !== 1 && near > 0) to = mul(to, 1 + (pop - 1) * near);       // the whole eye grows, and the skin round it with it
      if (to !== q) { moved[i / 3] = 1; for (let k = 0; k < 3; k++) P[i + k] = at[k] + to[k]; }
    }
    if (pop !== 1) eyes[n] = { ...e, r: r * pop };
  }
  const N = skin.normal, sum = new Float32Array(P.length), T = skin.tri;      // the light follows the new shape
  for (let t = 0; t < T.length; t += 3) {
    const [a, b, c] = [T[t], T[t + 1], T[t + 2]]; if (!moved[a] && !moved[b] && !moved[c]) continue;
    const va = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], n = cross(sub([P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], va), sub([P[c * 3], P[c * 3 + 1], P[c * 3 + 2]], va));
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) sum[v * 3 + k] += n[k];
  }
  for (let v = 0; v < moved.length; v++) if (moved[v]) { const n = unit([sum[v * 3], sum[v * 3 + 1], sum[v * 3 + 2]]); for (let k = 0; k < 3; k++) N[v * 3 + k] = n[k]; }
}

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
// A person's chest is as smooth as a doll's: the sculpture's small points are taken off, on every body that has a person's trunk.
function doll(b, bones, up, U) {
  const at = n => bones.find(x => x.name === n + up) || bones.find(x => x.name === n), low = at('pelvis'), high = at('neck1'); if (!low || !high) return;
  const P = b.pos, n = b.count, from = low.head[1] + .5 * (high.head[1] - low.head[1]), to = high.head[1] - .1 * (high.head[1] - low.head[1]), R = .033 * U, tips = [null, null];
  const limb = i => { let w = 0; for (let j = 0; j < 4; j++) if (!/^(spine|chest|neck1|pelvis)/.test(bones[b.joints[i * 4 + j]]?.name || '')) w += b.weights[i * 4 + j]; return w; };
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], side = x < 0 ? 0 : 1; if (y < from || y > to || Math.abs(x) < .025 * U || Math.abs(x) > .12 * U || limb(i) > .5) continue; if (tips[side] === null || P[i * 3 + 2] > P[tips[side] * 3 + 2]) tips[side] = i; }
  const weight = new Float32Array(n); for (const t of tips) if (t !== null) for (let i = 0; i < n; i++) { const d = Math.hypot(P[i * 3] - P[t * 3], P[i * 3 + 1] - P[t * 3 + 1], P[i * 3 + 2] - P[t * 3 + 2]); if (d < R) weight[i] = Math.max(weight[i], 1 - (d / R) ** 2); }
  if (!weight.some(w => w)) return;
  const sum = new Float32Array(n * 3), deg = new Uint16Array(n), tri = b.tri;
  let edge = 0, edges = 0; for (let t = 0; t < tri.length; t += 3) if (weight[tri[t]]) { const a = tri[t] * 3, q = tri[t + 1] * 3; edge += Math.hypot(P[a] - P[q], P[a + 1] - P[q + 1], P[a + 2] - P[q + 2]); edges++; }
  const passes = Math.min(160, Math.ceil(14 * (.66 / Math.max(.1, edge / edges / R)) ** 2.7));         // a finer mesh needs more passes for the same smoothness
  for (let pass = 0; pass < passes; pass++) { sum.fill(0); deg.fill(0); for (let t = 0; t < tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = tri[t + k]; if (!weight[a]) continue; for (const q of [tri[t + (k + 1) % 3], tri[t + (k + 2) % 3]]) { for (let c = 0; c < 3; c++) sum[a * 3 + c] += P[q * 3 + c]; deg[a]++; } } for (let i = 0; i < n; i++) if (deg[i]) for (let c = 0; c < 3; c++) P[i * 3 + c] += (sum[i * 3 + c] / deg[i] - P[i * 3 + c]) * .6 * weight[i]; }
  const flat = normals(P, tri); for (let i = 0; i < n; i++) if (weight[i]) for (let c = 0; c < 3; c++) b.normal[i * 3 + c] = flat[i * 3 + c];
}
function roughen(b, amount, U) {
  const h = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }, vn = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = [x - X, y - Y, z - Z].map(t => t * t * (3 - 2 * t)); let s = 0; for (let k = 0; k < 8; k++) s += h(X + (k & 1), Y + (k >> 1 & 1), Z + (k >> 2)) * (k & 1 ? f[0] : 1 - f[0]) * (k & 2 ? f[1] : 1 - f[1]) * (k & 4 ? f[2] : 1 - f[2]); return s; };
  for (let i = 0; i < b.count; i++) { if (b.claw[i]) continue; const x = b.pos[i * 3] / U, y = b.pos[i * 3 + 1] / U, z = b.pos[i * 3 + 2] / U, face = b.regions[i * 24 + REGION.lid] * 3 + b.regions[i * 24 + REGION.eyering] + b.regions[i * 24 + REGION.lip] + b.regions[i * 24 + REGION.nose], ridged = 1 - Math.abs(vn(x * 11, y * 11, z * 11) * 2 - 1), e = ((ridged - .6) * .9 + (vn(x * 27, y * 27, z * 27) - .5) * .5) * amount * Math.max(0, 1 - face); for (let k = 0; k < 3; k++) b.pos[i * 3 + k] += b.normal[i * 3 + k] * e; }
  const n = normals(b.pos, b.tri); for (let i = 0; i < n.length; i++) b.normal[i] = b.normal[i] * .35 + n[i] * .65; for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(b.normal[i], b.normal[i + 1], b.normal[i + 2]) || 1; for (let k = 0; k < 3; k++) b.normal[i + k] /= l; }
}
