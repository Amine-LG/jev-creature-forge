// Every outfit on a small, mixed share of all bodies: built, jointed, walked and danced. All of them: npm run test:outfits (about an hour of computing).
import test from 'node:test'; import assert from 'node:assert/strict'; import { execFileSync, spawnSync } from 'node:child_process'; import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path';
import { hang } from '../static/forge3d/drape.js';
const root = new URL('../', import.meta.url), own = new URL('.venv/bin/python', root).pathname, python = process.env.FORGE_PYTHON || (existsSync(own) ? own : 'python3'), all = process.argv.includes('--all');
test('every outfit goes on every kind of body', () => {
  const plans = join(mkdtempSync(join(tmpdir(), 'forge-outfits-')), 'plans.jsonl'); writeFileSync(plans, execFileSync(python, ['tests/outfit_plans.py'], { cwd: root, maxBuffer: 1 << 28 }));
  const r = spawnSync(process.execPath, ['tools/test/outfits.mjs', plans, '--share', all ? '0/1' : '7/140'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 }); assert.equal(r.status, 0, (r.stdout + r.stderr).slice(-2000));
});
test('cloth that covers only one side of the body, as an apron does, hangs without a gap', () => {          // a waiter's apron on some bodies stopped the build
  const pos = Float32Array.from([-.1, 1, .2, .1, 1, .2, -.1, .5, .25, .1, .5, .25]), n = 4, piece = { pos, joints: new Uint16Array(n * 4), weights: new Float32Array(n * 4), drape: { id: 1, root: 0, waist: 1, centre: [0, 0], legs: [] } }, bones = [{ name: 'pelvis', parent: -1, head: [0, 1, 0], tail: [0, 1.1, 0] }];
  const D = hang([piece], bones); assert.equal(D.sides.length, 12); for (const b of bones) for (const v of [...b.head, ...b.tail]) assert(Number.isFinite(v)); for (let i = 0; i < n; i++) assert(Math.abs(piece.weights.slice(i * 4, i * 4 + 4).reduce((a, b) => a + b) - 1) < 1e-5);
});
