// An assembled body, in the form the renderer reads: skin, groom, coat regions, skeleton and any number of eyes.
import * as THREE from 'three';
export const REGIONS = ['ear_in', 'ear_out', 'nose', 'lid', 'lip', 'bridge', 'muzzle', 'chin', 'browspot', 'cheek', 'eyering', 'forehead', 'tail', 'tail_tip', 'pad', 'paw', 'leg_lower', 'leg_upper', 'throat', 'ruff', 'nape', 'belly', 'saddle', 'flank'];
export const MAX_EYES = 12;
const V = p => new THREE.Vector3(...p);
export class Body {
  constructor(a, key = '') {
    this.name = key; this.count = a.count; this.base = a.pos; this.normal0 = a.normal; this.index = a.tri; this.joints = a.joints; this.weights = a.weights; this.dir = a.dir; this.claw = a.claw; this.ao = a.ao; this.along = a.along; this.unit = a.unit; this.height = a.height;
    this.regions = [0, 1, 2, 3, 4, 5].map(k => { const r = new Float32Array(a.count * 4); for (let i = 0; i < a.count; i++) for (let c = 0; c < 4; c++) r[i * 4 + c] = a.regions[i * 24 + k * 4 + c]; return r; }); this.regionNames = REGIONS;
    this.bones = a.bones.map(b => ({ ...b, head: V(b.head), tail: V(b.tail) })); this.boneIndex = Object.fromEntries(this.bones.map((b, i) => [b.name, i]).reverse());
    this.kin = a.kin; this.upper = a.upper; this.scheme = a.scheme; this.legs = a.legs; this.arms = a.arms; this.chains = a.chains; this.heads = a.heads || [this.boneIndex.head].filter(i => i !== undefined); this.sockets = Object.fromEntries(Object.entries(a.sockets).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, V(v)]));
    this.eyes = a.eyes.slice(0, MAX_EYES).map(e => ({ ...e, at: V(e.at), dir: V(e.dir).normalize() })); this.squint = a.sockets.squint ?? .05; this.stance = a.stance || 'digitigrade'; this.buildLids(); this.measure();
    this.shape0 = { pos: this.base, normal: this.normal0, heads: this.bones.map(b => b.head), tails: this.bones.map(b => b.tail), eye: this.eyes[0]?.at.clone() || this.sockets.nose?.clone() || this.bones[0].head.clone(), eyeScale: 1 };
  }
  // Skin near each eye rotates over the globe when it blinks: (how much, which eye + 1).
  buildLids() {
    this.lid = new Float32Array(this.count * 2); const p = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    this.eyes.forEach((e, k) => { e.axis = Y.clone().cross(e.dir).normalize(); up.crossVectors(e.dir, e.axis).normalize(); const r = e.r; for (let i = 0; i < this.count; i++) { p.fromArray(this.base, i * 3).sub(e.at); const d = p.length(); if (d > r * 2.3) continue; const near = 1 - THREE.MathUtils.smoothstep(d, r * 1.12, r * 2.3), h = p.dot(up) / r, w = near * (h > 0 ? 1 : -.32) * THREE.MathUtils.smoothstep(Math.abs(h), .02, .30); if (Math.abs(w) > Math.abs(this.lid[i * 2])) { this.lid[i * 2] = w; this.lid[i * 2 + 1] = k + 1; } } });
  }
  measure() { const lo = V([9, 9, 9]), hi = V([-9, -9, -9]), p = new THREE.Vector3(); for (let i = 0; i < this.count; i += 5) { p.fromArray(this.base, i * 3); lo.min(p); hi.max(p); } this.box = new THREE.Box3(lo, hi); this.centre = lo.clone().add(hi).multiplyScalar(.5); this.reach = hi.distanceTo(lo) / 2; }
  shape() { return this.shape0; }
}
