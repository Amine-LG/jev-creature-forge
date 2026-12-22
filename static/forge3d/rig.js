// Pose solver: idle life, planted feet and walking. World axes: +Y up, +Z forward, +X the animal's left.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const rot = (x = 0, y = 0, z = 0) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const wave = (t, a, b) => Math.sin(t * a) * .6 + Math.sin(t * b + 1.7) * .4;      // never repeats visibly
const FORE = ['humerus', 'radius', 'metacarpus', 'forepaw'], HIND = ['femur', 'tibia', 'metatarsus', 'hindpaw'];

export class Rig {
  constructor(family) {
    this.family = family; const n = family.bones.length;
    this.rot = Array.from({ length: n }, Q); this.pos = Array.from({ length: n }, () => V()); this.matrices = Array.from({ length: n }, () => new THREE.Matrix4());
    this.look = { x: 0, y: 0, tx: 0, ty: 0 }; this.walk = 0; this.walkTarget = 0; this.phase = 0; this.travel = 0; this.blinkAt = 1.5; this.blink = 0; this.flick = [0, 0]; this.flickAt = [2, 3.4];
    this.style = { cycle: 1.05, stride: .62, duty: .64, lift: .07, crouch: 0, headLow: 0, energy: 1 }; this.setShape({ heads: family.bones.map(b => b.head), tails: family.bones.map(b => b.tail) });
  }
  setShape(shape) {
    this.heads = shape.heads; this.tails = shape.tails; const b = this.family.boneIndex, h = k => this.heads[b[k]];
    this.legs = [];
    for (const [front, chain] of [[true, FORE], [false, HIND]]) for (const s of ['.L', '.R']) {
      if (b[chain[0] + s] === undefined) continue;
      const [u, l, m, p] = chain.map(k => b[k + s]); this.legs.push({ front, side: s === '.L' ? 1 : -1, u, l, m, p, parent: this.family.bones[u].parent, foot: this.heads[p].clone() });
    }
    this.size = this.family.unit * (h('scapula.L') ? h('scapula.L').y / this.family.bones[b['scapula.L']].head.y : 1);
  }
  set(i, q, head = null) {                                         // global rotation q, joint placed by its parent
    const parent = this.family.bones[i].parent; this.rot[i].copy(q);
    if (head) this.pos[i].copy(head); else if (parent >= 0) this.pos[i].copy(this.heads[i]).sub(this.heads[parent]).applyQuaternion(this.rot[parent]).add(this.pos[parent]);
  }
  child(name, local) { const i = this.family.boneIndex[name]; if (i === undefined) return; const p = this.family.bones[i].parent; this.set(i, p < 0 ? local : this.rot[p].clone().multiply(local)); }
  update(dt, t) {
    const S = this.style, b = this.family.boneIndex, L = this.look, k = 1 - Math.exp(-dt * 3.2);
    L.x += (L.tx - L.x) * k; L.y += (L.ty - L.y) * k; this.walk += (this.walkTarget - this.walk) * (1 - Math.exp(-dt * 2.4));
    const w = smooth(this.walk), stride = S.stride * this.size, speed = stride / (S.cycle * S.duty) * w;
    this.phase = (this.phase + dt / S.cycle * (this.walk > .02 ? Math.max(w, .25) : 0)) % 1; this.travel += dt * speed;
    // Breath, blink and ear flicks.
    const breath = this.breath = Math.sin(t * (1.5 + w * 1.6)) * .5 + .5;
    if (t > this.blinkAt) { this.blinkStart = t; this.blinkAt = t + 2.2 + Math.random() * 5; }
    const q = (t - (this.blinkStart ?? -9)) / .21; this.blink = q < 1 ? Math.sin(Math.min(q, 1) * Math.PI) ** .7 : 0;
    this.flickAt.forEach((at, i) => { if (t > at) { this.flick[i] = 1; this.flickAt[i] = t + 2.5 + Math.random() * 7; } this.flick[i] *= Math.exp(-dt * 7); });
    const shift = wave(t, .31, .47) * (1 - w), ph = this.phase * Math.PI * 2, bob = Math.cos(ph * 2) * .010 * w * this.size;
    // Trunk
    const pelvis = b.pelvis, base = this.heads[pelvis].clone().add(V(shift * .012, -S.crouch * .12 * this.size + bob - .004 * w, 0));
    this.set(pelvis, rot(.012 * Math.sin(ph * 2) * w, .045 * Math.sin(ph) * w, .03 * Math.sin(ph) * w + shift * .02), base);
    this.child('spine1', rot(0, -.03 * Math.sin(ph) * w, -.012 * shift)); this.child('spine2', rot(-.006 * breath, -.03 * Math.sin(ph) * w, -.01 * shift)); this.child('chest', rot(.008 * breath, -.02 * Math.sin(ph + .6) * w, 0));
    const nod = S.headLow * .55 + .05 * w + Math.cos(ph * 2 + .5) * .018 * w, idleYaw = wave(t, .23, .37) * .05 * (1 - w), idlePitch = wave(t, .19, .53) * .025;
    const yaw = L.x * .75 + idleYaw, pitch = -L.y * .35 + idlePitch;
    this.child('neck1', rot(nod * .7 + pitch * .25, yaw * .28, 0)); this.child('neck2', rot(nod * .4 + pitch * .25, yaw * .32, 0)); this.child('head', rot(-nod * .9 + pitch * .5, yaw * .4, yaw * -.10));
    [['.L', 1, 0], ['.R', -1, 1]].forEach(([s, side, i]) => { const f = this.flick[i]; this.child('ear' + s, rot(-.10 * f + .05 * wave(t + i * 3, .4, .9), side * (.10 * wave(t + i * 5, .27, .71) + .55 * f * Math.sin(t * 40) * .5 + .25 * f), side * -.12 * f)); });
    for (let i = 1; i <= 4; i++) this.child('tail' + i, rot((i === 1 ? .10 * w : .03 * w) + .02 * Math.sin(t * .9 - i * .7), .02 * wave(t - i * .25, .8, 1.3), (.035 * wave(t - i * .3, .7, 1.1) + .05 * Math.sin(ph - i * .6) * w)));
    // Legs: paws are planted in the world; joints solve towards them.
    for (const g of this.legs) {
      const off = (g.front ? .25 : 0) + (g.side > 0 ? 0 : .5), p = (this.phase + off) % 1, foot = g.foot.clone(); let roll = 0;
      if (w > .001) {
        const half = stride / 2; let z, y = 0;
        if (p < S.duty) { z = half - stride * (p / S.duty); roll = smooth((p / S.duty - .78) / .22) * .55; }
        else { const s = (p - S.duty) / (1 - S.duty); z = -half + stride * (s - Math.sin(s * 2 * Math.PI) / (2 * Math.PI)); y = Math.sin(Math.PI * Math.pow(s, .8)) * S.lift * this.size; roll = .55 * (1 - smooth(s * 1.5)) + Math.sin(s * Math.PI) * (g.front ? .9 : .5) - .12 * smooth((s - .7) / .3); }
        foot.z += (z + (g.front ? .02 : -.03) * this.size) * w; foot.y += (y + Math.max(0, roll) * .028 * this.size) * w; foot.x -= g.side * .018 * w * this.size; roll *= w;
      }
      const par = g.parent;
      if (g.front) { const sc = this.family.bones[par], reach = (foot.z - g.foot.z) * .55 / this.size; this.set(par, this.rot[sc.parent].clone().multiply(rot(-reach * .55 + S.crouch * .18, 0, 0))); }
      this.set(g.u, this.rot[par]);                                 // places the shoulder / hip
      const A = this.pos[g.u], mRest = this.heads[g.m].clone().sub(this.heads[g.p]), lean = rot((g.front ? 1 : .8) * roll + S.crouch * (g.front ? .1 : .35), 0, 0), target = foot.clone().add(mRest.applyQuaternion(lean));
      const uR = this.heads[g.l].clone().sub(this.heads[g.u]), lR = this.heads[g.m].clone().sub(this.heads[g.l]), a = uR.length(), c = lR.length(), d = target.clone().sub(A);
      const D = Math.min(Math.max(d.length(), Math.abs(a - c) * 1.05 + .001), (a + c) * .9985), dir = d.normalize();
      const restDir = this.heads[g.m].clone().sub(this.heads[g.u]).normalize(), pole = uR.clone().addScaledVector(restDir, -uR.dot(restDir)).applyQuaternion(Q().setFromUnitVectors(restDir, dir)); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
      const x = (D * D + a * a - c * c) / (2 * D), hh = Math.sqrt(Math.max(0, a * a - x * x)), knee = A.clone().addScaledVector(dir, x).addScaledVector(pole, hh), end = A.clone().addScaledVector(dir, D);
      this.set(g.u, Q().setFromUnitVectors(uR.clone().normalize(), knee.clone().sub(A).normalize())); this.set(g.l, Q().setFromUnitVectors(lR.clone().normalize(), end.clone().sub(knee).normalize()));
      this.set(g.m, Q().setFromUnitVectors(this.heads[g.p].clone().sub(this.heads[g.m]).normalize(), foot.clone().sub(end).normalize()));
      this.set(g.p, rot(Math.max(0, roll) * .75 + Math.min(0, roll), 0, 0));
    }
    for (let i = 0; i < this.matrices.length; i++) { const h = this.heads[i]; this.matrices[i].makeRotationFromQuaternion(this.rot[i]); const o = h.clone().applyQuaternion(this.rot[i]); this.matrices[i].setPosition(this.pos[i].x - o.x, this.pos[i].y - o.y, this.pos[i].z - o.z); }
    return this.matrices;
  }
}
