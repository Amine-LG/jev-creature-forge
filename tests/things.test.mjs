// Things that come to life: the figure inside does not show, a hat has an ordinary size, and the eyes stand on the front.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { built } from '../tools/test/floor.mjs';
const PH = JSON.parse(await readFile(new URL('./fixtures/things.json', import.meta.url)));
for (const [name, ph] of Object.entries(PH)) test(name, async () => {
  const m = await built(ph), U = m.height, eyes = m.eyes; assert.equal(eyes.length, 2); for (const e of eyes) assert.ok(e.dir[2] > .5 && Math.abs(e.at[0]) < .3 * U, 'eyes on its front'); assert.ok(m.skin.pos.every(Number.isFinite));
  const hats = m.extras.filter(e => /hat|crown|band|puff/.test(e.name || '')); if (/wears/.test(name)) { assert.ok(hats.length); for (const h of hats) { let lo = 9e9, hi = -9e9; for (let i = 0; i < h.pos.length; i += 3) { lo = Math.min(lo, h.pos[i]); hi = Math.max(hi, h.pos[i]); } assert.ok(hi - lo < .62 * U, `a hat ${((hi - lo) / U).toFixed(2)} wide`); } }
});
