// The place is rigid and the creature goes through it: whatever stands there keeps its distances, whoever looks and from wherever the creature is.
import test from 'node:test'; import assert from 'node:assert/strict';
import { HOME, placeAt, toOwn, toWorld } from '../static/forge3d/path.js'; import { PLACES, props } from '../static/forge3d/habitat.js';
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), ROUND = 1 / placeAt(1, 1).yaw;
test('a prop and a point of the ground keep their distance while the creature walks', () => { const tree = [4.2, 0, -3], stone = [1.1, 0, 2.4], d = far(tree, stone); for (let t = 0; t < 40; t += .37) { const p = placeAt(t, 1.3), a = toOwn(p, tree), b = toOwn(p, stone); assert.ok(Math.abs(far(a, b) - d) < 1e-9); assert.ok(far(toWorld(p, a), tree) < 1e-9); } });
test('the way is continuous, as long as what was walked, and leads forward', () => {
  assert.deepEqual(placeAt(0, 2), HOME); let last = placeAt(0, 1.3); for (let t = .01; t < 60; t += .01) { const p = placeAt(t, 1.3), v = [p.x - last.x, 0, p.z - last.z]; assert.ok(Math.abs(Math.hypot(...v) - .01) < 1e-6, 'a jump or a slide'); assert.ok(Math.abs(p.yaw - last.yaw) < .01); const own = toOwn(p, v, 0); assert.ok(own[2] > .00999 && Math.abs(own[0]) < 1e-4, 'it goes sideways'); last = p; }
});
test('nothing stands on the way of the creature, and every visit finds the same place', () => { for (const name of PLACES) { const list = props(name); for (const o of list) assert.ok(Math.abs(Math.hypot(o.x - ROUND, o.z) - ROUND) > .85, `${name}: something stands on the way`); assert.deepEqual(props(name).map(o => [o.x, o.z, o.s]), list.map(o => [o.x, o.z, o.s])); if (name !== 'studio') assert.ok(list.length > 30, `${name} is empty`); } });
