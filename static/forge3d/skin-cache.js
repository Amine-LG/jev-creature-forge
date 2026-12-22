// Skins every vertex once per frame into float textures; all visible layers read from them.
import * as THREE from 'three';
import { MAX_EYES } from './body.js';
export const CW = 256;

function target(h, count, type) {
  const t = new THREE.WebGLRenderTarget(CW, h, { count, type, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
  return t;
}

export class SkinCache {
  constructor(renderer, family) {
    this.renderer = renderer; this.family = family; const n = family.count, h = this.h = Math.ceil(n / CW);
    this.out = target(h, 3, THREE.FloatType); this.coat = target(h, 3, THREE.HalfFloatType);
    const g = this.geometry = new THREE.BufferGeometry(), id = new Float32Array(n).map((_, i) => i);
    this.pos = new THREE.BufferAttribute(new Float32Array(family.base), 3).setUsage(THREE.DynamicDrawUsage);
    this.nor = new THREE.BufferAttribute(new Float32Array(family.normal0), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('id', new THREE.BufferAttribute(id, 1));
    g.setAttribute('hairDir', new THREE.BufferAttribute(family.dir, 3)); g.setAttribute('ji', new THREE.BufferAttribute(family.joints, 4)); g.setAttribute('jw', new THREE.BufferAttribute(family.weights, 4));
    g.setAttribute('ao', new THREE.BufferAttribute(family.ao, 1)); g.setAttribute('geo', new THREE.BufferAttribute(family.along, 1)); this.mark = new THREE.BufferAttribute(new Float32Array(n), 1); g.setAttribute('mark', this.mark); g.setAttribute('lid', new THREE.BufferAttribute(family.lid, 2));
    const bones = family.bones.length;
    this.skin = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
      uniforms: { bones: { value: Array.from({ length: bones }, () => new THREE.Matrix4()) }, eye: { value: Array.from({ length: MAX_EYES }, (_, i) => family.eyes[i]?.at.clone() || new THREE.Vector3()) }, blink: { value: 0 }, lidAxis: { value: Array.from({ length: MAX_EYES }, (_, i) => family.eyes[i]?.axis.clone() || new THREE.Vector3(1, 0, 0)) } },
      vertexShader: /* glsl */`precision highp float; precision highp int;
        in vec3 position, normal, hairDir; in vec4 ji, jw; in vec2 lid; in float id, ao, geo, mark; out float vO, vG, vK; uniform vec3 lidAxis[${MAX_EYES}];
        uniform mat4 bones[${bones}]; uniform vec3 eye[${MAX_EYES}]; uniform float blink; out vec3 vP, vN, vD;
        mat3 rot(vec3 a, float r) { float c = cos(r), s = sin(r), o = 1. - c; return mat3(a.x*a.x*o+c, a.x*a.y*o+a.z*s, a.x*a.z*o-a.y*s, a.x*a.y*o-a.z*s, a.y*a.y*o+c, a.y*a.z*o+a.x*s, a.x*a.z*o+a.y*s, a.y*a.z*o-a.x*s, a.z*a.z*o+c); }
        void main() {
          vec3 p = position, n = normal;
          if (lid.y != 0.) { int k = int(lid.y + .5) - 1; vec3 e = eye[k]; mat3 r = rot(lidAxis[k], blink * lid.x * 1.02); p = e + r * (p - e); n = r * n; }
          mat4 m = bones[int(ji.x)] * jw.x + bones[int(ji.y)] * jw.y + bones[int(ji.z)] * jw.z + bones[int(ji.w)] * jw.w;
          vP = (m * vec4(p, 1.)).xyz; vN = normalize(mat3(m) * n); vD = mat3(m) * hairDir; vD = normalize(vD - vN * dot(vD, vN) + 1e-6); vO = ao; vG = geo; vK = mark;
          int i = int(id + .5); gl_Position = vec4((vec2(float(i % ${CW}), float(i / ${CW})) + .5) / vec2(${CW}., ${h}.) * 2. - 1., 0., 1.); gl_PointSize = 1.;
        }`,
      fragmentShader: `precision highp float; in vec3 vP, vN, vD; in float vO, vG, vK; layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c; void main() { a = vec4(vP, vG); b = vec4(vN, vO); c = vec4(vD, vK); }`,
    });
    family.regions.forEach((r, k) => g.setAttribute(`r${k}`, new THREE.BufferAttribute(r, 4)));
    g.setAttribute('claw', new THREE.BufferAttribute(family.claw, 1));
    this.table = new Float32Array(24 * 3 * 4);
    this.paint = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { coat: { value: this.table }, clawColor: { value: new THREE.Color(.045, .036, .028) } },
      vertexShader: /* glsl */`precision highp float; precision highp int; in float id, claw; in vec4 r0, r1, r2, r3, r4, r5; uniform vec4 coat[72]; uniform vec3 clawColor; out vec4 vA, vB, vC;
        void add(vec4 r, int k) { for (int i = 0; i < 4; i++) { int q = (k * 4 + i) * 3; vA += coat[q] * r[i]; vB += coat[q + 1] * r[i]; vC += coat[q + 2] * r[i]; } }
        void main() { vA = vB = vC = vec4(0.); add(r0, 0); add(r1, 1); add(r2, 2); add(r3, 3); add(r4, 4); add(r5, 5);
          float s = dot(r0, vec4(1.)) + dot(r1, vec4(1.)) + dot(r2, vec4(1.)) + dot(r3, vec4(1.)) + dot(r4, vec4(1.)) + dot(r5, vec4(1.)); vA /= s; vB /= s; vC /= s;
          if (claw > .5) { vA = vB = vec4(clawColor, 0.); vC = vec4(clawColor, .30); }
          int i = int(id + .5); gl_Position = vec4((vec2(float(i % ${CW}), float(i / ${CW})) + .5) / vec2(${CW}., ${h}.) * 2. - 1., 0., 1.); gl_PointSize = 1.; }`,
      fragmentShader: `precision highp float; in vec4 vA, vB, vC; layout(location=0) out vec4 a; layout(location=1) out vec4 b; layout(location=2) out vec4 c; void main() { a = vA; b = vB; c = vC; }`,
    });
    this.points = new THREE.Points(g, this.skin); this.points.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.points); this.camera = new THREE.Camera();
    const t = this.out.textures, c = this.coat.textures;
    this.uniforms = { tPos: { value: t[0] }, tNor: { value: t[1] }, tDir: { value: t[2] }, tMain: { value: c[0] }, tTip: { value: c[1] }, tRoot: { value: c[2] } };
  }
  setShape(shape) { this.pos.array.set(shape.pos); this.nor.array.set(shape.normal); this.pos.needsUpdate = this.nor.needsUpdate = true; }
  setMarks(marks) { this.mark.array.set(marks); this.mark.needsUpdate = true; }
  draw(material, rt) { const r = this.renderer, old = r.getRenderTarget(); this.points.material = material; r.setRenderTarget(rt); r.render(this.scene, this.camera); r.setRenderTarget(old); }
  updateCoat(table) { this.table.set(table); this.paint.uniforms.coat.value = this.table; this.paint.uniformsNeedUpdate = true; this.draw(this.paint, this.coat); }
  update(matrices, blink) { const u = this.skin.uniforms; matrices.forEach((m, i) => u.bones.value[i].copy(m)); u.blink.value = blink; this.draw(this.skin, this.out); }
  dispose() { this.out.dispose(); this.coat.dispose(); this.geometry.dispose(); this.skin.dispose(); this.paint.dispose(); }
}
