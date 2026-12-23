// Clothes are a layer of their own. Scales are as large as the animal's own.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TILE, shingle } from '../static/forge3d/skin/coat.js';
import { loadPart } from '../static/forge3d/assembly/library.js'; import { assemble } from '../static/forge3d/assembly/assemble.js';
import { extras } from '../static/forge3d/skin/extras.js'; import { CUTS } from '../static/forge3d/skin/garments.js';

// Clothes are meshes of their own over the skin: nothing is painted, and nothing is made where nobody wears anything.
const load = n => loadPart(n, async n => readFileSync(new URL(`../static/assets3d/lite/${n}.glb`, import.meta.url)));
const person = { unit: .75, trunk: { part: 'trunk_human' }, limbs: [{ part: 'hind_human', at: 0, role: 'leg' }, { part: 'fore_human', at: 1, role: 'arm' }], heads: [{ part: 'head_human', size: 1, axes: {} }], tail: null, eyes: { count: 2, size: 1, forward: 0 }, stand: 1, back: [] };
const outfits = JSON.parse(readFileSync(new URL('../library/garments.json', import.meta.url)));
test('every outfit of the library is cut for a person, stands off the skin and leaves the head free', async () => {
  const b = await assemble(person, load, .2), dressed = kind => extras(b, { plan: person, parts: {}, clothes: { kind, color: [.2, .1, .1], material: 'cloth', asked: true } }).filter(e => e.name.startsWith('clothes_'));
  assert.equal(dressed(undefined).length > 0, true); assert.equal(extras(b, { plan: person, parts: {} }).filter(e => e.name.startsWith('clothes_')).length, 0);
  const neck = b.bones.find(x => x.name.startsWith('neck1')).tail[1];
  for (const { id } of outfits) { assert.ok(CUTS[id], id); const made = dressed(id), names = made.map(e => e.name);
    assert.ok(names.includes('clothes_top') || names.includes('clothes_breastplate'), `${id}: ${names}`);
    for (const e of made) for (let i = 1; i < e.pos.length; i += 3) assert.ok(e.pos[i] < neck + .04 * b.height, `${id} ${e.name} reaches into the face`);
    assert.ok(b.under.some(v => v > 0), 'no hair grows under cloth'); }
});
test('scales overlap: hardly any place between them stays bare', () => {
  let bare = 0; const n = 40; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { shingle(i * .17, 3.3, j * .17, [0, 0, 1], [1, 0, 0]); if (TILE[1] <= 0) bare++; assert.ok(TILE[3] >= 0 && TILE[3] <= 1); }
  assert.ok(bare / n / n < .12, `${(100 * bare / n / n).toFixed(1)}% bare`);
});
