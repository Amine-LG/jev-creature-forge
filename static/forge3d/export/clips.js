// Skeleton and looping clips, sampled from the same pose solver that moves the animal on the page.
import * as THREE from 'three';
import { Rig } from '../rig.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), I = new THREE.Matrix4(), smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const euler = (x, y, z) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const gaze = L => euler(-L.y * .18 + .02, (L.tx - L.x) * .22 + L.x * .1, 0);      // as in creature.js: eyes lead the head

// Everything that hangs on the body, expressed in the body's rest pose. Leaves the living creature as it was.
export function rest(creature, time = 0) {
  const { family: F, parts, rig } = creature, still = F.bones.map(() => I), growth = parts.growth; parts.growth = 1;
  const at = t => { parts.update(still, t); return parts.items.map(i => i.mesh.matrix.clone()); }, first = at(time), later = [.41, 1.7, 3.3, 5.9].map(d => at(time + d)); parts.growth = growth; parts.update(rig.matrices, time);
  const items = parts.items.map((item, k) => ({ item, matrix: first[k], sways: later.some(m => m[k].elements.some((v, j) => Math.abs(v - first[k].elements[j]) > 1e-5)) }));
  const L = rig.look, keep = { ...L }, was = { walk: rig.walk, target: rig.walkTarget, growth: rig.growth }; Object.assign(L, { x: 0, y: 0, tx: 0, ty: 0 }); rig.walk = rig.walkTarget = 0; rig.growth = 1; creature.update(0, time);
  const eyes = creature.eyes.map(mesh => { const { bone, r } = mesh.userData.eye, m = rig.matrices[bone].clone().invert().multiply(mesh.matrix), p = V(), q = Q(); m.decompose(p, q, V()); return { mesh, bone, r, at: p, turn: q }; });
  Object.assign(L, keep); rig.walk = was.walk; rig.walkTarget = was.target; rig.growth = was.growth; return { items, eyes };
}

// Joints: the body's bones, one for each eye, one for each part that moves by itself (wings, a stinger tail).
export function skeleton(creature, { items, eyes }) {
  const F = creature.family, names = new Set(), name = n => { let s = n, k = 2; while (names.has(s)) s = `${n}_${k++}`; names.add(s); return s; }, joints = F.bones.map((b, i) => ({ name: name(b.name), parent: b.parent, head: b.head.clone(), turn: along(b), kind: 'bone', bone: i }));
  eyes.forEach((e, k) => { e.joint = joints.length; joints.push({ name: name(`eye${eyes.length > 2 ? (k >> 1) + 1 : ''}${Math.abs(e.at.x) < 1e-4 ? '' : e.at.x > 0 ? '.L' : '.R'}`), parent: e.bone, head: e.at.clone(), turn: e.turn.clone(), kind: 'eye', eye: e }); });
  for (const p of items) { if (!p.sways) { p.joint = p.item.bone; continue; } p.joint = joints.length; joints.push({ name: name(`${p.item.name}${p.item.middle ? '' : p.item.side > 0 ? '.L' : '.R'}`), parent: p.item.bone, head: V().setFromMatrixPosition(p.matrix), turn: Q(), kind: 'part', part: p }); }
  for (const j of joints) { j.bind = new THREE.Matrix4().compose(j.head, j.turn, V(1, 1, 1)); j.inverse = j.bind.clone().invert(); } return joints;
}
// A joint's own Y axis runs along its bone, which is how Blender and most rigs draw bones.
function along(b) { const y = b.tail.clone().sub(b.head); if (y.lengthSq() < 1e-10) return Q(); y.normalize(); const x = Math.abs(y.x) < .9 ? V(1, 0, 0) : V(0, 0, 1); x.addScaledVector(y, -x.dot(y)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); }

