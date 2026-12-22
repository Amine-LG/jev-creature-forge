// One body family: a compressed mesh, its skeleton, coat regions and proportion axes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

export function loadFamily(name) {
  if (!cache.has(name)) {
    const job = loader.loadAsync(`/static/assets3d/families/${name}.glb`).then(gltf => new Family(name, gltf));
    job.catch(() => cache.delete(name));
    cache.set(name, job);
  }
  return cache.get(name);
}

function floats(attribute, size, matrix = null, direction = false) {
  const out = new Float32Array(attribute.count * size), v = new THREE.Vector3();
  for (let i = 0; i < attribute.count; i++) {
    if (matrix) {
      v.fromBufferAttribute(attribute, i);
      if (direction) v.applyMatrix3(matrix); else v.applyMatrix4(matrix);
      out.set([v.x, v.y, v.z], i * size);
    } else for (let k = 0; k < size; k++) out[i * size + k] = attribute.getComponent(i, k);
  }
  return out;
}

// Asset space is Z-up, facing -Y. The scene is Y-up, facing +Z: (x, y, z) -> (x, z, -y).
const swap = a => { for (let i = 0; i < a.length; i += 3) { const y = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = -y; } return a; };
const swapPoint = p => new THREE.Vector3(p[0], p[2], -p[1]);

export class Family {
  constructor(name, gltf) {
    let mesh; gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse(o => { if (o.isMesh) mesh ??= o; });
    const g = mesh.geometry, a = g.attributes, meta = mesh.userData.regions ? mesh.userData : g.userData;
    this.name = name; this.meta = meta; this.count = a.position.count;
    this.base = swap(floats(a.position, 3, mesh.matrixWorld));
    const linear = new THREE.Matrix3().setFromMatrix4(mesh.matrixWorld);
    this.deltas = (g.morphAttributes.position || []).map(m => swap(floats(m, 3, linear, true)));
    this.index = g.index.array instanceof Uint16Array ? new Uint32Array(g.index.array) : g.index.array;
    this.joints = floats(a.skinindex ?? a.skinIndex ?? a.joints_0, 4); this.weights = floats(a.skinWeight, 4);
    const d = floats(a._dir, 4); this.dir = new Float32Array(this.count * 3); this.claw = new Float32Array(this.count);
    for (let i = 0; i < this.count; i++) { this.dir.set([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], i * 3); this.claw[i] = d[i * 4 + 3]; }
    swap(this.dir);
    this.geo = floats(a._geo, 3); this.ao = new Float32Array(this.count).map((_, i) => this.geo[i * 3 + 2]); this.along = new Float32Array(this.count).map((_, i) => this.geo[i * 3]);
    this.regions = [0, 1, 2, 3, 4, 5].map(k => floats(a[`_r${k}`], 4));
    this.regionNames = meta.regions; this.axes = meta.axes;
    this.bones = meta.bones.map(b => ({ name: b.name, parent: b.parent, head: swapPoint(b.head), tail: swapPoint(b.tail) }));
    this.boneIndex = Object.fromEntries(this.bones.map((b, i) => [b.name, i]));
    this.jointDeltas = this.axes.map(k => meta.jointDeltas[k].map(swapPoint));
    this.tailDeltas = this.axes.map(k => meta.tailDeltas[k].map(swapPoint));
    this.eye = swapPoint(meta.eye); this.eyeRim = meta.eyeRim.map(swapPoint); this.eyeRadius = meta.eyeRadius; this.height = meta.height;
    this.unit = this.height / .75;                               // everything tuned on the wolf scales by this
    this.gaze = meta.gaze ? swapPoint(meta.gaze).normalize() : new THREE.Vector3(.64, .1, .77).normalize();
    this.lidAxis = meta.gaze ? new THREE.Vector3(this.gaze.z, meta.stance === 'unguligrade' ? .05 : .30, -this.gaze.x).normalize() : new THREE.Vector3(.0150, .0062, -.0125).normalize();
    this.buildTopology(); this.buildEye(); g.dispose();
  }

  buildTopology() {
    // Boundaries in the index buffer never change, so normals can be recomputed cheaply after a morph.
    this.normal0 = this.normals(this.base);
  }

  normals(pos, out = new Float32Array(this.count * 3)) {
    out.fill(0); const ix = this.index;
    for (let t = 0; t < ix.length; t += 3) {
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      out[a] += x; out[a + 1] += y; out[a + 2] += z; out[b] += x; out[b + 1] += y; out[b + 2] += z; out[c] += x; out[c + 1] += y; out[c + 2] += z;
    }
    for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; }
    return out;
  }

  // Lid motion: skin near the eye rotates over the eyeball. Stored once as (angle weight, side).
  buildEye() {
    this.lid = new Float32Array(this.count * 2);
    const c = this.eye, r = this.eyeRadius, p = new THREE.Vector3();
    for (let i = 0; i < this.count; i++) {
      p.fromArray(this.base, i * 3); const side = Math.sign(p.x) || 1; p.x = Math.abs(p.x);
      const d = p.distanceTo(c); if (d > r * 3.2) continue;
      const near = 1 - THREE.MathUtils.smoothstep(d, r * 1.12, r * 2.3), h = (p.y - c.y) / r;
      this.lid[i * 2] = near * (h > 0 ? 1 : -.32) * THREE.MathUtils.smoothstep(Math.abs(h), .02, .30); this.lid[i * 2 + 1] = side;
    }
  }

  // Shape = base + sum(axis weight * delta). Returns positions plus moved joints.
  shape(weights, out) {
    const pos = out?.pos ?? new Float32Array(this.base.length); pos.set(this.base);
    const heads = this.bones.map(b => b.head.clone()), tails = this.bones.map(b => b.tail.clone()), eye = this.eye.clone();
    let eyeScale = 1;
    this.axes.forEach((name, k) => {
      const w = weights[name] || 0; if (!w) return;
      const d = this.deltas[k]; for (let i = 0; i < pos.length; i++) pos[i] += w * d[i];
      heads.forEach((h, b) => h.addScaledVector(this.jointDeltas[k][b], w)); tails.forEach((h, b) => h.addScaledVector(this.tailDeltas[k][b], w));
    });
    // The eye rides on the skin around it, so it stays seated for every face shape.
    if (!this.eyeRing) {
      this.eyeRing = []; const p = new THREE.Vector3();
      for (let i = 0; i < this.count; i++) { p.fromArray(this.base, i * 3); if (p.x > 0 && p.distanceTo(this.eye) < this.eyeRadius * 1.6) this.eyeRing.push(i); }
    }
    const m0 = new THREE.Vector3(), m1 = new THREE.Vector3(), p = new THREE.Vector3(); let s0 = 0, s1 = 0; const n = this.eyeRing.length || 1;
    for (const i of this.eyeRing) { m0.add(p.fromArray(this.base, i * 3)); m1.add(p.fromArray(pos, i * 3)); }
    m0.divideScalar(n); m1.divideScalar(n);
    for (const i of this.eyeRing) { s0 += p.fromArray(this.base, i * 3).distanceTo(m0); s1 += p.fromArray(pos, i * 3).distanceTo(m1); }
    eyeScale = s0 ? s1 / s0 : 1; eye.sub(m0).multiplyScalar(eyeScale).add(m1);
    return { pos, normal: this.normals(pos, out?.normal), heads, tails, eye, eyeScale };
  }
}
