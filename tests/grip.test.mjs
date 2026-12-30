// Whoever holds something closes the hand round it; saved creatures keep the open hand they had.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'fs';
import { modelOf } from '../tools/test/shot.mjs';
const person = JSON.parse(readFileSync(new URL('./fixtures/people.json', import.meta.url))).woman, cup = [{ id: 'cup', shape: 'cup', at: 'hand', color: [1, 1, 1], trim: [1, 1, 1] }];
const base = JSON.parse(readFileSync(new URL('./fixtures/tiger_owl.json', import.meta.url))), ph = more => ({ ...(base.phenotype || base), second: null, looks: undefined, plan: person, parts: {}, worn: cup, cover: 'skin', ...more });
test('the fingers close round a cup, and only on new creatures', async () => {
  const [now, before, empty] = await Promise.all([ph({ fine: 1 }), ph({}), ph({ fine: 1, worn: [] })].map(p => modelOf(p, { size: 256, detail: 1 })));
  assert.ok(now.body.grips && !before.body.grips && !empty.body.grips);
  const [bone, g] = Object.entries(now.body.grips)[0], far = m => { let r = 0; for (let i = 0; i < m.body.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (m.body.joints[i * 4 + j] === +bone) w += m.body.weights[i * 4 + j]; if (w > .99) r = Math.max(r, [0, 1, 2].reduce((s, k) => s + (m.body.pos[i * 3 + k] - m.body.bones[bone].head[k]) * (m.body.bones[bone].tail[k] - m.body.bones[bone].head[k]), 0) * 25); } return r; };
  assert.ok(far(now) < .85 * far(empty), `${far(now)} ${far(empty)}`);
  const mug = now.extras.find(e => e.name === 'worn_cup').pos; let near = 9; for (let i = 0; i < mug.length; i += 3) near = Math.min(near, Math.hypot(mug[i] - g.at[0], mug[i + 1] - g.at[1], mug[i + 2] - g.at[2])); assert.ok(near < .012, `the handle is ${near} from the fist`);
});
