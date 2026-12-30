// Several heads: each carries its own eye and its own whiskers. And glass on one part only stays on that part in the download.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { built } from '../tools/test/floor.mjs'; import { toGLB } from '../static/forge3d/glb.js'; import { parse } from './tiny-model.mjs';
const read = async f => JSON.parse(await readFile(new URL(f, import.meta.url))), PH = await read('./fixtures/heads-and-glass.json');
test('three heads with one eye each look out of three faces', async () => {
  const m = await built(PH.heads), x = m.eyes.map(e => e.at[0] / m.unit).sort((a, b) => a - b); assert.equal(x.length, 3); assert.ok(x[0] < -.03 && Math.abs(x[1]) < .01 && x[2] > .03, `eyes at ${x.map(v => v.toFixed(3))}`); assert.ok(Math.abs(x[0] + x[2]) < .02, 'both sides alike');
  const W = m.extras.filter(e => e.name === 'whiskers'), size = e => Math.max(...[0, 1, 2].map(k => { let lo = 9e9, hi = -9e9; for (let i = k; i < e.pos.length; i += 3) { lo = Math.min(lo, e.pos[i]); hi = Math.max(hi, e.pos[i]); } return hi - lo; })) / m.unit;
  assert.equal(W.length, 6); for (const e of W) assert.ok(size(e) < .2, `whiskers ${size(e).toFixed(2)} long`);
});
test('a glass tail leaves the rest of the wolf as it is', async () => {
  const m = await built(PH.glass), doc = parse(await (await toGLB(m, PH.glass, { title: 'wolf', book: await read('../static/assets3d/credits.json') })).arrayBuffer()), skin = doc.materials.find(x => x.name === 'Skin');
  assert.ok(skin.extensions.KHR_materials_transmission.transmissionTexture && skin.pbrMetallicRoughness.metallicRoughnessTexture && skin.pbrMetallicRoughness.roughnessFactor === 1);
});
