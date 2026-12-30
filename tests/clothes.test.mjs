// Clothes are a layer of their own. Scales are as large as the animal's own.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TILE, shingle } from '../static/forge3d/skin/coat.js';
import { loadPart } from '../static/forge3d/assembly/library.js'; import { assemble } from '../static/forge3d/assembly/assemble.js';
import { Motion, joint } from '../static/forge3d/motion.js'; import { STYLES } from '../static/forge3d/score.js';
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
test('what is worn at the neck moves with neck and coat, never with the head', async () => {
  const b = await assemble(person, load, .2), of = clothes => extras(b, { plan: person, parts: {}, clothes, worn: ['bow_tie', 'tie', 'scarf'].map(id => ({ id, shape: id, at: 'neck', color: [.8, .8, .8], trim: [.1, .1, .1] })) }), head = b.bones.findIndex(x => x.name === 'head');
  for (const clothes of [undefined, { kind: 'long_coat', color: [.1, .1, .1], material: 'cloth', asked: true }]) { const made = of(clothes), worn = made.filter(e => /^worn_(bow_tie|tie|scarf)/.test(e.name)); assert.ok(worn.length >= 3);
    for (const e of worn) for (let i = 0; i < e.weights.length; i++) assert.ok(e.joints[i] !== head || e.weights[i] < .36, `${e.name} hangs on the head`);
    const bow = worn.find(e => e.name === 'worn_bow_tie'); for (let i = 4; i < bow.weights.length; i++) assert.ok(bow.weights[i] === bow.weights[i % 4] && bow.joints[i] === bow.joints[i % 4], 'a bow keeps its shape');
  }
});
test('scales overlap: hardly any place between them stays bare', () => {
  let bare = 0; const n = 40; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { shingle(i * .17, 3.3, j * .17, [0, 0, 1], [1, 0, 0]); if (TILE[1] <= 0) bare++; assert.ok(TILE[3] >= 0 && TILE[3] <= 1); }
  assert.ok(bare / n / n < .12, `${(100 * bare / n / n).toFixed(1)}% bare`);
});

// What hangs free follows the legs: it is never thrown about like a balloon, never torn, and the legs stay under it, in every dance and on a walk.
test('a coat, a gown and a robe hang from the hips and the legs stay under them', async () => {
  for (const kind of ['long_coat', 'gown', 'robe']) {
    const b = await assemble(person, load, .2), more = extras(b, { plan: person, parts: {}, clothes: { kind, color: [.2, .1, .1], material: 'cloth', asked: true } }), H = b.height;
    const model = joint({ unit: b.unit, height: H, bones: b.bones, extras: more.map(e => ({ ...e, drape: e.drape && structuredClone(e.drape) })),          // the builder copies each piece on its own
       rig: { ...b.rig, legs: b.legs, arms: b.arms, chains: b.chains, upper: b.upper } }), skirt = model.extras.find(e => e.name === 'clothes_skirt');
    assert.equal(model.rig.drapes.length, 1, 'the skirt and its hem hang on one ring');
    const n = skirt.pos.length / 3, hips = skirt.drape.root, legIds = new Set(b.legs.flatMap(l => l.bones)), [cx, cz] = skirt.drape.centre, legs = [];
    for (let i = 0; i < b.count; i += 3) { let w = 0; for (let j = 0; j < 4; j++) if (legIds.has(b.joints[i * 4 + j])) w += b.weights[i * 4 + j]; if (w > .6) legs.push(i); }
    const ys = Array.from({ length: n }, (_, i) => skirt.pos[i * 3 + 1]), top = Math.max(...ys), hem = Math.min(...ys);
    for (const style of [...STYLES, 'walk']) {
      const mo = new Motion(model, { energy: .7 }); mo.play(style === 'walk' ? 'walk' : 'dance', { style });
      let out = 0, all = 0, stretch = 0, high = -1e9;
      for (let frame = 1; frame <= 480; frame++) { mo.update(1 / 30); if (frame % 12) continue; const M = mo.M, h = hips * 12;
        const seen = (from, i) => {          // where a corner is now, as seen from the hips at rest
          const p = [0, 0, 0]; for (let j = 0; j < 4; j++) { const w = from.weights[i * 4 + j], o = from.joints[i * 4 + j] * 12; for (let c = 0; w && c < 3; c++) p[c] += w * (M[o + c * 4] * from.pos[i * 3] + M[o + c * 4 + 1] * from.pos[i * 3 + 1] + M[o + c * 4 + 2] * from.pos[i * 3 + 2] + M[o + c * 4 + 3]); }
          const t = p.map((v, c) => v - M[h + c * 4 + 3]); return [0, 1, 2].map(c => M[h + c] * t[0] + M[h + 4 + c] * t[1] + M[h + 8 + c] * t[2]); };
        const cloth = Array.from({ length: n }, (_, i) => seen(skirt, i)), around = p => Math.round((Math.atan2(p[2] - cz, p[0] - cx) / (2 * Math.PI) + 1) * 36) % 36, bins = Array.from({ length: 36 }, () => []);
        for (const p of cloth) bins[around(p)].push(p);
        for (const i of legs) { const p = seen(b, i); if (p[1] > top - .03 * H || p[1] < hem) continue; all++; let near = .04 * H, r = 0; for (const q of bins[around(p)]) if (Math.abs(q[1] - p[1]) < near) { near = Math.abs(q[1] - p[1]); r = Math.hypot(q[0] - cx, q[2] - cz); } if (r && Math.hypot(p[0] - cx, p[2] - cz) > r + .008 * H) out++; }
        for (let t = 0; t < skirt.tri.length; t += 3) { const u = skirt.tri[t], v = skirt.tri[t + 1], was = Math.hypot(...[0, 1, 2].map(c => skirt.pos[u * 3 + c] - skirt.pos[v * 3 + c])); if (was > .005 * H) { const now = Math.hypot(...cloth[u].map((x, c) => x - cloth[v][c])) / was; stretch = Math.max(stretch, now); } }
        for (const p of cloth) high = Math.max(high, p[1]);
      }
      assert.ok(stretch < 7, `${kind} ${style}: the cloth is torn, stretched ${stretch.toFixed(1)} times`);
      assert.ok(high <= top + .08 * H, `${kind} ${style}: the cloth is thrown up over the hips, ${((high - top) / H).toFixed(2)} of the height`);
      assert.ok(out / Math.max(1, all) < .035, `${kind} ${style}: ${(100 * out / all).toFixed(1)}% of the legs outside the cloth`);
    }
  }
});

