// Bodies that once could not be built at all: worn things without a head to measure them by, and a person without legs who carries more than one pair of arms.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
import { loadPart } from '../static/forge3d/assembly/library.js'; import { assemble } from '../static/forge3d/assembly/assemble.js'; import { extras } from '../static/forge3d/skin/extras.js';
const load = n => loadPart(n, async n => readFileSync(new URL(`../static/assets3d/lite/${n}.glb`, import.meta.url))), folder = new URL('./fixtures/hard/', import.meta.url);
for (const f of readdirSync(folder)) test(f, async () => { const ph = JSON.parse(readFileSync(new URL(f, folder))), body = await assemble(ph.plan, load, .2), more = extras(body, ph).filter(Boolean); assert.ok(body.count > 500 && more.length); for (const e of more) if (e.pos) for (const v of e.pos) assert.ok(Number.isFinite(v), e.name); });

test('a crown rests on the head of a frog, and a snail\'s house comes out through the coat', async () => {
  const ph = JSON.parse(readFileSync(new URL('fixtures/older/ready/crumbkin.json', import.meta.url))).phenotype, body = await assemble(ph.plan, load, .2), more = extras(body, ph).filter(Boolean), z = e => { let lo = 1e9, hi = -1e9; for (let i = 2; i < e.pos.length; i += 3) { lo = Math.min(lo, e.pos[i]); hi = Math.max(hi, e.pos[i]); } return [lo, hi]; };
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

test('the arms of an animal fit a person: from the shoulder, as long as an arm, the hands in front', async () => {
  const ph = JSON.parse(readFileSync(new URL('person-with-the-arms-of-a-bear.json', folder))), arm = ph.plan.limbs.find(l => l.role === 'arm');
  for (const part of ['fore_bear', 'fore_feline', 'fore_ungulate', 'fore_canine']) {
    const body = await assemble({ ...ph.plan, limbs: ph.plan.limbs.map(l => l === arm ? { ...l, part } : l) }, load, .2), H = body.height, chest = body.bones[0].head;
    for (const a of body.arms) {
      const b = a.bones.map(i => body.bones[i]), root = b[0].head, tip = b.at(-1).tail, long = b.reduce((n, q) => n + Math.hypot(...q.tail.map((v, k) => v - q.head[k])), 0);
      assert.ok(long < .55 * H, `${part} is ${(long / H).toFixed(2)} long`); assert.ok(root[1] > tip[1] && root[1] > .5 * H, `${part} starts at the shoulder`);
      assert.ok(tip[2] > root[2] && Math.abs(tip[0]) > .6 * Math.abs(root[0]) && Math.sign(tip[0]) === Math.sign(root[0]), `${part}: the hand is in front, on its own side`);
      let thick = 0; for (let i = 0; i < body.count; i++) if (body.joints[i * 4] === a.bones[0]) thick = Math.max(thick, Math.abs(body.pos[i * 3 + 2] - root[2])); assert.ok(thick < .2 * H, `${part}: shoulder ${(thick / H).toFixed(2)} deep`);
    }
  }
});

test('what is held touches the hand or the mouth that holds it', async () => {
  const worn = JSON.parse(readFileSync(new URL('../library/worn.json', import.meta.url))).filter(w => w.at === 'hand' && ['alarm_clock', 'phone', 'cup', 'letter', 'balloon', 'flowers'].includes(w.id)); assert.equal(worn.length, 6);
  for (const file of ['fox-with-a-letter.json', 'teacher-with-a-cup.json']) {
    const ph = JSON.parse(readFileSync(new URL(file, folder))), body = await assemble(ph.plan, load, .2);
    for (const w of worn) {
      const made = extras(body, { ...ph, worn: [{ ...ph.worn[0], id: w.id, shape: w.shape }] }).filter(e => e?.name?.startsWith(`worn_${w.shape}`)); assert.ok(made.length, `${file} ${w.id}`); let near = 1e9;
      for (const e of made) for (let i = 0; i < e.pos.length; i += 9) for (let j = 0; j < body.count; j += 5) near = Math.min(near, Math.hypot(e.pos[i] - body.pos[j * 3], e.pos[i + 1] - body.pos[j * 3 + 1], e.pos[i + 2] - body.pos[j * 3 + 2]));
      assert.ok(near < .03 * body.height, `${file} ${w.id} ${near / body.height}`);
    }
  }
});
