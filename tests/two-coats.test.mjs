// Where the coats of two animals meet, the pattern of the first is drawn on the colour of each hair itself. Taken from the first coat alone, a tiger's pale patches turned the white hairs of an owl blue.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { modelOf } from '../tools/test/shot.mjs';
test('no hair is brighter than white where two coats meet', async () => {
  const m = await modelOf(JSON.parse(await readFile(new URL('./fixtures/tiger_owl.json', import.meta.url))), { size: 512, detail: .4 }); let most = 0; for (const v of m.hair.color) most = Math.max(most, v); assert.ok(m.hair.color.length > 9000); assert.ok(most <= 1.1, String(most));
});