test('a belt lies on a body of its own measures, and keeps its place on a creature saved before', async () => {
  const b = await assemble(person, load, .2), belt = plan => { const e = extras(b, { plan, parts: {}, clothes: { kind: 'gown', color: [.2, .1, .1], material: 'cloth', asked: true } }).find(e => e.name === 'clothes_belt'); let far = 0; for (let i = 0; i < e.pos.length; i += 3) far += Math.hypot(e.pos[i], e.pos[i + 2]); return far / e.pos.length * 3; };
  // Saved: as far out as the widest place a hand above or below it. New: as far as the body is at that height, so never further out.
  assert.ok(belt({ ...person, figure: { axes: {} } }) < belt(person));
});

// A person's shoulders, as they are measured, may rise beside the neck above its root. The shirt had a hole there on every broad body.
test('a shirt covers the shoulders up to the neck on a fat, a broad and a slender body', async () => {
  const of = p => `${p}_folk_human`, base = { ...person, trunk: { part: of('bust') }, limbs: [{ part: of('hind'), at: 0, role: 'leg' }], heads: [{ part: of('head'), size: 1, axes: {} }] };
  for (const [name, axes] of Object.entries({ slender: { thin: .8 }, fat: { sex: -1, fat: 1.45, fat_sex: -1.45, throat: .5, belly: .7, shoulders: .3 }, broad: { sex: -1, fat: .6, muscle: 1.1, shoulders: 1, throat: 1.6, deep: .9 } })) {
    const plan = { ...base, figure: { axes } }, b = await assemble(plan, load, .3), more = extras(b, { plan, parts: {}, clothes: { kind: 'tee', color: [.2, .1, .1], material: 'cloth', asked: true } }), shirt = more.find(e => e.name === 'clothes_top');
    const neck = b.bones.find(q => q.name === 'neck1').head, wide = Math.max(...Array.from({ length: shirt.pos.length / 3 }, (_, i) => Math.abs(shirt.pos[i * 3]))), rims = more.filter(e => e.name === 'clothes_top_hem'), collar = rims.filter(e => { let y = 0, x = 0; for (let i = 0; i < e.pos.length; i += 3) { y += e.pos[i + 1]; x += e.pos[i]; } return Math.abs(x / e.pos.length * 3) < .1 * wide && y / e.pos.length * 3 > neck[1] - .1 * b.height; });
    assert.equal(collar.length, 1, `${name}: one opening for the neck, ${collar.length} found`); let far = 0; for (let i = 0; i < collar[0].pos.length; i += 3) far = Math.max(far, Math.abs(collar[0].pos[i]));
    assert.ok(far < .5 * wide, `${name}: the collar reaches ${(far / wide).toFixed(2)} of the way to the end of the sleeve`);
  }
});

test('the short strands at the edge of the hair are a few hundred, on every head', async () => {
  const of = p => `${p}_folk_human`, plan = { ...person, trunk: { part: of('bust') }, limbs: [{ part: of('hind'), at: 0, role: 'leg' }], heads: [{ part: of('head'), size: 1, axes: {} }], figure: { axes: {} } }, b = await assemble(plan, load, .3);
  for (const style of ['short', 'long_hair', 'side_parting']) { const hair = extras(b, { plan, parts: {}, coat: {}, hair: { style, color: [.1, .05, .03] } }).find(e => /hair/.test(e.name)); assert.ok(hair.pos.length / 3 < 9000, `${style}: ${hair.pos.length / 3} corners`); }
});
