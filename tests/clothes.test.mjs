// A person's shirt: round collar, half sleeves, a straight hem, and no shine. Scales are as large as the animal's own.
import test from 'node:test'; import assert from 'node:assert/strict';
import { TILE, shingle, woven } from '../static/forge3d/skin/coat.js';

test('cloth has a sewn border and never gets brighter than its colour', () => {
  for (let i = 0; i < 400; i++) { const c = [.2, .4, .1]; woven(c, i * .013, i * .007, i * .011, .001 + i * .0004); assert.ok(c.every(v => v > 0 && v < .46), String(c)); }
  const at = s => { const c = [.5, .5, .5]; woven(c, .1, .2, .3, s); return c[0]; }; assert.ok(at(.013) < .8 * at(.04), 'the seam is a dark line');
});
test('scales overlap: hardly any place between them stays bare', () => {
  let bare = 0; const n = 40; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { shingle(i * .17, 3.3, j * .17, [0, 0, 1], [1, 0, 0]); if (TILE[1] <= 0) bare++; assert.ok(TILE[3] >= 0 && TILE[3] <= 1); }
  assert.ok(bare / n / n < .12, `${(100 * bare / n / n).toFixed(1)}% bare`);
});
