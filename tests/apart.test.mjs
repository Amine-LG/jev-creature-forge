// An elbow that rests on a knee stays an elbow: no skin runs from a front leg to a hind one, or a web hangs between them when the arm goes up.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { built } from '../tools/test/floor.mjs';
test("a gorilla's arms do not grow together with its knees", async () => {
  const ph = JSON.parse(await readFile(new URL('./fixtures/elephant_gorilla.json', import.meta.url))), webs = async apart => {
    const m = await built({ ...ph, plan: { ...ph.plan, apart } }, .3), kind = m.body.bones.map(b => b.name).map(n => /#0\./.test(n) ? 1 : /#1\./.test(n) ? 2 : 0), W = m.body.weights, J = m.body.joints, of = i => { const s = [0, 0, 0]; for (let j = 0; j < 4; j++) s[kind[J[i * 4 + j]]] += W[i * 4 + j]; return s; };
    let n = 0; for (let t = 0; t < m.body.tri.length; t += 3) for (let k = 0; k < 3; k++) { const a = of(m.body.tri[t + k]), b = of(m.body.tri[t + (k + 1) % 3]); if (a[1] > .3 && b[2] > .3) n++; } return [n];
  };
  const [n] = await webs(1), [before] = await webs(0); assert.ok(before > 0, 'without the rule there is no web either, so this test says nothing'); assert.equal(n, 0);
});
