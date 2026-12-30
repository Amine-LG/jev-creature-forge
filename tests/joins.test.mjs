// A skin that holds together when it moves: found by watching the ready-made creatures dance (tools/test/watch.mjs).
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs'; import { assemble } from '../static/forge3d/assembly/assemble.js'; import { loadPart } from '../static/forge3d/assembly/library.js'; import { extras } from '../static/forge3d/skin/extras.js';
const saved = name => [`../static/gallery/${name}.json`, `./fixtures/older/ready/${name}.json`].map(p => new URL(p, import.meta.url)).find(existsSync);
const load = n => loadPart(n, async n => readFileSync(new URL(`../static/assets3d/lite/${n}.glb`, import.meta.url))), plan = name => JSON.parse(readFileSync(saved(name))).phenotype.plan;
const hangs = (b, i, re) => { let w = 0; for (let k = 0; k < 4; k++) if (re.test(b.bones[b.joints[i * 4 + k]].name)) w += b.weights[i * 4 + k]; return w; }, edges = function* (b) { for (let t = 0; t < b.tri.length; t += 3) for (let k = 0; k < 3; k++) { const p = b.tri[t + k], q = b.tri[t + (k + 1) % 3]; if (p < q) yield [p, q]; } };
test('the floor of a new eye socket moves with the head, not with the hips', async () => {
  const b = await assemble(plan('drift-gizmobottom'), load, .2); let lost = 0; for (const [p, q] of edges(b)) if (hangs(b, p, /^head/) > .3 && hangs(b, p, /^pelvis/) > .1 || hangs(b, p, /^head/) > .5 && hangs(b, q, /^pelvis/) > .5) lost++; assert.equal(lost, 0);
});
test('legs that stand close together do not grow into one another, and no bone changes from one corner to the next', async () => {
  for (const name of ['gloom-the-unblinking', 'drizzle-who-never-called-back', 'duskjaw']) {
    const b = await assemble(plan(name), load, .2), stiff = new Set([...b.legs, ...b.arms].filter(l => l.hard).flatMap(l => l.bones)); let web = 0, worst = 0;
    for (const [p, q] of edges(b)) {
      if (hangs(b, p, /^(tibia|radius|metatarsal|metacarpal).*\.R$/) > .8 && hangs(b, q, /^(tibia|radius|metatarsal|metacarpal).*\.L$/) > .8) web++;
      if (stiff.size) continue; let same = 0; for (let k = 0; k < 4; k++) for (let l = 0; l < 4; l++) if (b.weights[p * 4 + k] && b.joints[p * 4 + k] === b.joints[q * 4 + l]) same += Math.min(b.weights[p * 4 + k], b.weights[q * 4 + l]); worst = Math.max(worst, 1 - same);
    }
    assert.equal(web, 0, `${name}: the legs are one skin`); assert(worst < .6, `${name}: a step of ${worst.toFixed(2)} between two corners`);
  }
});
test('a snake with two heads holds one higher than the other', async () => {
  const snake = JSON.parse(readFileSync(new URL('./fixtures/two-headed-snake.json', import.meta.url))), b = await assemble(snake, load, .2), heads = b.bones.filter(x => /^head\d?$/.test(x.name)); assert.equal(heads.length, 2);
  assert(Math.abs(heads[0].head[1] - heads[1].head[1]) > .08 * b.unit, 'one is higher'); assert(Math.hypot(...heads[0].tail.map((v, i) => v - heads[1].tail[i])) > .2 * b.unit, 'and they look apart');
});
test('what grows on a tail bends with it', async () => {
  const { joint } = await import('../static/forge3d/motion.js'), n = 60, line = Array.from({ length: n }, (_, i) => [0, i / n, 0]).flat(), fixed = k => ({ joints: new Uint16Array(k * 4), weights: Float32Array.from({ length: k * 4 }, (_, i) => i % 4 ? 0 : 1) });
  const m = joint({ unit: 1, bones: [{ name: 'pelvis', parent: -1, head: [0, 0, 0], tail: [0, .1, 0] }], extras: [{ name: 'moss', pos: Float32Array.from(line, (v, i) => v + (i % 3 ? 0 : .01)), ...fixed(n) }, { name: 'tail', pos: Float32Array.from(line), ...fixed(n) }] }), [moss, tail] = m.extras;
  assert(tail.joints[(n - 1) * 4] > 1); for (const i of [0, 20, 40, 59]) assert.equal(moss.joints[i * 4], tail.joints[i * 4]);
});
const design = name => JSON.parse(readFileSync(saved(name))).phenotype, box = (e, k, pick = Math.max) => { let v = pick === Math.max ? -1e9 : 1e9; for (let i = k; i < e.pos.length; i += 3) v = pick(v, e.pos[i]); return v; };
test('a nose horn stands on the snout it has: not wider, and never through the jaw below', async () => {
  const { extras } = await import('../static/forge3d/skin/extras.js'), ph = design('gloom-the-unblinking'), b = await assemble(ph.plan, load, .2), horn = extras(b, ph).find(e => e.name === 'horns'), head = b.bones.find(x => x.name === 'head'), at = head.head.map((v, i) => v + (head.tail[i] - v) * .86);
  let wide = 0, low = 1e9; for (let i = 0; i < b.pos.length; i += 3) if (Math.abs(b.pos[i + 2] - at[2]) < .05 * b.unit && b.pos[i + 1] > at[1] - .3 * b.unit) { wide = Math.max(wide, Math.abs(b.pos[i])); low = Math.min(low, b.pos[i + 1]); }
  assert(box(horn, 0) < wide * 1.15, `${box(horn, 0)} on a snout of ${wide}`); assert(box(horn, 1, Math.min) > low, 'it comes out under the jaw');
});
test('a tie over a shirt is tied at the collar, and the straps of a bag go round to the back', async () => {
  const { extras } = await import('../static/forge3d/skin/extras.js'), ph = design('professor-trumpet'), b = await assemble(ph.plan, load, .2), all = extras(b, ph), tie = all.find(e => e.name === 'worn_tie'), straps = all.find(e => /straps/.test(e.name)), shirt = all.filter(e => /^clothes/.test(e.name)); assert(tie && straps && shirt.length);
  let front = -1e9; const top = box(tie, 1); for (const e of shirt) for (let i = 0; i < e.pos.length; i += 3) if (Math.abs(e.pos[i]) < .1 * b.unit && Math.abs(e.pos[i + 1] - top) < .15 * b.unit) front = Math.max(front, e.pos[i + 2]); assert(box(tie, 2) - front < .12 * b.unit, 'the knot floats before the collar');
  const low = box(straps, 1, Math.min), side = e => { let v = 0; for (let i = 0; i < e.pos.length; i += 3) if (e.pos[i + 1] < low + .08 * b.height && e.pos[i + 1] > low && Math.abs(e.pos[i + 2]) < .06 * b.height) v = Math.max(v, Math.abs(e.pos[i])); return v; }, trunk = side({ pos: Array.from({ length: b.count }, (_, i) => hangs(b, i, /^(spine|chest|pelvis)/) > .9 ? [...b.pos.slice(i * 3, i * 3 + 3)] : [0, 0, 0]).flat() }); let inside = 0; for (let i = 0; i < straps.pos.length; i += 3) if (straps.pos[i + 1] < low + .1 * b.height && Math.abs(straps.pos[i + 2]) < .04 * b.height && Math.abs(straps.pos[i]) < .8 * trunk) inside++; assert.equal(inside, 0, `${inside} corners of the straps lie inside the body`);
});
test('no two folds of the skin share a place in its picture', async () => {
  const { unwrap } = await import('../static/forge3d/skin/atlas.js'), b = await assemble(plan('professor-bastion'), load, .46), S = 1024, m = unwrap(b.pos, b.normal, b.tri, S), own = new Uint8Array(S * S); let twice = 0;
  for (let t = 0; t < m.tri.length; t += 3) { const [p, q, r] = [0, 1, 2].map(k => [m.uv[m.tri[t + k] * 2] * S, m.uv[m.tri[t + k] * 2 + 1] * S]), d = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (Math.abs(d) < 1e-6) continue;
    for (let y = Math.floor(Math.min(p[1], q[1], r[1])); y <= Math.max(p[1], q[1], r[1]); y++) for (let x = Math.floor(Math.min(p[0], q[0], r[0])); x <= Math.max(p[0], q[0], r[0]); x++) { const X = x + .5 - p[0], Y = y + .5 - p[1], u = (X * (r[1] - p[1]) - Y * (r[0] - p[0])) / d, v = ((q[0] - p[0]) * Y - (q[1] - p[1]) * X) / d; if (u < .02 || v < .02 || u + v > .98) continue; if (own[y * S + x]) twice++; own[y * S + x] = 1; } }
  assert(twice < 250, `${twice} places are painted twice`);
});
test('a hat on a thing with glasses sits above them, and the bow tie of a fish on its band', async () => {
  const dressed = JSON.parse(readFileSync(new URL('./fixtures/dressed.json', import.meta.url))), made = async name => { const b = await assemble(dressed[name].plan, load, .3), more = extras(b, dressed[name]), of = re => more.filter(e => re.test(e.name)); return { b, of }; }, ys = l => l.flatMap(e => Array.from(e.pos).filter((_, i) => i % 3 === 1));
  for (const name of ['ball', 'figure', 'star']) { const { b, of } = await made(name), brim = Math.min(...ys(of(/^worn_top_hat/))), rim = Math.max(...ys(of(/^worn_dark_glasses/))); assert(brim > rim - .06 * b.height, `${name}: the brim at ${brim.toFixed(3)} cuts through glasses that reach ${rim.toFixed(3)}`); }
  const { of } = await made('shark'), tie = of(/^worn_bow_tie/), band = tie.find(e => /band/.test(e.name)), knot = tie.find(e => !/band/.test(e.name)); let near = 9; for (let i = 0; i < knot.pos.length; i += 9) for (let j = 0; j < band.pos.length; j += 9) near = Math.min(near, Math.hypot(...[0, 1, 2].map(k => knot.pos[i + k] - band.pos[j + k])));
  assert(near < .02, `the bow tie hangs ${near.toFixed(3)} m from its band`);
});
test('every thing for the head is seen on a thing that has no head', async () => {
  const ph = JSON.parse(readFileSync(new URL('./fixtures/dressed.json', import.meta.url))).ball, worn = JSON.parse(readFileSync(new URL('../library/worn.json', import.meta.url))).filter(w => w.at === 'head'); assert(worn.length > 15);
  const b = await assemble(ph.plan, load, .2); for (const w of worn) assert(extras(b, { ...ph, worn: [{ id: w.id, shape: w.shape, at: 'head', color: [.5, .1, .1], trim: [.8, .6, .1] }] }).some(e => e.name.startsWith(`worn_${w.shape}`) && e.pos.length), `${w.id} is not drawn`);
});
test('what a mouth holds is seen before eyes larger than the face', async () => {
  const ph = JSON.parse(readFileSync(new URL('./fixtures/dressed.json', import.meta.url))).chat, b = await assemble(ph.plan, load, .2), phone = extras(b, ph).find(e => e.name === 'worn_phone_screen'), front = Math.max(...b.eyes.map(e => e.at[2])); let z = -9; for (let i = 2; i < phone.pos.length; i += 3) z = Math.max(z, phone.pos[i]); assert(z > front, `the phone at ${z.toFixed(2)} is behind the eyes at ${front.toFixed(2)}`);
});
test('an eye never comes out behind a body as flat as a page', async () => {
  const b = await assemble(plan('professor-blaze'), load, .46); assert.equal(b.eyes.length, 8);
  for (const e of b.eyes) { let back = 9; for (let i = 0; i < b.pos.length / 3; i++) if (Math.hypot(b.pos[i * 3] - e.at[0], b.pos[i * 3 + 1] - e.at[1]) < e.r * .5) back = Math.min(back, b.pos[i * 3 + 2]); assert(e.at[2] - e.r > back, `an eye of ${e.r.toFixed(3)} comes out behind`); }
});
test('the lids and brows of an eye move with that eye, on a body that bends between its eyes', async () => {
  const { extras } = await import('../static/forge3d/skin/extras.js'), ph = design('professor-blaze'), b = await assemble(ph.plan, load, .46), lids = extras(b, ph).filter(e => e.name === 'worn_lids'), bones = [...new Set(b.eyes.map(e => e.bone))]; assert(bones.length > 1); assert.equal(lids.length, bones.length);
  for (const m of lids) for (let i = 0; i < m.pos.length / 3; i++) { const own = b.eyes.filter(e => e.bone === m.joints[i * 4]), d = Math.min(...own.map(e => Math.abs(Math.hypot(m.pos[i * 3] - e.at[0], m.pos[i * 3 + 1] - e.at[1], m.pos[i * 3 + 2] - e.at[2]) / e.r - 1.07))); assert(d < .02, 'a lid hangs on the bone of another eye'); }
});
test('the back of a sculpted animal is smooth: no thigh comes out through it', async () => {
  const rows = JSON.parse(readFileSync(new URL('../library/measures/figures.json', import.meta.url))), seen = new Set(), even = { length: 1, width: 1, depth: 1, chest: 1, hips: 1, arch: 0, pitch: 0, neck: { length: 1, girth: 1, pitch: 0 } };
  for (const r of rows.filter(r => r.body && r.legs?.fore && r.head)) { if (seen.has(r.body.part)) continue; seen.add(r.body.part); const b = await assemble({ unit: .75, trunk: { part: r.body.part, ...even }, limbs: [r.legs.fore, r.legs.hind].map((part, i) => ({ part, at: 1 - i, role: 'leg', length: 1, thick: 1 })), heads: [{ part: r.head.part, axes: {} }], eyes: {} }, load, .46), N = b.normal, hip = b.bones.find(q => q.name === 'pelvis').head; let rough = 0;
    for (const [p, q] of edges(b)) if (b.pos[p * 3 + 1] > hip[1] && Math.abs(b.pos[p * 3 + 2] - hip[2]) < .2 && Math.abs(b.pos[p * 3]) < .06 && N[p * 3] * N[q * 3] + N[p * 3 + 1] * N[q * 3 + 1] + N[p * 3 + 2] * N[q * 3 + 2] < .1) rough++; assert.ok(rough < 6, `${r.body.part}: ${rough} folds on its back`); }
});
