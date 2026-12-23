// Bodies that once could not be built at all: worn things without a head to measure them by, and a person without legs who carries more than one pair of arms.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { loadPart } from '../static/forge3d/assembly/library.js'; import { assemble } from '../static/forge3d/assembly/assemble.js'; import { extras } from '../static/forge3d/skin/extras.js';
const load = n => loadPart(n, async n => readFileSync(new URL(`../static/assets3d/lite/${n}.glb`, import.meta.url))), folder = new URL('./fixtures/hard/', import.meta.url);
for (const f of readdirSync(folder)) test(f, async () => { const ph = JSON.parse(readFileSync(new URL(f, folder))), body = await assemble(ph.plan, load, .2), more = extras(body, ph).filter(Boolean); assert.ok(body.count > 500 && more.length); for (const e of more) if (e.pos) for (const v of e.pos) assert.ok(Number.isFinite(v), e.name); });

test('a crown rests on the head of a frog, and a snail\'s house comes out through the coat', async () => {
  const ph = JSON.parse(readFileSync(new URL('../static/gallery/crumbkin.json', import.meta.url))).phenotype, body = await assemble(ph.plan, load, .2), more = extras(body, ph).filter(Boolean), z = e => { let lo = 1e9, hi = -1e9; for (let i = 2; i < e.pos.length; i += 3) { lo = Math.min(lo, e.pos[i]); hi = Math.max(hi, e.pos[i]); } return [lo, hi]; };
  const skull = body.bones.findIndex(b => b.name === 'head'), on = []; for (let i = 0; i < body.count; i++) if (body.joints[i * 4] === skull && body.weights[i * 4] > .8) on.push(body.pos[i * 3 + 2]);
  const [lo, hi] = z(more.find(e => e.name === 'worn_crown')); assert.ok((lo + hi) / 2 > Math.min(...on), 'the middle of the crown is over the head');
  const top = more.find(e => e.name === 'clothes_top'); let house = 0, high = -1e9, cloth = -1e9; for (let i = 0; i < body.count; i++) if (body.grown[i] === 3) { house++; high = Math.max(high, body.pos[i * 3 + 1]); } assert.ok(house > 100);
  for (let i = 0; i < top.pos.length; i += 3) if (top.pos[i + 2] < lo - .3 * (hi - lo)) cloth = Math.max(cloth, top.pos[i + 1]); assert.ok(cloth < high, 'no cloth over the top of the house');
});

test('an apron starts at the body, also where nothing lies behind its first row', async () => {
  const ph = JSON.parse(readFileSync(new URL('apron-under-a-great-head.json', folder))), body = await assemble(ph.plan, load, .2), apron = extras(body, ph).filter(Boolean).find(e => e.name === 'clothes_apron'); assert.ok(apron); let far = 0; for (let i = 0; i < apron.pos.length; i++) far = Math.max(far, Math.abs(apron.pos[i])); assert.ok(far < 2 * body.height, `${far}`);
});

test('an octopus holds a thing in an arm, not in its mouth, and its scarf shows', async () => {
  const ph = JSON.parse(readFileSync(new URL('octopus-with-bucket-and-scarf.json', folder))), body = await assemble(ph.plan, load, .2), more = extras(body, ph).filter(Boolean), pail = more.find(e => e.name === 'worn_bucket'); assert.ok(pail && more.some(e => /^worn_scarf/.test(e.name)));
  assert.ok(/^arm#/.test(body.bones[pail.joints[0]].name)); const y = []; for (let i = 1; i < pail.pos.length; i += 3) y.push(pail.pos[i]); assert.ok(Math.max(...y) < body.bones.find(b => b.name === 'head').head[1]);
});
