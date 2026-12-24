// The ideas under the input fit the creature you are looking at.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ABSURD, BEAUTIFUL, IDEAS, MIXTURES, about, asked, called, dares, ideas, quick, surprise } from '../static/ui/words.js';

const seen = (creature, n = 200) => { const all = new Set(); for (let i = 0; i < n; i++) for (const t of dares(creature)) all.add(t); return all; };
const leg = { role: 'leg' }, arm = { role: 'arm' }, person = { plan: { heads: [{ part: 'head_human' }], limbs: [leg, arm] }, parts: {}, looks: {} };
const stag = { plan: { heads: [{ part: 'head_ungulate' }], limbs: [leg, leg] }, parts: { horns: { kind: 'antlers' }, wings: { kind: 'insect' }, tail: { kind: 'scorpion' } }, looks: { all: { material: 'glass', over: { kind: 'moss' } } } }, spider = { plan: { heads: [{ part: 'head_woman' }], limbs: [leg, leg, leg, leg], rise: {} }, parts: {}, looks: {} };

test('nothing is offered that the creature already has', () => {
  assert(!seen(person).has('Give it human arms')); assert(!seen(spider).has('Give it eight legs')); assert(!seen(spider).has('Give it human arms'));
  for (const t of ['Give it antlers', 'Give it butterfly wings', 'Give it feathered wings', 'Give it tiny bat wings', 'Give it a scorpion tail', 'Turn it to glass', 'Cover it in moss']) assert(!seen(stag).has(t), t);
});
test('one absurd and one beautiful idea, never the same pair twice in a row', () => {
  let last = []; for (let i = 0; i < 60; i++) { const now = dares(stag); assert.equal(now.length, 2); assert(ABSURD.some(([t]) => t === now[0])); assert(BEAUTIFUL.some(([t]) => t === now[1])); assert(!now.some(t => last.includes(t)), now.join()); last = now; }
});
test('a creature that is not described still gets ideas', () => { assert.equal(dares(null).length, 2); assert.equal(dares({}).length, 2); });
test('the best eight ideas come first: on the empty page, under a creature and as a surprise', () => {
  const best = IDEAS.slice(0, 8); assert.equal(best[0], 'A phone call from my mother'); assert.equal(new Set(IDEAS).size, IDEAS.length); const page = ideas(8, 2); assert.deepEqual(page.slice(0, 8), best); assert(page.slice(8).every(t => MIXTURES.includes(t)) && page[8] !== page[9]);
  assert.deepEqual([ideas(2), ideas(2), ideas(2), ideas(2)].flat(), best); assert(!best.includes(ideas(2)[0])); assert.deepEqual(Array.from({ length: 8 }, surprise).sort(), [...best].sort()); for (let i = 0; i < 50; i++) assert(surprise().length > 5);
});

const having = parts => ({ plan: { heads: [{ part: 'head_canine' }], limbs: [leg, leg] }, parts, looks: {} }), offers = (...of) => { const all = new Map(); for (let i = 0; i < 200; i++) for (const [label, words] of quick(...of)) all.set(label, words); return all; };
test('trunks, tusks and shells light up by their own words, and only those', () => {
  assert.deepEqual(about('make its trunk longer'), ['trunk']); assert.deepEqual(about('golden tusks'), ['tusks']); for (const t of ['a turtle shell', 'give it two humps', 'blue quills']) assert.deepEqual(about(t), ['shell'], t); assert.deepEqual(about('a red mouth'), ['muzzle']);
});
test('a part is called what this creature has, and asked for in a word the server knows', () => {
  for (const [part, kind, name, word] of [['trunk', undefined, 'Trunk', 'trunk'], ['trunk', 'trunk', 'Trunk', 'trunk'], ['trunk', 'snout', 'Snout', 'trunk'], ['trunk', 'bill', 'Bill', 'trunk'], ['tusks', 'boar', 'Tusks', 'tusks'], ['shell', undefined, 'Shell', 'shell'], ['shell', 'snail', 'Shell', 'shell'], ['shell', 'hump', 'Hump', 'hump'], ['shell', 'quills', 'Quills', 'quills'], ['shell', 'plates', 'Plates', 'shell']]) { const ph = having(kind ? { [part]: { kind } } : {}); assert.equal(called(part, ph), name); assert.equal(asked(part, ph), word); }
  assert.equal(called('shell', null), 'Shell'); assert.equal(called('coat', null), 'Skin');
});
test('quick changes fit the part, and skip what it already is', () => {
  const trunk = offers('trunk', '', having({ trunk: { kind: 'trunk' } })); assert.equal(trunk.get('Longer'), 'make its trunk longer'); assert.equal(trunk.get('Remove'), 'remove the trunk'); assert(!trunk.has('Bigger')); assert.equal(offers('shell', '', having({ shell: { kind: 'hump' } })).get('Bigger'), 'make the hump bigger');
  assert.equal(offers('muzzle', '', having({})).get('Trunk'), 'give it the nose of an elephant'); assert(!offers('muzzle', '', having({ trunk: { kind: 'snout' } })).has('Trunk')); const back = offers('back', '', having({})); assert(back.has('Shell') && back.has('Two humps'));
  assert(!offers('ears', 'The ears of a rabbit').has('Rabbit ears')); assert.equal(offers('ears', 'The ears of a rabbit').get('Elephant ears'), 'give it elephant ears'); assert(offers('legs', 'Heavy legs for its weight').has('Eight legs'), 'weight is not eight');
});