class Sampler {
  constructor(creature, joints) { this.creature = creature; this.joints = joints; this.rig = new Rig(creature.family); Object.assign(this.rig.style, creature.rig.style); this.rig.flickAt = [1e9, 1e9]; this.rig.blinkAt = 1e9; }
  // Global transform of every joint at time t.
  pose(dt, t, clock) {
    const { rig, creature: C, joints } = this, M = rig.update(dt, t), L = rig.look, parts = C.parts, growth = parts.growth; parts.growth = 1; parts.update(M, clock); parts.growth = growth;
    const out = joints.map(j => { let m; if (j.kind === 'bone') m = M[j.bone].clone().multiply(j.bind); else if (j.kind === 'eye') m = M[j.eye.bone].clone().multiply(new THREE.Matrix4().compose(j.head, j.turn.clone().multiply(gaze({ x: 0, y: 0, tx: 0 }).invert()).multiply(gaze(L)), V(1, 1, 1))); else m = j.part.item.mesh.matrix.clone().multiply(j.part.matrix.clone().invert()).multiply(j.bind); const p = V(), q = Q(); m.decompose(p, q, V()); return { p, q }; });
    return { out, blink: rig.blink, feet: rig.legs.map(g => g.bones.map(b => b)) };
  }
  local(out) { return this.joints.map((j, i) => { if (j.parent < 0) return { p: out[i].p.clone(), q: out[i].q.clone() }; const o = out[j.parent], inv = o.q.clone().invert(); return { p: out[i].p.clone().sub(o.p).applyQuaternion(inv), q: inv.multiply(out[i].q) }; }); }
  global(loc) { const out = []; this.joints.forEach((j, i) => { const l = loc[i]; if (j.parent < 0) out.push({ p: l.p.clone(), q: l.q.clone() }); else { const o = out[j.parent]; out.push({ p: l.p.clone().applyQuaternion(o.q).add(o.p), q: o.q.clone().multiply(l.q) }); } }); return out; }
}
// How the creature stands on the page when nothing moves it: the first frame of Idle, as one matrix per bone.
export function standing(creature) { const rig = new Rig(creature.family); Object.assign(rig.style, creature.rig.style); rig.flickAt = [1e9, 1e9]; rig.blinkAt = 1e9; rig.update(0, -2); let M; for (let k = -47; k <= 0; k++) M = rig.update(1 / 24, k / 24); return M; }
// Mixes two poses joint by joint, then bends each leg so its foot stays exactly where both poses had it.
function mix(S, a, b, w) {
  if (w <= 0) return a.out; const la = S.local(a.out), lb = S.local(b.out), out = S.global(la.map((l, i) => ({ p: l.p.lerp(lb[i].p, w), q: l.q.slerp(lb[i].q, w) })));
  for (const [u, l, m, f] of a.feet) {
    const goal = a.out[f].p.clone().lerp(b.out[f].p, w), turn = a.out[f].q.clone().slerp(b.out[f].q, w), A = out[u].p, knee = out[l].p.clone(), ankle = out[m].p.clone(), to = ankle.clone().add(goal).sub(out[f].p), r1 = knee.distanceTo(A), r2 = ankle.distanceTo(knee), d = to.clone().sub(A), D = Math.min(Math.max(d.length(), Math.abs(r1 - r2) + 1e-5), r1 + r2 - 1e-6); d.normalize();
    const pole = knee.clone().sub(A); pole.addScaledVector(d, -pole.dot(d)); if (pole.lengthSq() < 1e-12) continue; pole.normalize(); const x = (D * D + r1 * r1 - r2 * r2) / (2 * D), k2 = A.clone().addScaledVector(d, x).addScaledVector(pole, Math.sqrt(Math.max(0, r1 * r1 - x * x))), a2 = A.clone().addScaledVector(d, D);
    const q1 = Q().setFromUnitVectors(knee.clone().sub(A).normalize(), k2.clone().sub(A).normalize()), q2 = Q().setFromUnitVectors(ankle.clone().sub(knee).normalize(), a2.clone().sub(k2).normalize()); out[u].q.premultiply(q1); out[l].q.premultiply(q2); out[l].p.copy(k2); out[m].p.copy(a2); out[f].p.copy(goal); out[f].q.copy(turn);
  } return out;
}
function loop(S, { name, seconds, fade, fps, before = () => {}, start = 0 }) {
  const n = Math.round(seconds * fps), lead = Math.round(fade * fps), dt = seconds / n, shots = new Map(); before(-fade); S.pose(0, start - fade, start - fade);
  for (let k = -lead; k <= n; k++) { before(k * dt); shots.set(k, S.pose(k > -lead ? dt : 0, start + k * dt, start + k * dt)); }
  const times = [], poses = [], blink = []; for (let k = 0; k <= n; k++) { const w = k > n - lead ? smooth((k - n + lead) / lead) : 0, a = shots.get(k), b = w ? shots.get(k - n) : a; times.push(k * dt); poses.push(S.local(mix(S, a, b, w))); blink.push(a.blink * (1 - w) + b.blink * w); }
  poses[n] = poses[0].map(l => ({ p: l.p.clone(), q: l.q.clone() })); blink[n] = blink[0]; return { name, times, poses, blink, seconds };
}

export async function clips(creature, joints, pause = () => {}) {
  const list = [], blinkOnce = (S, at) => t => { const R = S.rig; if (t > at && !S.blinked) { S.blinked = true; R.blinkAt = -1; } else if (R.blinkAt < 1e8) R.blinkAt = 1e9; };
  { const S = new Sampler(creature, joints), blink = blinkOnce(S, 3); let ears = [2.2, 5.1]; list.push(loop(S, { name: 'Idle', seconds: 8, fade: 2, fps: 24, before: t => { blink(t); ears.forEach((e, i) => { if (t > e) { S.rig.flickAt[i] = -1; ears[i] = 1e9; } else S.rig.flickAt[i] = 1e9; }); } })); } await pause();
  { const S = new Sampler(creature, joints), R = S.rig; if (R.legs.length) { R.walk = R.walkTarget = 1; const c = R.style.cycle, n = Math.max(2, Math.round(3.6 / c)), fps = Math.round(c * 30) / c, clip = loop(S, { name: 'Walk', seconds: n * c, fade: c, fps }), was = R.travel; R.update(.1, 40); clip.speed = (R.travel - was) / .1; list.push(clip); } } await pause();
  { const S = new Sampler(creature, joints), L = S.rig.look, blink = blinkOnce(S, 1.9), way = [[.35, [.75, .12]], [2.0, [-.75, .02]], [3.6, [0, 0]]]; list.push(loop(S, { name: 'Look', seconds: 6, fade: .9, fps: 24, before: t => { blink(t); L.tx = L.ty = 0; for (const [at, [x, y]] of way) { const w = smooth((t - at) / .7); L.tx += (x - L.tx) * w; L.ty += (y - L.ty) * w; } } })); } await pause();
  // The same joints get keys in every clip, so switching clips never leaves a joint behind.
  const zero = new Sampler(creature, joints).local(joints.map(j => ({ p: j.head, q: j.turn }))), turns = joints.map(() => false), moves = joints.map(() => false);
  for (const c of list) for (const pose of c.poses) pose.forEach((l, i) => { if (Math.abs(l.q.dot(zero[i].q)) < 1 - 2e-8) turns[i] = true; if (l.p.distanceToSquared(zero[i].p) > 1e-9) moves[i] = true; });
  for (const c of list) c.poses.forEach((pose, k) => k && pose.forEach((l, i) => { if (l.q.dot(c.poses[k - 1][i].q) < 0) l.q.set(-l.q.x, -l.q.y, -l.q.z, -l.q.w); }));
  return { list, zero, turns, moves };
}
