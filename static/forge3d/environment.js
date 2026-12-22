// Natural light from a photographed sky: ambient as spherical harmonics, one sun, blurred reflections.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const kept = new Map();
export function loadEnvironment(name, options = {}) { const key = name + JSON.stringify(options); if (!kept.has(key)) { const job = read(name, options); kept.set(key, job); job.catch(() => kept.delete(key)); } return kept.get(key); }
async function read(name, options) {
  const tex = await new HDRLoader().loadAsync(`/static/assets3d/env/${name}.hdr`);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const { width: w, height: h, data } = tex.image, half = data instanceof Uint16Array, px = k => half ? THREE.DataUtils.fromHalfFloat(data[k]) : data[k];
  const step = Math.max(1, Math.round(w / 256)), samples = []; let mean = 0, area = 0, best = { l: 0 };
  // HDRLoader rows run top to bottom with flipY, so v = 0 is the zenith once uploaded flipped.
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    const k = (y * w + x) * 4, theta = (y + .5) / h * Math.PI, phi = ((x + .5) / w - .5) * 2 * Math.PI, st = Math.sin(theta), da = st * (Math.PI / h * step) * (2 * Math.PI / w * step);
    const c = [px(k), px(k + 1), px(k + 2)], l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2], d = [st * Math.cos(phi), Math.cos(theta), st * Math.sin(phi)];
    samples.push([d, c, l, da]); mean += l * da; area += da; if (l > best.l && d[1] > .02) best = { l, d };
  }
  mean /= area; const gain = (options.exposure ?? 1) * .55 / mean, cut = Math.max(mean * 9, 1e-6), hasSun = best.l > mean * 25;
  const sun = [0, 0, 0], sh = Array.from({ length: 9 }, () => [0, 0, 0]), dom = [0, 0, 0];
  for (const [d, c, l, da] of samples) {
    let e = c;
    if (hasSun && l > cut) { const near = d[0] * best.d[0] + d[1] * best.d[1] + d[2] * best.d[2]; if (near > .9) { for (let i = 0; i < 3; i++) sun[i] += c[i] * (1 - cut / l) * da; e = c.map(v => v * cut / l); } }
    for (let i = 0; i < 3; i++) dom[i] += d[i] * l * da * (d[1] > 0 ? 1 : .2);
    // Irradiance-convolved SH divided by pi, written as the polynomial used in the shader.
    const b = [.282095, .488603 * d[1], .488603 * d[2], .488603 * d[0], 1.092548 * d[0] * d[1], 1.092548 * d[1] * d[2], .315392 * (3 * d[2] * d[2] - 1), 1.092548 * d[0] * d[2], .546274 * (d[0] * d[0] - d[1] * d[1])];
    const k = [1, 2 / 3, 2 / 3, 2 / 3, .25, .25, .25, .25, .25], q = [.282095, .488603, .488603, .488603, 1.092548, 1.092548, .315392, 1.092548, .546274];
    for (let j = 0; j < 9; j++) for (let i = 0; i < 3; i++) sh[j][i] += e[i] * b[j] * da * k[j] * q[j];
  }
  let dir, color;
  if (hasSun) { dir = new THREE.Vector3(...best.d); color = new THREE.Color(...sun.map(v => v * gain / Math.PI)); }
  else { dir = new THREE.Vector3(...dom).normalize(); dir.y = Math.max(dir.y, .45); dir.normalize(); const a = sh[0]; color = new THREE.Color(a[0] * gain * 1.5, a[1] * gain * 1.5, a[2] * gain * 1.5); sh.forEach(c => c.forEach((v, i) => { c[i] = v * .72; })); }
  // A camera's white balance removes most, not all, of the sky's colour cast.
  const cast = sh[0].map((v, i, a) => (v / (.2126 * a[0] + .7152 * a[1] + .0722 * a[2])) ** -(options.balance ?? .88)); sh.forEach(c => c.forEach((v, i) => { c[i] = v * cast[i]; })); color.setRGB(color.r * cast[0], color.g * cast[1], color.b * cast[2]);
  if (options.sunGain) color.multiplyScalar(options.sunGain);
  const lum = color.r * .2126 + color.g * .7152 + color.b * .0722, cap = options.sunMax ?? 2.6; if (lum > cap) color.multiplyScalar(cap / lum);
  return { name, texture: tex, gain, sh: sh.map(c => new THREE.Vector3(...c.map(v => v * gain))), sunDir: dir, sunColor: color, hasSun, cast: new THREE.Vector3(...cast), soft: hasSun ? .0035 : .03 };
}

// Turn the sky so its sun comes from a flattering azimuth relative to the animal.
export function rotateEnvironment(env, azimuth) {
  const now = Math.atan2(env.sunDir.z, env.sunDir.x), turn = azimuth - now, m = new THREE.Matrix4().makeRotationY(-turn);
  const sunDir = env.sunDir.clone().applyMatrix4(m);
  // Rotate SH by re-projection on a small direction set.
  const old = env.sh, inv = new THREE.Matrix4().makeRotationY(turn), v = new THREE.Vector3(), N = 600, out = Array.from({ length: 9 }, () => new THREE.Vector3());
  const evalSH = d => { const c = old[0].clone(), b = [1, d.y, d.z, d.x, d.x * d.y, d.y * d.z, 3 * d.z * d.z - 1, d.x * d.z, d.x * d.x - d.y * d.y]; for (let j = 1; j < 9; j++) c.addScaledVector(old[j], b[j]); return c; };
  const norm = [1, 3, 3, 3, 15, 15, 5 / 4, 15, 15 / 4];
  for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; v.set(Math.cos(a) * r, y, Math.sin(a) * r); const c = evalSH(v.clone().applyMatrix4(inv)), b = [1, v.y, v.z, v.x, v.x * v.y, v.y * v.z, 3 * v.z * v.z - 1, v.x * v.z, v.x * v.x - v.y * v.y]; for (let j = 0; j < 9; j++) out[j].addScaledVector(c, b[j] * norm[j] / N); }
  return { ...env, sunDir, sh: out, rotation: -turn / (2 * Math.PI) };
}
