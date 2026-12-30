// The ideas under the input fit the creature you are looking at.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ABSURD, BEAUTIFUL, IDEAS, MIXTURES, SURPRISES, about, asked, called, dares, ideas, quick, surprise } from '../static/ui/words.js';

const seen = (creature, n = 200) => { const all = new Set(); for (let i = 0; i < n; i++) for (const t of dares(creature)) all.add(t); return all; };
const leg = { role: 'leg' }, arm = { role: 'arm' }, person = { plan: { heads: [{ part: 'head_human' }], limbs: [leg, arm] }, parts: {}, looks: {} };
const stag = { plan: { heads: [{ part: 'head_ungulate' }], limbs: [leg, leg] }, parts: { wings: { kind: 'insect' }, tail: { kind: 'eyes' } }, looks: { all: { material: 'ice' } }, worn: [{ id: 'dark_glasses' }, { id: 'crown' }] }, flier = { plan: { heads: [{ part: 'head_croc' }], limbs: [leg, leg] }, parts: {}, looks: {}, flies: true, clothes: { kind: 'suit' }, cover: 'feathers', pattern: 'stripes' };

test('nothing is offered that the creature already has', () => {
  for (const t of ['Make it fly', 'Put it in a suit', 'Cover it in feathers', 'Give it silver stripes']) { assert(!seen(flier).has(t), t); assert(seen(person).has(t), t); }
  for (const t of ['Give it dragonfly wings', 'Give it a peacock tail', 'Make it out of ice', 'Give it sunglasses', 'Give it a golden crown']) assert(!seen(stag).has(t), t);
});
test('one absurd and one beautiful idea, never the same pair twice in a row', () => {
  let last = []; for (let i = 0; i < 60; i++) { const now = dares(stag); assert.equal(now.length, 2); assert(ABSURD.some(([t]) => t === now[0])); assert(BEAUTIFUL.some(([t]) => t === now[1])); assert(!now.some(t => last.includes(t)), now.join()); last = now; }
});
test('a creature that is not described still gets ideas', () => { assert.equal(dares(null).length, 2); assert.equal(dares({}).length, 2); });
test('the best eight ideas come first: on the empty page and under a creature', () => {
  const best = IDEAS.slice(0, 8); assert.equal(best[0], 'a parking ticket that feels a little guilty'); assert.equal(new Set(IDEAS).size, IDEAS.length); const page = ideas(8, 2); assert.deepEqual(page.slice(0, 8), best); assert(page.slice(8).every(t => MIXTURES.includes(t)) && page[8] !== page[9]);
  assert.deepEqual([ideas(2), ideas(2), ideas(2), ideas(2)].flat(), best); assert(!best.includes(ideas(2)[0]));
});
test('a hundred surprises: all of them before one comes back, also after a reload, and without a place to remember them', () => {
  assert.equal(new Set(SURPRISES).size, 100); assert.equal(SURPRISES.length, 100); assert([...IDEAS, ...MIXTURES].every(t => SURPRISES.includes(t))); const kept = new Map(), store = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) }, round = () => Array.from({ length: 100 }, () => surprise(store));
  const one = round(), two = round(); assert.deepEqual([...one].sort(), [...SURPRISES].sort()); assert.deepEqual([...two].sort(), [...SURPRISES].sort()); assert.notDeepEqual(one, two); assert.notEqual(one.at(-1), two[0]);
  kept.set('creature-forge-surprises', JSON.stringify(SURPRISES.slice(1))); assert.equal(surprise(store), SURPRISES[0]); kept.set('creature-forge-surprises', '{broken'); assert(SURPRISES.includes(surprise(store)));
  const shut = { getItem() { throw new Error('shut'); }, setItem() { throw new Error('shut'); } }; for (let i = 0; i < 120; i++) assert(SURPRISES.includes(surprise(shut)));
  const full = { getItem: () => JSON.stringify(SURPRISES.slice(0, 50)), setItem() { throw new Error('full'); } }; surprise(store); assert.equal(new Set(Array.from({ length: 50 }, () => surprise(full))).size, 50, 'a full store: remembered until the page closes');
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
