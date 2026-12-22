// Pose solver: idle life, planted feet and walking, for any number of legs, arms, heads and tails.
// World axes: +Y up, +Z forward, +X the animal's left.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const rot = (x = 0, y = 0, z = 0) => Q().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const wave = (t, a, b) => Math.sin(t * a) * .6 + Math.sin(t * b + 1.7) * .4;      // never repeats visibly

export class Rig {
  constructor(body) {
    this.family = body; const n = body.bones.length;
    this.rot = Array.from({ length: n }, Q); this.pos = Array.from({ length: n }, () => V()); this.placed = Array.from({ length: n }, () => V()); this.matrices = Array.from({ length: n }, () => new THREE.Matrix4()); this.growth = 1; this.order = body.bones.map((b, i) => this.birth(i));
    this.look = { x: 0, y: 0, tx: 0, ty: 0 }; this.walk = 0; this.walkTarget = 0; this.phase = 0; this.travel = 0; this.blinkAt = 1.5; this.blink = 0; this.flick = [0, 0]; this.flickAt = [2, 3.4];
    this.style = { cycle: 1.05, stride: .62, duty: .64, lift: .07, crouch: 0, headLow: 0, energy: 1 }; this.heads = body.bones.map(b => b.head); this.setShape();
  }
  setShape() {
    const pairs = new Set(this.family.legs.filter(l => !l.soft).map(l => l.pair)), order = [...pairs].sort((a, b) => this.family.legs.find(l => l.pair === b).at - this.family.legs.find(l => l.pair === a).at), N = order.length || 1;
    // Footfalls run from back to front, as they do in every walking animal from cats to beetles.
    this.legs = this.family.legs.filter(l => !l.soft).map(l => { const [u, k, m, p] = l.bones; return { ...l, u, l: k, m, p, foot: this.heads[p].clone(), wait: (N - 1 - order.indexOf(l.pair)) * .5 / N + (l.side > 0 ? 0 : .5) }; });
    this.size = this.family.unit; this.stand = this.legs.length ? this.heads[this.legs[0].u].y / (.56 * this.family.unit) : 1;
  }
  // When in the growth sequence this bone sprouts: trunk first, then neck, limbs, tail, and feet last.
  birth(i) { const B = this.family.bones, limb = [...this.family.legs, ...this.family.arms].find(l => l.bones.includes(i)); if (limb) return .22 + .07 * limb.bones.indexOf(i) + .03 * limb.pair; if (/^head/.test(B[i].name)) return .25; if (/^ear/.test(B[i].name)) return .55; const c = this.family.chains.find(c => c.bones.includes(i)); if (c) return .3 + .04 * c.bones.indexOf(i); return 0; }
  grown(i) { return this.growth >= 1 ? 1 : .02 + .98 * smooth((this.growth - this.order[i]) / .45); }
  set(i, q, head = null) {                                         // global rotation q, joint placed by its parent
    const parent = this.family.bones[i].parent; this.rot[i].copy(q);
    if (head) this.pos[i].copy(head); else if (parent >= 0) this.pos[i].copy(this.heads[i]).sub(this.heads[parent]).applyQuaternion(this.rot[parent]).add(this.pos[parent]);
  }
  turn(i, local) { const p = this.family.bones[i].parent; this.set(i, p < 0 ? local : this.rot[p].clone().multiply(local)); }
  child(name, local) { const i = this.family.boneIndex[name]; if (i !== undefined) this.turn(i, local); }
  update(dt, t) {
    const S = this.style, F = this.family, L = this.look, k = 1 - Math.exp(-dt * 3.2);
    L.x += (L.tx - L.x) * k; L.y += (L.ty - L.y) * k; this.walk += (this.walkTarget - this.walk) * (1 - Math.exp(-dt * 2.4));
    const w = this.legs.length ? smooth(this.walk) : 0, stride = S.stride * this.size * Math.min(1.2, this.stand), speed = stride / (S.cycle * S.duty) * w;
    this.phase = (this.phase + dt / S.cycle * (this.walk > .02 ? Math.max(w, .25) : 0)) % 1; this.travel += dt * speed;
    const breath = this.breath = Math.sin(t * (1.5 + w * 1.6)) * .5 + .5;
    if (t > this.blinkAt) { this.blinkStart = t; this.blinkAt = t + 2.2 + Math.random() * 5; }
    const q = (t - (this.blinkStart ?? -9)) / .21; this.blink = q < 1 ? Math.sin(Math.min(q, 1) * Math.PI) ** .7 : 0;
    this.flickAt.forEach((at, i) => { if (t > at) { this.flick[i] = 1; this.flickAt[i] = t + 2.5 + Math.random() * 7; } this.flick[i] *= Math.exp(-dt * 7); });
    const shift = wave(t, .31, .47) * (1 - w), ph = this.phase * Math.PI * 2, bob = Math.cos(ph * 2) * .010 * w * this.size, float = F.legs.length ? 0 : (wave(t, .8, 1.1) * .035 + .02) * this.size;
    this.set(0, rot(.012 * Math.sin(ph * 2) * w, .045 * Math.sin(ph) * w, .03 * Math.sin(ph) * w + shift * .02), this.heads[0].clone().add(V(shift * .012, -S.crouch * .12 * this.size * Math.min(1, this.stand) + bob - .004 * w + float, 0)));
    this.child('spine1', rot(0, -.03 * Math.sin(ph) * w, -.012 * shift)); this.child('spine2', rot(-.006 * breath, -.03 * Math.sin(ph) * w, -.01 * shift)); this.child('chest', rot(.008 * breath, -.02 * Math.sin(ph + .6) * w, 0));
    this.child('scapula.L', Q()); this.child('scapula.R', Q());
    const up = F.upper; // a second torso rides on the first: it stays level while the body below it moves, and breathes on its own
    if (up) { up.ids.forEach((b, i) => { if (i < 4) this.turn(b, rot((i ? .010 : 0) * breath - .012 * Math.cos(ph * 2) * w, L.x * .10 + .03 * Math.sin(ph) * w, -.012 * shift - .03 / 4 * Math.sin(ph) * w)); }); up.scapulae.forEach(b => this.turn(b, Q())); }
    const nod = S.headLow * .55 + .05 * w + Math.cos(ph * 2 + .5) * .018 * w, yaw = L.x * .75 + wave(t, .23, .37) * .05 * (1 - w), pitch = -L.y * .35 + wave(t, .19, .53) * .025;
    this.child('neck1', up ? Q() : rot(nod * .7 + pitch * .25, yaw * .28, 0)); this.child('neck2', up ? Q() : rot(nod * .4 + pitch * .25, yaw * .32, 0)); if (up) { this.turn(up.ids[4], rot(pitch * .25, yaw * .28, 0)); this.turn(up.ids[5], rot(pitch * .25, yaw * .32, 0)); } F.heads.forEach((h, i) => this.turn(h, rot(-nod * .9 + pitch * .5 + (i ? .06 * wave(t + i * 4, .41, .63) : 0), yaw * .4 + (i ? .10 * wave(t + i * 7, .29, .51) : 0), yaw * -.10)));
    F.bones.forEach((b, i) => { if (!/^ear/.test(b.name)) return; const side = b.name.includes('.L') ? 1 : -1, e = side > 0 ? 0 : 1, f = this.flick[e]; this.turn(i, rot(-.10 * f + .05 * wave(t + e * 3, .4, .9), side * (.10 * wave(t + e * 5, .27, .71) + .55 * f * Math.sin(t * 40) * .5 + .25 * f), side * -.12 * f)); });
    for (const c of F.chains) c.bones.forEach((b, j) => { const n = c.bones.length, s = j / n; if (c.kind === 'tail') this.turn(b, rot((j ? .03 : .10) * w + .02 * Math.sin(t * .9 - j * .7), .02 * wave(t - j * .25, .8, 1.3), (.035 * wave(t - j * .3, .7, 1.1) + .05 * Math.sin(ph - j * .6) * w) * 4 / n)); else { const free = smooth((s - .15) / .5), a = c.phase || 0; this.turn(b, rot(.10 * free * wave(t - j * .28 + a, .62, .97), .16 * free * wave(t * 1.0 - j * .34 + a * 2, .5, .83) + .10 * Math.sin(ph * 2 - j * .5 + a) * w, .06 * free * wave(t - j * .3 + a * 3, .44, .7))); } });
    // Free arms hang and drift with the breath.
    for (const g of F.arms) if (!g.soft) g.bones.forEach((b, j) => this.turn(b, rot((j ? .05 : .03) * wave(t - j * .4 + g.side, .5, .8) + .10 * Math.sin(ph + (g.side > 0 ? 0 : Math.PI)) * w, .03 * wave(t + j, .37, .6), g.side * .02 * breath)));
    // Legs: feet are planted in the world; joints solve towards them.
    for (const g of this.legs) {
      const p = (this.phase + g.wait) % 1, foot = g.foot.clone(); let roll = 0;
      if (w > .001) {
        const half = stride / 2; let z, y = 0;
        if (p < S.duty) { z = half - stride * (p / S.duty); roll = smooth((p / S.duty - .78) / .22) * .55; }
        else { const s = (p - S.duty) / (1 - S.duty); z = -half + stride * (s - Math.sin(s * 2 * Math.PI) / (2 * Math.PI)); y = Math.sin(Math.PI * Math.pow(s, .8)) * S.lift * this.size; roll = .55 * (1 - smooth(s * 1.5)) + Math.sin(s * Math.PI) * (g.front ? .9 : .5) - .12 * smooth((s - .7) / .3); }
        foot.z += (z + (g.front ? .02 : -.03) * this.size) * w; foot.y += (y + Math.max(0, roll) * .028 * this.size) * w; foot.x -= g.side * .018 * w * this.size; roll *= w;
      }
      const par = g.parent; if (/^scapula/.test(F.bones[par].name)) { const reach = (foot.z - g.foot.z) * .55 / this.size; this.set(par, this.rot[F.bones[par].parent].clone().multiply(rot(-reach * .55 + S.crouch * .18, 0, 0))); }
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
    // Growth shrinks each bone towards its own root, so limbs sprout from the trunk instead of fading in.
    for (let i = 0; i < this.matrices.length; i++) { const p = F.bones[i].parent, s = this.grown(i); if (this.growth >= 1 || p < 0) this.placed[i].copy(this.pos[i]); else this.placed[i].copy(this.pos[i]).sub(this.pos[p]).multiplyScalar(this.grown(p)).add(this.placed[p]); const o = this.heads[i].clone().multiplyScalar(s).applyQuaternion(this.rot[i]); this.matrices[i].makeRotationFromQuaternion(this.rot[i]).scale(V(s, s, s)).setPosition(this.placed[i].x - o.x, this.placed[i].y - o.y, this.placed[i].z - o.z); }
    return this.matrices;
  }
}
