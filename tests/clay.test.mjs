// Parts modelled by code: every one is whole, and a leg whose knee lies as high as its hip still builds a body.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { grownParts } from '../static/forge3d/assembly/registry.js';
const credits = JSON.parse(readFileSync(new URL('../static/assets3d/credits.json', import.meta.url)));
test('every part made by code is finite, closed into triangles and listed as made by us', async () => {
  for (const [name, make] of Object.entries(grownParts)) {
    const p = await make({ name, load: async () => null }); assert.ok(p.pos.length > 300 && p.tri.length > 300, name); assert.ok(p.pos.every(Number.isFinite), name); for (let i = 0; i < p.count; i++) { let w = 0; for (let r = 0; r < 24; r++) w += p.regions[i * 24 + r]; assert.ok(w > .5, `${name}: corner ${i} has no region, so it stays without paint`); } assert.ok(credits.grown.includes(name), `${name} is not in credits.json`);
    if (/^leg_/.test(name) && !/insect|grasshopper|stilt|prism|coral/.test(name)) assert.ok(Math.abs(p.bones[0].head[1] - p.bones[0].tail[1]) > .004, `${name}: hip and knee are level, so the leg cannot be made longer`);
  }
});
test('each arm of a starfish hangs together, joint by joint', async () => {
  const { readFileSync: read } = await import('node:fs'), { loadPart } = await import('../static/forge3d/assembly/library.js'), { assemble } = await import('../static/forge3d/assembly/assemble.js');
  const b = await assemble({ unit: .75, trunk: { part: 'trunk_starfish', length: 1, width: 1, depth: 1, chest: 1, hips: 1, arch: 0, pitch: 0, neck: { length: 1, girth: 1, pitch: 0 } }, heads: [{ part: 'head_starfish', size: 1, axes: {} }], limbs: [], eyes: { count: 0, size: 1, disc: 0, forward: 0 }, back: [], stand: .05 }, n => loadPart(n, async n => read(new URL(`../static/assets3d/lite/${n}.glb`, import.meta.url))), .46), name = i => b.bones[i]?.name;
  for (let n = 0; n < 5; n++) for (let i = 1; i < 4; i++) assert.equal(name(b.bones.find(q => q.name === `ray#${n}.${i}`).parent), `ray#${n}.${i - 1}`);
});
test('every dinosaur keeps its head, on the small picture and on the fine one', async () => {
  const { loadPart } = await import('../static/forge3d/assembly/library.js'), { assemble } = await import('../static/forge3d/assembly/assemble.js'), rows = JSON.parse(readFileSync(new URL('../library/measures/dinosaurs.json', import.meta.url)));
  for (const r of rows) for (const detail of [.46, 1]) {
    const legs = (r.at ? [[r.legs[0], 0]] : [[r.legs[1], 1], [r.legs[0], 0]]).map(([part, at]) => ({ part, at, role: 'leg', length: r.short || 1, thick: 1, foot: 1, splay: 0, spread: 1, owner: 0 })), arms = r.arms ? [{ part: r.arms, at: 1, role: 'arm', length: 1, thick: 1, foot: 1, spread: 1 }] : [];
    const b = await assemble({ unit: .75, trunk: { part: `trunk_${r.kind}`, length: 1, width: 1, depth: 1, chest: 1, hips: 1, arch: 0, pitch: 0, neck: { length: 1, girth: 1, pitch: 0 } }, heads: [{ part: `head_${r.kind}`, size: 1, axes: {} }], limbs: [...legs, ...arms], eyes: { count: 2, size: 1, disc: 0, forward: 0 }, back: [], ...(r.tail && { tail: { ...r.tail } }) }, n => loadPart(n, async n => readFileSync(new URL(`../static/assets3d/lite/${n}.glb`, import.meta.url))), detail);
    const head = b.bones.findIndex(q => q.name === 'head'); let skin = 0; for (let i = 0; i < b.joints.length; i++) if (b.joints[i] === head) skin += b.weights[i]; assert.ok(skin > 400, `${r.id} at ${detail}: ${Math.round(skin)} corners on its head`);
  }
});
