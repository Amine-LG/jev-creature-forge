// What a robot borrows from animals: legs, hands, tails and wings (static/forge3d/machine/beast.js).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { machine } from '../static/forge3d/machine/plate.js'; import { Motion, joint, pose } from '../static/forge3d/motion.js';
import { balance, carry } from '../static/forge3d/machine/ride.js';
const slots = JSON.parse(readFileSync(new URL('../library/machines.json', import.meta.url))), manner = { energy: .8, pride: .7, nerves: .1, weight: .25, grace: .5, menace: 0, play: .6 };
const made = chosen => { const plan = { unit: .75, machine: { kind: 'robot' }, heads: [], limbs: [], back: [] }; for (const [slot, option] of Object.entries(chosen)) Object.assign(plan.machine, slots.find(s => s.id === slot).options[option].set); const p = { seed: 7, height_m: .6, plan, manner, plate: {} }; return Object.assign(joint(machine(p, { detail: .1 })), { manner, phenotype: p }); };
const run = (mo, seconds, each = () => {}) => { for (let i = 0; i < seconds * 60; i++) { mo.update(1 / 60); each(mo); } return mo; }, posed = m => { const n = m.skin.pos.length / 3; return { P: new Float32Array(n * 3), N: new Float32Array(n * 3), n }; };

test('it walks and dances on two, four, six or eight legs of an animal: every foot stays where it was set down, and nothing goes under the ground', () => {
  for (const [ride, legs, gait] of [['two_hooves', 2, 'walk2'], ['two_paws', 2, 'walk2'], ['four_hooves', 4, 'walk4'], ['four_paws', 4, 'walk4'], ['six_legs', 6, 'tripod'], ['eight_legs', 8, 'tetrapod'], ['tentacles', 8, 'tetrapod'], ['two_claws', 2, 'walk2'], ['two_webbed_feet', 2, 'walk2']]) for (const stature of legs === 4 ? ['toy', 'lanky'] : ['toy']) {
    const m = made({ stature, ride, tail: 'scorpion_sting', fingers: 'pincers' }), { P, N, n } = posed(m); assert.equal(m.rig.legs.length, legs); for (const [act, to] of [['rest'], ['walk'], ['dance', { style: 'robot', seed: 3 }]]) { const mo = new Motion(m); mo.play(act, to); if (act === 'walk') assert.ok(mo.pace.name === gait || gait === 'walk4' && mo.pace.name === 'trot', mo.pace.name); let i = 0; run(mo, 2, () => { if (i++ % 12) return; pose(m.skin, mo.M, P, N); let low = 9; for (let j = 0; j < n; j++) low = Math.min(low, P[j * 3 + 1]); assert.ok(low > -.004 && (act === 'dance' || low < .02), `${ride} ${stature} ${act} ${low}`); }); if (act === 'walk') assert.ok(mo.travel > .1); } }
});
test('a sting is carried over the head and never goes into it, not in a dance either', () => {
  for (const [stature, ride] of [['toy', 'legs'], ['heavy', 'legs'], ['toy', 'four_hooves']]) { const m = made({ stature, ride, tail: 'scorpion_sting' }); for (const [act, to] of [['walk'], ['dance', { style: 'robot', seed: 3 }], ['dance', { style: 'chaotic', seed: 3 }]]) { const b = m.bones.findIndex(x => x.name === 'head'), { at, half } = m.rig.gear.skull, mo = new Motion(m); mo.play(act, to); let least = 9; run(mo, 3, () => { for (const t of m.rig.sting) { const M = mo.M, e = m.bones[t].tail, p = [0, 1, 2].map(r => M[t * 12 + r * 4] * e[0] + M[t * 12 + r * 4 + 1] * e[1] + M[t * 12 + r * 4 + 2] * e[2] + M[t * 12 + r * 4 + 3]), v = [0, 1, 2].map(i => p[i] - M[b * 12 + i * 4 + 3]), q = [0, 1, 2].map(c => v[0] * M[b * 12 + c] + v[1] * M[b * 12 + 4 + c] + v[2] * M[b * 12 + 8 + c]); least = Math.min(least, q.reduce((s, x, i) => s + Math.abs((x - at[i]) / half[i]) ** 4, 0) ** .25); } }); assert.ok(least > 1, `${stature} ${ride} ${act} ${to?.style} ${least}`); } }
});
test('pincers open and close, wings beat', () => {
  const m = made({ fingers: 'pincers', pack: 'metal_wings' }), mo = new Motion(m), tip = b => { const M = mo.M, e = m.bones[b].tail; return [0, 1, 2].map(r => M[b * 12 + r * 4] * e[0] + M[b * 12 + r * 4 + 1] * e[1] + M[b * 12 + r * 4 + 2] * e[2] + M[b * 12 + r * 4 + 3]); }, g = m.rig.gear, gap = () => { const [a, c] = [g.fingers.L.fingers[0][0], g.fingers.L.thumb[0]].map(tip); return Math.hypot(...a.map((v, i) => v - c[i])); };
  mo.hands = { L: { curl: 0, thumb: 0 } }; run(mo, 1); const open = gap(); mo.hands = { L: { curl: 1, thumb: 1 } }; run(mo, 1); assert.ok(gap() < open - .005, `${open} ${gap()}`); assert.equal(g.vanes.length, 2); mo.play('dance', { style: 'robot', seed: 3 }); run(mo, 1); let lo = 9, hi = -9; run(mo, 2, () => { const l = mo.L[g.vanes[0].bone]; lo = Math.min(lo, l[2]); hi = Math.max(hi, l[2]); }); assert.ok(hi - lo > .15, `${hi - lo}`);
});
test('the tail of an animal wags and stays above the ground', () => { for (const o of ['fall_of_strands', 'slim_curl', 'heavy_ridge', 'fish_fin', 'spiked_ball', 'ship_screw']) { const m = made({ tail: o, pack: 'nothing_there' }), { P, N, n } = posed(m), on = new Set(m.rig.chains[0].bones); if (m.rig.gear.screw !== undefined) on.add(m.rig.gear.screw); const end = [...on].at(-1); assert.ok(on.size > 2, o); for (const [act, to] of [['rest'], ['walk'], ['dance', { style: 'robot', seed: 3 }]]) { const mo = new Motion(m); mo.play(act, to); let i = 0, a = 9, b = -9; run(mo, 4, () => { const x = mo.P[end][0]; a = Math.min(a, x); b = Math.max(b, x); if (i++ % 6) return; pose(m.skin, mo.M, P, N); let low = 9; for (let j = 0; j < n; j++) if (on.has(m.skin.joints[j * 4])) low = Math.min(low, P[j * 3 + 1]); assert.ok(low > -.004, `${o} ${act} ${low}`); }); assert.ok(b - a > .001, `${o} ${act}`); } } });

