// Scene, long lens, ground contact, filmic output and automatic quality.
import * as THREE from 'three';
import { Creature, TIERS } from './creature.js';
import { loadEnvironment, rotateEnvironment } from './environment.js';
import { LIGHT } from './glsl.js';
import { PART_SHADOW } from './parts.js';
const HEAD = 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;\n';

export class Studio {
  constructor(canvas, { tier = 'high', dpr } = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); const r = this.renderer; r.autoClear = true; r.info.autoReset = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
    this.tierName = tier; this.dpr = dpr; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(13, 1, .3, 60); this.view = { yaw: 1.2, pitch: .05, dist: 6.4, at: new THREE.Vector3(0, .46, 0), fov: 13 };
    this.shadow = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.shadow.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType); this.shadow.depthTexture.compareFunction = THREE.LessEqualCompare; this.shadow.depthTexture.minFilter = this.shadow.depthTexture.magFilter = THREE.LinearFilter;
    this.shared = { sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunColor: { value: new THREE.Color(1, 1, 1) }, sh: { value: Array.from({ length: 9 }, () => new THREE.Vector3()) }, tShadow: { value: this.shadow.depthTexture }, shadowMatrix: { value: new THREE.Matrix4() }, shadowView: { value: new THREE.Matrix4() }, shadowSoft: { value: .004 }, tEnv: { value: null }, envRotation: { value: 0 }, envGain: { value: new THREE.Vector3(1, 1, 1) }, pixel: { value: new THREE.Vector2() } };
    this.buildSet(); this.buildOutput(); this.time = 0;
  }
  buildSet() {
    const full = new THREE.BufferGeometry(); full.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.full = full; const d = { SHADOW_TAPS: 16 };
    this.sky = new THREE.Mesh(full, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, defines: d, uniforms: { ...this.shared, inv: { value: new THREE.Matrix4() } }, vertexShader: HEAD + `in vec3 position; uniform mat4 inv; out vec3 vD; void main() { vec4 a = inv * vec4(position.xy, 1., 1.), b = inv * vec4(position.xy, -1., 1.); vD = a.xyz / a.w - b.xyz / b.w; gl_Position = vec4(position.xy, 1., 1.); }`,
      fragmentShader: HEAD + `in vec3 vD; ${LIGHT} layout(location=0) out vec4 o; void main() { vec3 d = normalize(vD); d.y = max(d.y + .03, .004); vec3 c = vec3(0.); for (int i = 0; i < 12; i++) { float a = float(i) * 2.39996, r = sqrt(float(i) + .5) * .0042; c += env(normalize(d + vec3(cos(a) * r, sin(a) * r, cos(a) * r)), 1.4); } o = vec4(min(c / 12., vec3(3.)), 1.); }` })); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    const g = new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2); this.groundStyle = { groundMap: { value: null }, groundTint: { value: new THREE.Color(1, 1, 1) }, scroll: { value: 0 }, creatureAt: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, hasMap: { value: 0 }, groundDetail: { value: 1 }, unit: { value: 1 }, groundScale: { value: 1 } };
    this.ground = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, defines: d, uniforms: { ...this.shared, ...this.groundStyle }, transparent: true, vertexShader: HEAD + `in vec3 position; uniform mat4 viewMatrix, projectionMatrix; out vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: HEAD + `in vec3 vP; uniform sampler2D groundMap; uniform vec3 groundTint, cameraPosition; uniform float scroll, hasMap, groundDetail, unit, groundScale; uniform vec4 creatureAt[4]; ${LIGHT} layout(location=0) out vec4 o; void main() { vec2 uv = (vP.xz + vec2(0., scroll)) * .55 * groundScale; vec3 g0 = textureLod(groundMap, uv, 9.).rgb, c = mix(vec3(.5), mix(g0, texture(groundMap, uv).rgb, groundDetail), hasMap); c = c * c * groundTint; float vis = sunVisible(vP + vec3(0., .002, 0.), .001);
        float occ = 1.; for (int i = 0; i < 4; i++) { vec2 q = (vP.xz - creatureAt[i].xy) / (vec2(.055, .075) * unit); occ *= 1. - creatureAt[i].z * .85 * exp(-dot(q, q) * .9); } vec2 b = vP.xz / (vec2(.30, .72) * unit); occ *= 1. - .42 * exp(-dot(b, b) * 1.1);
        vec3 col = c * (sunColor * vis * max(sunDir.y, 0.) + ambient(vec3(0., 1., 0.)) * occ); float far = length(vP.xz) / unit, fade = 1. - smoothstep(1.6, 7.5, far); o = vec4(col, fade); }` })); this.ground.renderOrder = -5; this.scene.add(this.ground);
  }
  buildOutput() {
    this.post = new THREE.Mesh(this.full, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, exposure: { value: 1 }, time: { value: 0 }, size: { value: new THREE.Vector2() } }, vertexShader: HEAD + `in vec3 position; out vec2 v; void main() { v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: HEAD + `in vec2 v; uniform sampler2D t; uniform float exposure, time; uniform vec2 size; layout(location=0) out vec4 o;
      vec3 agx(vec3 c) { const mat3 A = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104), B = mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116);
        c = A * c; c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 x = c, x2 = x * x, x4 = x2 * x2; c = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232; float l = dot(c, vec3(.2126, .7152, .0722)); c = pow(c, vec3(1.18)); c = l + 1.22 * (c - pow(l, 1.18)) - l + pow(l, 1.18); return B * c; }
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() { vec3 c = texture(t, v).rgb; vec2 px = 1. / size; vec3 s = (texture(t, v + vec2(px.x, 0.)).rgb + texture(t, v - vec2(px.x, 0.)).rgb + texture(t, v + vec2(0., px.y)).rgb + texture(t, v - vec2(0., px.y)).rgb) * .25; c = max(c + (c - s) * .18, 0.); vec2 q = v - .5; c *= 1. - .55 * dot(q, q); c = agx(c * exposure); c += (h(v * size + fract(time) * 71.) - .5) * .014; o = vec4(clamp(c, 0., 1.), 1.); }` })); this.post.frustumCulled = false; this.postScene = new THREE.Scene(); this.postScene.add(this.post); this.dummy = new THREE.Camera();
  }
  async setEnvironment(name, { azimuth = 2.3, ground, tint = [1, 1, 1], detail = 1, ...o } = {}) {
    const e = this.env = rotateEnvironment(await loadEnvironment(name, o), azimuth), u = this.shared; u.sunDir.value.copy(e.sunDir); u.sunColor.value.copy(e.sunColor); u.sh.value = e.sh; u.tEnv.value = e.texture; u.envRotation.value = e.rotation; u.envGain.value.copy(e.cast).multiplyScalar(e.gain); u.shadowSoft.value = e.soft;
    if (ground) { const t = await new THREE.TextureLoader().loadAsync(ground); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; this.groundStyle.groundMap.value = t; this.groundStyle.hasMap.value = 1; } this.groundStyle.groundTint.value.setRGB(...tint); this.groundStyle.groundDetail.value = detail;
  }
  setCreature(family) { if (this.creature) this.scene.remove(this.creature.group); this.creature = new Creature(this.renderer, family, this.shared, this.tierName); this.scene.add(this.creature.group); return this.creature; }
  resize(w, h) {
    const T = TIERS[this.tierName], d = (this.dpr ?? Math.min(devicePixelRatio, 1.5)) * T.scale; this.renderer.setPixelRatio(1); this.renderer.setSize(Math.round(w * d), Math.round(h * d), false); this.target?.dispose();
    this.target = new THREE.WebGLRenderTarget(Math.round(w * d), Math.round(h * d), { type: THREE.HalfFloatType, samples: T.samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.camera.aspect = w / h; this.H = Math.round(h * d); this.post.material.uniforms.size.value.set(w * d, h * d);
  }
  frame(dt) {
    this.time += dt; const c = this.creature, r = this.renderer, v = this.view, cam = this.camera, S = this.shared; r.info.reset();
    cam.fov = v.fov; cam.position.set(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch)).multiplyScalar(v.dist).add(v.at); cam.position.y = Math.max(cam.position.y, .06); cam.lookAt(v.at); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); S.pixel.value.set(0, 2 * Math.tan(cam.fov * Math.PI / 360) / this.H);
    this.sky.material.uniforms.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); this.groundStyle.scroll.value = c?.rig.travel || 0;
    if (c) {
      c.update(dt, this.time); const L = this.lightCam ??= new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 8), K = c.family.unit, s = 1.05 * K; L.far = 8 * K; L.left = L.bottom = -s; L.right = L.top = s; L.position.copy(S.sunDir.value).multiplyScalar(4 * K).add(new THREE.Vector3(0, .45 * K, 0)); L.lookAt(0, .45 * K, 0); this.groundStyle.unit.value = K; L.updateProjectionMatrix(); L.updateMatrixWorld();
      S.shadowView.value.multiplyMatrices(L.projectionMatrix, L.matrixWorldInverse.copy(L.matrixWorld).invert()); S.shadowMatrix.value.makeTranslation(.5, .5, .5).multiply(new THREE.Matrix4().makeScale(.5, .5, .5)).multiply(S.shadowView.value);
      this.shadowScene ??= new THREE.Scene(); if (!this.caster || this.caster.geometry !== c.skin.geometry) { this.caster && this.shadowScene.remove(this.caster); this.caster = new THREE.Mesh(c.skin.geometry, c.depth); this.caster.frustumCulled = false; this.shadowScene.add(this.caster); }
      if (c.parts.casters !== c.parts.items) { c.parts.casters = c.parts.items; this.partCasters?.forEach(m => this.shadowScene.remove(m)); const mat = this.partDepth ??= new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: HEAD + PART_SHADOW[0], fragmentShader: HEAD + PART_SHADOW[1], uniforms: this.shared, side: THREE.DoubleSide, colorWrite: false }); this.partCasters = c.parts.items.filter(i => !i.mesh.geometry.userData.thin).map(i => { const m = new THREE.Mesh(i.mesh.geometry, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.matrix = i.mesh.matrix; this.shadowScene.add(m); return m; }); } this.partCasters?.forEach(m => { m.matrixWorldNeedsUpdate = true; });
      r.setRenderTarget(this.shadow); r.clear(); r.render(this.shadowScene, this.dummy);
      c.rig.legs.forEach((g, i) => { const p = c.rig.pos[g.p]; if (i < 4) this.groundStyle.creatureAt.value[i].set(p.x, p.z + .03 * c.family.unit, Math.max(0, 1 - Math.max(0, p.y - g.foot.y) * 14 / c.family.unit), 0); });
    }
    r.setRenderTarget(this.target); r.render(this.scene, cam); r.setRenderTarget(null); const u = this.post.material.uniforms; u.t.value = this.target.texture; u.time.value = this.time; r.render(this.postScene, this.dummy);
  }
}
