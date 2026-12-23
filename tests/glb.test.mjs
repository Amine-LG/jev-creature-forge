// The download, written from a small made-up Model and read back.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { toGLB, fileName } from '../static/forge3d/glb.js'; import { parse, tiny } from './tiny-model.mjs';
const book = JSON.parse(await readFile(new URL('../static/assets3d/credits.json', import.meta.url)));
test('a creature becomes a valid GLB with skeleton, pictures and credits', async () => {
  const { model, ph } = tiny(), blob = await toGLB(model, ph, { title: 'Tiny', book }), buffer = await blob.arrayBuffer(), doc = parse(buffer), names = doc.meshes.map(m => m.name);
  assert.deepEqual(names, ['Skin', 'Coat', 'Wings', 'Horns', 'Eyes']); assert.equal(doc.skins[0].joints.length, 3); assert.equal(doc.images.length, 3); assert.match(doc.asset.copyright, /yanix/); assert.match(doc.asset.extras.credits_text, /CREDITS/); assert.doesNotMatch(doc.asset.copyright, /zcxsad1/, 'grown antlers owe nothing to the deer');
  const skin = doc.accessors[doc.meshes[0].primitives[0].attributes.POSITION]; assert.ok(Math.abs(skin.max[1] - .75 * 2) < 1e-5, 'metres, not units'); for (const m of doc.meshes) for (const k of ['JOINTS_0', 'WEIGHTS_0', 'NORMAL']) assert.ok(k in m.primitives[0].attributes, `${m.name} ${k}`);
  const { default: validator } = await import('gltf-validator'), report = await validator.validateBytes(new Uint8Array(buffer)); assert.equal(report.issues.numErrors, 0, JSON.stringify(report.issues.messages.slice(0, 4))); assert.equal(report.issues.numWarnings, 0, JSON.stringify(report.issues.messages.slice(0, 4)));
});
test('file names are safe', () => { assert.equal(fileName('An owl/crossed: with a hörse!'), 'an-owlcrossed-with-a-horse'); assert.equal(fileName('🦄'), 'creature'); });
