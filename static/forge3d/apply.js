// Applies the server's phenotype to the scene. Everything here is presentation; every decision was made on the server.
import * as THREE from 'three';
import { loadBody } from './bodies.js';
export const ALIAS = { saddle_black: 'none', mane: 'none', raptor: 'none', mane_horse: 'none' };
export function table(names, coat) { const out = new Float32Array(24 * 12); names.forEach((n, i) => out.set(coat[n] || coat.flank, i * 12)); return out; }
export async function dress(creature, ph, coat = ph.coat && table(creature.family.regionNames, ph.coat)) {
  const S = ph.state || {}, u = creature.uniforms; u.wet.value = S.wet || 0; creature.setPattern(ALIAS[ph.pattern] || ph.pattern || 'none', ph.ink);
  creature.setCover(ph.cover || 'fur', { moss: S.moss || 0, scale: S.scale || 110 }); if (coat) creature.setCoat(coat); creature.setScars(S.scars || 0); creature.setMaterial(ph.material, ph.glass);
  creature.eyeStyle.iris.value.setRGB(...ph.eye.iris.map(v => v * 1.25)); creature.eyeStyle.irisEdge.value.setRGB(...ph.eye.iris.map(v => v * .16)); creature.eyeStyle.pupil.value.set(...ph.eye.pupil);
  await creature.parts.set(ph.parts);
  creature.rig.style.crouch = S.crouch || 0; creature.rig.style.headLow = (S.crouch || 0) * .9;
}
// Camera presets that fit this body whatever its size.
export function framing(creature, name = 'three') {
  const p = creature.shape.pos, lo = new THREE.Vector3(9, 9, 9), hi = lo.clone().negate(), v = new THREE.Vector3(); for (let i = 0; i < p.length; i += 9) { v.fromArray(p, i); lo.min(v); hi.max(v); }
  if (creature.parts.items.length) { creature.update(0, 0); const b = new THREE.Box3(); for (const i of creature.parts.items) { i.mesh.geometry.computeBoundingBox(); b.copy(i.mesh.geometry.boundingBox).applyMatrix4(i.mesh.matrix); lo.min(b.min); hi.max(b.max); } }
  const c = lo.clone().add(hi).multiplyScalar(.5), size = hi.clone().sub(lo), long = Math.hypot(size.z, size.x), eye = creature.shape.eye, head = creature.family.height * .42 * (creature.family.headScale || 1);
  if (name === 'side') return { yaw: Math.PI / 2, pitch: .03, fov: 12, at: c, span: [size.z * 1.12, size.y * 1.2] };
  if (name === 'face') return { yaw: .42, pitch: .02, fov: 5, at: new THREE.Vector3(0, eye.y - .02 * creature.family.height, eye.z), span: [head * 1.7, head * 1.55] };
  return { yaw: .75, pitch: .05, fov: 11, at: c, span: [long * .86, size.y * 1.22] };
}
export function place(studio, f) { const t = Math.tan(f.fov * Math.PI / 360) * 2, a = studio.camera.aspect; Object.assign(studio.view, { yaw: f.yaw, pitch: f.pitch, fov: f.fov, dist: Math.max(f.span[1] / t, f.span[0] / t / a) }); studio.view.at.copy(f.at); }
export const setting = async (studio, s) => (await readSetting(studio, s))();
export const readSetting = (studio, s) => studio.readEnvironment(s.sky, { ground: `/static/assets3d/ground/${s.ground}.jpg`, exposure: s.exposure, azimuth: .55, detail: .45, mood: s.murk ? s : null });
export async function show(studio, ph) {
  const s = ph.scene, [family] = await Promise.all([loadBody(ph.plan), setting(studio, s)]);
  const c = studio.setCreature(family); c.setShape(); await dress(c, ph); studio.groundStyle.groundScale.value = Math.min(4, Math.max(.4, ph.height_m / family.height)); return c;
}
