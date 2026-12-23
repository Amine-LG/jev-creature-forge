// What was decided can be seen: a few finished creatures, looked at from five sides by tools/test/seen.mjs.
// The same check runs over any saved creature: node tools/test/seen.mjs file.json ...
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { seen } from '../tools/test/seen.mjs';

const creature = name => JSON.parse(readFileSync(new URL(`fixtures/seen/${name}.json`, import.meta.url)));
for (const name of ['woman_on_a_lobster', 'wolf_without_a_head', 'seal_with_antlers']) test(`${name}: every eye, limb, tail and horn can be seen`, async () => {
  const r = await seen(creature(name)); assert.deepEqual(r.lost, []);
});

test('without a head there is no head, and the eyes are still seen', async () => {
  const r = await seen(creature('wolf_without_a_head')); assert.equal(r.have.heads, 0); assert.equal(r.have.eyes, 2); assert.equal(r.have.legs, 4);
});

test('a torso on a lobster stands on all of it: eight legs, its own arms and the claws, the tail', async () => {
  const r = await seen(creature('woman_on_a_lobster')); assert.equal(r.have.legs, 8); assert.equal(r.have.arms, 4); assert.equal(r.have.tails, 1);
});
