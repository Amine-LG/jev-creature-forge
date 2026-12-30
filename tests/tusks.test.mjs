// Tusks and teeth stay ivory where the skins of two animals become one.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { built } from '../tools/test/floor.mjs';
test('an elephant head on a gorilla keeps its ivory tusks', async () => {
  const ph = JSON.parse(await readFile(new URL('./fixtures/elephant_gorilla.json', import.meta.url))), m = await built(ph); let ivory = 0; for (const g of m.body.grown) if (g === 4) ivory++; assert.ok(ivory > 40, `${ivory} points of ivory`);
});
