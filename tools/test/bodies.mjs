// node tools/test/bodies.mjs OUT name=creature.json ...: how far each creature reaches, with its bones, small enough to keep as a
// fixture. tests/frame.test.mjs checks with it that the camera cuts nothing off.
import { readFileSync, writeFileSync } from 'node:fs'; import { modelOf } from './shot.mjs'; import { corners } from '../../static/forge3d/frame.js'; import { joint } from '../../static/forge3d/motion.js';
const [out, ...list] = process.argv.slice(2), all = {}, round = (k, v) => ArrayBuffer.isView(v) ? [...v].map(x => +x.toFixed(4)) : typeof v === 'number' ? +v.toFixed(5) : v;
for (const item of list) { const [name, file] = item.split('='), d = JSON.parse(readFileSync(file)), ph = d.phenotype || d, m = await modelOf(ph), b = m.body; m.rig = { ...b.rig, legs: b.legs, arms: b.arms, chains: b.chains, upper: b.upper }; joint(m, { pairs: ph.parts?.wings?.pairs }); const c = corners(m); all[name] = JSON.parse(JSON.stringify({ unit: m.unit, box: m.box, bones: m.bones, rig: m.rig, manner: ph.manner, skin: { pos: c.pos, joints: c.joints, weights: c.weights } }, round)); console.log(name, c.pos.length / 3, 'corners'); }
writeFileSync(out, JSON.stringify(all));
