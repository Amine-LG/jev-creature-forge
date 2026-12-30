import test from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { assemble } from '../static/forge3d/assembly/assemble.js'; import { loadPart } from '../static/forge3d/assembly/library.js';
// Heads that move their whole face: the jaw opens with its teeth, and lids slant the way the feeling asks for.
const lite = n => loadPart(n, async n => readFile(new URL(`../static/assets3d/lite/${n}.glb`, import.meta.url))), rows = JSON.parse(await readFile(new URL('../library/measures/figures.json', import.meta.url))).filter(r => r.head?.acts);
const need = { length: 1, width: 1, depth: 1, chest: 1, hips: 1, arch: 0, pitch: 0, neck: { length: 1, girth: 1, pitch: 0 } }, plan = (kind, eyes = {}) => ({ unit: .75, trunk: { part: `trunk_${kind}`, ...need }, limbs: ['hind', 'fore'].map((p, at) => ({ part: `${p}_${kind}`, at, role: 'leg', length: 1, thick: 1, foot: 1, splay: 0, spread: 1 })), heads: [{ part: `head_${kind}`, size: 1 }], eyes: { count: 2, size: 1, ...eyes }, back: [] });
test('every head that acts can open its jaw, smile, sulk and snarl, and its lower teeth go with the jaw', async () => {
  assert.ok(rows.length > 2); for (const r of rows) { const p = await lite(r.head.part); for (const k of ['jaw', 'smile', 'sulk', 'snarl']) assert.ok(p.deltas[k], `${r.head.part} cannot ${k}`);
    let up = 0, down = 0; for (let i = 0; i < p.count; i++) if (p.claw[i] < -.6) p.deltas.jaw[i * 3 + 1] < -1e-3 ? down++ : up++; assert.ok(up > 20 && down > 20, `${r.head.part}: teeth above ${up}, below ${down}`); }
});
test('an angry lid is low at the nose and high outside, a sad one the other way, also where the eyes look sideways', async () => {
  for (const kind of ['cat', 'canine', 'equine']) { const inner = async slant => { const m = await assemble(plan(kind, { slant, open: .8 }), lite, .08), e = m.eyes[0], s = e.at[0] < 0 ? -1 : 1, near = [0, 0]; const at0 = await assemble(plan(kind, { open: .8 }), lite, .08); let n = [0, 0];
      const P = m.pos || m.skin.pos, Q = at0.pos || at0.skin.pos; for (let i = 0; i < P.length; i += 3) { const x = (Q[i] - e.at[0]) * s / e.r, y = (Q[i + 1] - e.at[1]) / e.r, d = Math.hypot(Q[i] - e.at[0], Q[i + 1] - e.at[1], Q[i + 2] - e.at[2]) / e.r; if (d > 1.25 || y < .1) continue; const k = kind === 'cat' ? (x > .2 ? 1 : x < -.2 ? 0 : -1) : ((Q[i + 2] - e.at[2]) / e.r < -.2 ? 1 : (Q[i + 2] - e.at[2]) / e.r > .2 ? 0 : -1); if (k < 0) continue; near[k] += P[i + 1] - Q[i + 1]; n[k]++; } return near.map((v, k) => v / Math.max(1, n[k]) / e.r); };
    const [ai, ao] = await inner(.4), [si, so] = await inner(-.4); assert.ok(ao > ai, `${kind}: angry, the outer corner is the higher one (${ao} over ${ai})`); assert.ok(so < si, `${kind}: sad, the outer corner is the lower one`); }
});
test('a short muzzle opens its mouth like any other: the upper lip stays up', async () => {
  const { posed } = await import('../static/forge3d/assembly/pose.js'), I = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  for (const r of rows) { const p = await lite(r.head.part), at = axes => posed(p, p.bones.map(() => I), p.bones.map((_, i) => i), { axes }).pos, short = at({ muzzle_length: -.3 }), open = at({ muzzle_length: -.3, jaw: .7 }); let most = 0;
    for (let i = 0; i < p.count; i++) if (Math.hypot(p.deltas.jaw[i * 3], p.deltas.jaw[i * 3 + 1], p.deltas.jaw[i * 3 + 2]) < 1e-4) most = Math.max(most, Math.hypot(...[0, 1, 2].map(k => open[i * 3 + k] - short[i * 3 + k]))); assert.ok(most < .005 * p.height, `${r.head.part}: the upper lip moves ${most.toFixed(3)} with the jaw`); }
});