test('what a robot wears belongs to the part of it that stands up', () => {
  const plan = { unit: .75, machine: { kind: 'robot' }, heads: [], limbs: [], back: [] }; Object.assign(plan.machine, slots.find(s => s.id === 'ride').options.four_hooves.set);
  const p = { seed: 7, height_m: .6, plan, manner, plate: {}, worn: [{ shape: 'scarf', at: 'neck', color: [.6, .1, .1] }] }, m = machine(p, { detail: .1 }), scarf = m.extras.find(e => e.part === 'neck'), z = m.bones.find(b => b.name === 'neck1.up').head, mid = [0, 1, 2].map(a => { let s = 0; for (let i = a; i < scarf.pos.length; i += 3) s += scarf.pos[i]; return s / (scarf.pos.length / 3); });
  assert.ok(Math.abs(mid[1] - z[1]) < .14 * m.height && Math.abs(mid[2] - z[2]) < .12 * m.height, `${mid} ${z}`);
});

test('four legs, a sting and wings are in the download, and its loops close', async () => {
  const { toGLB } = await import('../static/forge3d/glb.js'), { parse } = await import('./tiny-model.mjs'), { loops } = await import('../static/forge3d/motion.js'), book = JSON.parse(readFileSync(new URL('../static/assets3d/credits.json', import.meta.url)));
  const m = made({ ride: 'four_hooves', tail: 'scorpion_sting', pack: 'metal_wings', fingers: 'hooves' }), doc = parse(await (await toGLB(m, m.phenotype, { title: 'Robot', book })).arrayBuffer()), J = doc.json || doc;
  for (const name of ['tail.0', 'vane.L', 'chest.up']) assert.ok(J.nodes.some(x => x.name === name), name); assert.ok(J.animations.length > 2);
  for (const clip of loops(m, manner)) for (const b of m.rig.legs.flatMap(l => l.bones)) if (clip.turns[b]) { const [a, z] = [clip.turns[b][0], clip.turns[b].at(-1)], off = 2 * Math.acos(Math.min(1, Math.abs(a.reduce((s, v, i) => s + v * z[i], 0)))); assert.ok(off < .06, `${clip.name} ${m.bones[b].name} ${off}`); }
});

