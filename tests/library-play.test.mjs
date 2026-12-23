// The entries of the library that are about playing (movements, dances, voices, habitats): every one is known to the code that shows it, and no two are the same to see or to hear.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Motion, mannerOf } from '../static/forge3d/motion.js'; import { STYLES } from '../static/forge3d/score.js'; import { PLACES } from '../static/forge3d/habitat.js'; import { KINDS, VOICES, voiceOf } from '../static/sound/voice.js';
const read = name => JSON.parse(readFileSync(new URL(`../library/${name}.json`, import.meta.url))), BODIES = JSON.parse(readFileSync(new URL('./fixtures/bodies.json', import.meta.url)));
const modelOf = name => { const b = structuredClone(BODIES[name]), s = b.skin; b.skin = { pos: new Float32Array(s.pos), joints: new Uint16Array(s.joints), weights: new Float32Array(s.weights) }; return { ...b, extras: [], phenotype: { height_m: 1 } }; };

test('every entry says what it looks like, what it is good for and what it suggests', () => {
  for (const file of ['movements', 'dances', 'voices', 'habitats']) { const rows = read(file); for (const key of ['id', 'looks']) assert.equal(new Set(rows.map(r => r[key])).size, rows.length, `${file}: two entries share ${key}`); for (const r of rows) { assert.ok(r.looks.length > 30 && r.good_for.length && r.suggests.length >= 3 && r.suggests.length <= 5, `${file}/${r.id}`); } }
});
test('what an entry builds is known to the code that shows it, and nothing the code can show is missing', () => {
  assert.deepEqual(read('dances').map(r => r.build.manner.dance).sort(), [...STYLES].sort()); assert.deepEqual(read('habitats').map(r => r.build.habitat).sort(), [...PLACES].sort());
  const said = read('voices').map(r => r.build.manner.voice); for (const v of said) assert.ok(VOICES.includes(v) || KINDS.includes(v.kind), JSON.stringify(v)); for (const v of VOICES) assert.ok(said.includes(v), v);
  const known = Object.keys(mannerOf({})); for (const r of read('movements')) for (const [k, v] of Object.entries(r.build.manner)) assert.ok(known.includes(k) && v >= 0 && v <= 1, `${r.id} ${k}`);
});
test('every voice sounds different on the same creature, and a new one can come as data alone', () => {
  const as = voice => { const { kind, pitch, chime, said } = voiceOf({ height_m: 1, cover: 'fur', manner: { voice } }); return JSON.stringify([kind, Math.round(pitch), chime, said]); };
  // What it is made of never swallows the choice: on glass and on stone they all differ too.
  for (const cover of ['fur', 'glass', 'stone', 'chitin', 'feathers']) { const all = read('voices').map(r => { const { kind, pitch, chime } = voiceOf({ height_m: 1, cover, looks: { all: { material: cover } }, manner: { voice: r.build.manner.voice } }); return `${kind} ${Math.round(pitch)} ${chime}`; }); assert.equal(new Set(all).size, all.length, cover); }
  const own = voiceOf({ height_m: 1, manner: { voice: { kind: 'throat', near: 900, long: .4 } } }); assert.equal(own.said.near, 900); assert.notEqual(own.pitch, voiceOf({ height_m: 1 }).pitch); for (const odd of ['yodel', {}, null, 7, { kind: 'constructor' }]) assert.equal(as(odd), as(undefined));
});
test('two movements never look the same on a body with legs: another posture, another tempo or both', () => {
  for (const name of ['human', 'giraffe', 'spider']) { const got = read('movements').map(r => { const mo = new Motion(modelOf(name), { weight: .45, ...r.build.manner }), sum = mo.H.map(() => [0, 0, 0]); mo.play('walk'); for (let i = 0; i < 240; i++) { mo.update(1 / 30); if (i >= 60) mo.P.forEach((p, k) => p.forEach((v, a) => { sum[k][a] += v / 180 / mo.U; })); } return { id: r.id, sum, cycle: mo.pace.cycle }; });
    got.forEach((a, i) => got.slice(i + 1).forEach(b => { const pose = Math.max(...a.sum.map((p, k) => Math.hypot(...p.map((v, j) => v - b.sum[k][j])))), tempo = Math.abs(Math.log(a.cycle / b.cycle)); assert.ok(pose + tempo > .08, `${name}: ${a.id} and ${b.id} ${pose.toFixed(3)} ${tempo.toFixed(3)}`); })); }
});
