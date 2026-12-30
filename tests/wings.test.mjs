// Wings somebody asked for can be seen, and they are large enough to carry the animal.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { loadPart } from '../static/forge3d/assembly/library.js'; import { assemble } from '../static/forge3d/assembly/assemble.js'; import { extras } from '../static/forge3d/skin/extras.js'; import { sideways } from '../static/forge3d/dance.js'; import { turned } from '../static/forge3d/motion.js';
const load = n => loadPart(n, async n => readFileSync(new URL(`../static/assets3d/lite/${n}.glb`, import.meta.url)));
const body = (kind, head, girth = 1) => ({ unit: 1, trunk: { part: `trunk_${kind}`, length: 1, width: girth, depth: girth, chest: 1, hips: 1, arch: 0, pitch: 0, neck: { length: 1, girth: 1, pitch: 0 } }, limbs: ['hind', 'fore'].map((p, i) => ({ part: `${p}_${kind}`, at: i, role: 'leg', length: 1, thick: 1, foot: 1, splay: 0, spread: 1 })), heads: [{ part: `head_${head}`, size: 1, axes: {} }], tail: { part: 'tail_canine', length: 1, thick: 1, lift: 0 }, eyes: { count: 2, size: 1, forward: 0 }, stand: 1, back: [] });
const range = (p, k) => { let lo = 1e9, hi = -1e9; for (let i = k; i < p.length; i += 3) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); } return [lo, hi]; }, wide = p => { const [a, b] = range(p, 0); return b - a; };
const KINDS = [{ kind: 'insect', shape: 'broad' }, { kind: 'bat' }, { kind: 'feathered' }], wear = (b, plan, W) => extras(b, { plan, parts: { wings: { scale: 1, main: [.6, .2, .05], ...W } } }).find(e => e.name === 'wings').pos;
test('the open span is at least 1.6 times the length of the body, on every kind of body', async () => {
  for (const [kind, head, girth] of [['bear', 'elephant', 1.4], ['bear', 'bear', 1.2], ['equine', 'equine', 1]]) { const plan = body(kind, head, girth), b = await assemble(plan, load, .2), bone = n => b.bones.find(x => x.name === n).head, long = 2.35 * Math.hypot(...bone('chest').map((v, k) => v - bone('pelvis')[k]));
    for (const W of KINDS) { const p = wear(b, plan, W), y = range(p, 1); assert.ok(wide(p) >= 1.6 * long, `${kind} ${W.kind}: ${(wide(p) / long).toFixed(2)}`); assert.ok(y[1] > bone('chest')[1] + .3 * long, `${kind} ${W.kind} rises above the back`); if (W.shape) assert.ok(y[1] - y[0] > .9 * b.height * .8, `${kind}: butterfly wings are nearly as high as the body`); } } });
test('great ears do not cover the root, and a wish for smaller wings still counts', async () => {
  const plan = body('bear', 'elephant', 1.4), b = await assemble(plan, load, .2), bare = { ...plan, heads: [{ ...plan.heads[0], ears: 0 }] }, front = q => range(wear(b, q, KINDS[2]), 2)[1]; assert.ok(front(plan) < front(bare) - .05);
  assert.ok(wide(wear(b, plan, { ...KINDS[2], scale: .6 })) < .7 * wide(wear(b, plan, KINDS[2]))); });
// On its back and on its head a dancer has its wings behind it. They used to follow the number of legs: an ape, upright on four, had them through its belly.
test('on its back a body has its wings flat along that back, however the back stands', () => {
  for (const [name, legs, hips] of [['a man', 2, [0, -1, 0]], ['an ape', 4, [0, -.9, -.44]], ['a tiger', 4, [0, 0, -1]]]) for (const side of [1, -1]) {
    const arm = [side * .4, .3, 0], blade = [side * .3, -.4, 0], mo = { U: 1, H: [hips, [0, 0, 0], [side * .1, 0, 0], [side * .5, .3, 0]], parent: [-1, 0, 1, 2], legs: Array(legs), bones: [] }, q = sideways(mo, { side, bones: [2, 3], blade }), l = Math.hypot(...hips), out = [0, -hips[2] / l, hips[1] / l], rise = v => turned(q, v).reduce((a, x, i) => a + x * out[i], 0) / .5;           // how far it stands out of the back
    assert.ok(Math.abs(rise(arm)) < .15, `${name}: the wing stands ${rise(arm).toFixed(2)} out of the back`); assert.ok(rise(blade) > .1 && rise(blade) < .35, `${name}: the blade goes ${rise(blade).toFixed(2)} out of the back`); assert.ok(turned(q, arm)[0] * side > .4, `${name}: the wing is not at its side`);
  }
});