// --- faces, crowns, chests, backs and tails (more.js), tracks and wheels (ride.js) ---
const lowest = (m, mo, { P, N, n }) => { pose(m.skin, mo.M, P, N); let low = 9; for (let j = 0; j < n; j++) low = Math.min(low, P[j * 3 + 1]); return low; }, ACTS = [['rest'], ['walk'], ['walk', { run: 1 }], ['dance', { style: 'robot', seed: 3 }]];
for (const s of slots) test(`every piece can be drawn, stands on the floor and leaves its lights in its face: ${s.id}`, () => { for (const [o, e] of Object.entries(s.options)) if (e.set) { const m = made({ [s.id]: o }), room = posed(m), mo = new Motion(m); assert.ok(m.extras.some(x => x.live), `${s.id} ${o}`); mo.play('rest'); run(mo, .5); assert.ok(lowest(m, mo, room) > -.004, `${s.id} ${o} ${lowest(m, mo, room)}`); } });
test('tracks and four wheels stay on the ground and turn as far as it goes', () => {
  for (const [o, many] of [['tracks', 6], ['four_wheels', 4]]) {
    const m = made({ ride: o, stature: 'grown' }), g = m.rig.gear.ride, room = posed(m); assert.equal(g.wheels.length, many); for (const w of g.wheels) assert.ok(w.r > 0 && m.bones[w.bone].name.startsWith('wheel'));
    if (g.track) assert.ok(Math.abs(g.track.round - m.bones[g.base].head[1]) < 1e-6); for (const [act, to] of ACTS) { const mo = new Motion(m); mo.play(act, to); let i = 0; run(mo, 4, () => { if (i++ % 8) return; const low = lowest(m, mo, room); assert.ok(low > -.004 && low < .012, `${o} ${act} ${low}`); }); if (act === 'walk') assert.ok(mo.travel > .1); }
    const mo = new Motion(m); mo.play('walk'); run(mo, 3); const a = mo.riding.roll, far = mo.travel; run(mo, 2); assert.ok(Math.abs(mo.riding.roll - a - (mo.travel - far)) < .02, `${o} ${mo.riding.roll - a} ${mo.travel - far}`);
  }
});
test('the two sides roll opposite ways in a turn on the spot', () => {
  for (const ride of ['tracks', 'four_wheels']) {
    const m = made({ ride }), mo = new Motion(m), g = mo.gear.ride, root = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, air: 0 };
    mo.play('rest'); mo.update(0); mo.yaw = .1; balance(mo, root, 1 / 60, 0, 0); carry(mo, root);
    for (const { bone, r } of g.wheels) assert.ok(Math.abs(2 * Math.asin(mo.R[bone][0]) * r + mo.H[bone][0] * mo.yaw) < 1e-6);
    for (const { bone, i } of g.track?.list || []) if (i === 2) assert.ok(Math.abs(mo.P[bone][2] - mo.P[g.base][2] - mo.H[bone][2] - mo.H[bone][0] * mo.yaw) < 1e-6);
  }
});
test('long fingers clear the tracks as the car starts', () => {
  const m = made({ ride: 'tracks', stature: 'gorilla' }), mo = new Motion(m), { P, N, n } = posed(m), g = mo.gear.ride;
  mo.play('walk', { run: 1 }); run(mo, 20 / 60); pose(m.skin, mo.M, P, N);
  const outside = Math.abs(mo.H[g.wheels[0].bone][0]) + g.track.round * .87;
  for (let i = 0; i < n; i++) if (m.bones[m.skin.joints[4 * i]].name.startsWith('finger') && P[i * 3 + 1] < 2 * g.track.round) assert.ok(Math.abs(P[i * 3] - mo.P[g.base][0]) > outside);
});
test('blades turn on its head and behind it', () => { for (const [slot, o, gear] of [['crown', 'propeller', 'rotor'], ['tail', 'ship_screw', 'screw']]) { const m = made({ [slot]: o, pack: 'nothing_there' }), b = m.rig.gear[gear], mo = new Motion(m); mo.play('rest'); run(mo, .5); const was = [...mo.R[b]]; run(mo, .3); assert.ok(mo.R[b].some((v, i) => Math.abs(v - was[i]) > .05), o); } });
test('the loops of tracks, wheels and blades close in the download', async () => {
  const { loops } = await import('../static/forge3d/motion.js'); for (const chosen of [{ ride: 'tracks' }, { ride: 'four_wheels' }, { crown: 'propeller', tail: 'ship_screw', pack: 'nothing_there' }]) { const m = made(chosen), g = m.rig.gear, looked = [...(g.ride?.track?.list || []).map(x => [x.bone, 0]), ...(g.ride?.wheels || []).map(x => [x.bone, 5]), ...[g.rotor, g.screw].filter(x => x !== undefined).map(x => [x, 3])];
    for (const clip of loops(m, manner)) for (const [b, same] of looked) { const [p, q] = [clip.turns[b][0], clip.turns[b].at(-1)], turn = 2 * Math.acos(Math.min(1, Math.abs(p.reduce((s, v, i) => s + v * q[i], 0)))), step = same ? 2 * Math.PI / same : Math.PI; assert.ok(Math.abs(turn / step - Math.round(turn / step)) * step < .12 || !same, `${JSON.stringify(chosen)} ${clip.name} ${turn}`); } }
});
