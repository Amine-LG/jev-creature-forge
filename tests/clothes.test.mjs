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
test('whoever a person is joined to, a dress covers the chest and the back', async () => {
  const people = JSON.parse(readFileSync(new URL('./fixtures/people.json', import.meta.url)));
  for (const [name, plan] of Object.entries(people)) { const b = await assemble(plan, load, .2); extras(b, { plan, parts: {}, clothes: { kind: 'gown', color: [.2, .1, .1], material: 'cloth', asked: true } });
    const names = b.bones.map(x => x.name), up = names.some(x => x.endsWith('.up')) ? '.up' : '', chest = new Set(['chest', 'spine2'].map(x => names.indexOf(x + up))), low = b.bones[names.indexOf('neck1' + up)].head[1]; let all = 0, bare = 0;
    for (let i = 0; i < b.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (chest.has(b.joints[i * 4 + j])) w += b.weights[i * 4 + j]; if (w < .7 || b.pos[i * 3 + 1] > low - .03 * b.unit) continue; all++; if (!(b.under[i] > 0)) bare++; }
    assert.ok(all > 20, `${name}: ${all} places`); assert.ok(bare / all < .03, `${name}: ${bare} of ${all} places are bare`); }
});
test('what is worn at the neck moves with neck and coat, never with the head; the tails of a coat pass evenly from hip to thigh', async () => {
  const b = await assemble(person, load, .2), of = clothes => extras(b, { plan: person, parts: {}, clothes, worn: ['bow_tie', 'tie', 'scarf'].map(id => ({ id, shape: id, at: 'neck', color: [.8, .8, .8], trim: [.1, .1, .1] })) }), head = b.bones.findIndex(x => x.name === 'head');
  for (const clothes of [undefined, { kind: 'long_coat', color: [.1, .1, .1], material: 'cloth', asked: true }]) { const made = of(clothes), worn = made.filter(e => /^worn_(bow_tie|tie|scarf)/.test(e.name)); assert.ok(worn.length >= 3);
    for (const e of worn) for (let i = 0; i < e.weights.length; i++) assert.ok(e.joints[i] !== head || e.weights[i] < .36, `${e.name} hangs on the head`);
    const bow = worn.find(e => e.name === 'worn_bow_tie'); for (let i = 4; i < bow.weights.length; i++) assert.ok(bow.weights[i] === bow.weights[i % 4] && bow.joints[i] === bow.joints[i % 4], 'a bow keeps its shape');
    const skirt = made.find(e => e.name === 'clothes_skirt'); if (clothes) for (let i = 0; i + 1 < skirt.pos.length / 3; i++) { const d = Math.hypot(...[0, 1, 2].map(k => skirt.pos[i * 3 + k] - skirt.pos[i * 3 + 3 + k])); if (d > .03 * b.height) continue; const at = v => { const o = {}; for (let j = 0; j < 4; j++) o[skirt.joints[v * 4 + j]] = (o[skirt.joints[v * 4 + j]] || 0) + skirt.weights[v * 4 + j]; return o; }, p = at(i), q = at(i + 1); for (const j of Object.keys({ ...p, ...q })) assert.ok(Math.abs((p[j] || 0) - (q[j] || 0)) < .4, 'the coat is torn'); } }
});
test('scales overlap: hardly any place between them stays bare', () => {
  let bare = 0; const n = 40; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { shingle(i * .17, 3.3, j * .17, [0, 0, 1], [1, 0, 0]); if (TILE[1] <= 0) bare++; assert.ok(TILE[3] >= 0 && TILE[3] <= 1); }
  assert.ok(bare / n / n < .12, `${(100 * bare / n / n).toFixed(1)}% bare`);
});
