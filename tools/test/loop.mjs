// A walk is one endless movement: thirty seconds of it for every body of the library, and no joint ever jumps.
//   python tests/posture_plans.py > plans.jsonl; node tools/test/loop.mjs plans.jsonl [name ...]
// The first plan of every body (its name is the body's id) is laid out as the builder does and walked at thirty pictures a second.
import { readFileSync } from 'fs'; import { dirname, join } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), at = p => pathToFileURL(join(ROOT, p)).href;
const { layOut } = await import(at('tools/test/posture.mjs')), { Motion, joint } = await import(at('static/forge3d/motion.js'));
const [file, ...only] = process.argv.slice(2), rows = readFileSync(file, 'utf8').split('\n').filter(Boolean).map(JSON.parse), bodies = Object.keys(JSON.parse(readFileSync(join(ROOT, 'library/bodies.json'), 'utf8')).bodies ?? {});
const want = rows.filter(r => r.phenotype && !r.name.includes(' ') && (!only.length || only.includes(r.name)));
let bad = 0;
for (const { name, phenotype: ph } of want) {
  const body = await layOut(ph), lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (let i = 0; i < body.pos.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], body.pos[i]); hi[k] = Math.max(hi[k], body.pos[i]); }
  const model = { unit: body.unit, height: body.height, box: { min: lo, max: hi }, bones: body.bones, eyes: body.eyes, extras: [], phenotype: ph, skin: { pos: body.pos, joints: body.joints, weights: body.weights }, rig: { ...body.rig, legs: body.legs, arms: body.arms, chains: body.chains, upper: body.upper, float: ph.plan?.float } };
  joint(model, { pairs: ph.parts?.wings?.pairs });
  const mo = new Motion(model, ph.manner), U = mo.U, moved = []; mo.play('walk'); for (let i = 0; i < 90; i++) mo.update(1 / 30);
  let last = mo.P.map(p => [...p]);
  for (let f = 0; f < 900; f++) { mo.update(1 / 30); mo.P.forEach((p, k) => { (moved[k] ||= []).push(Math.hypot(p[0] - last[k][0], p[1] - last[k][1], p[2] - last[k][2]) / U); }); last = mo.P.map(p => [...p]); }
  // A jump: one picture in which a joint goes far further than it does in the busiest hundredth of the walk.
  let worst = { times: 0 };
  moved.forEach((list, k) => { const sorted = [...list].sort((a, b) => a - b), busy = sorted[Math.floor(sorted.length * .99)], most = sorted.at(-1), times = most / Math.max(busy, .004); if (most > .02 && times > worst.times) worst = { times, most, bone: model.bones[k].name, frame: list.indexOf(most) }; });
  const jumps = worst.times > 2; bad += jumps;
  console.log(`${jumps ? 'JUMP ' : 'ok   '}${name.padEnd(18)} worst ${worst.bone ?? '-'} ${worst.most ? `${worst.most.toFixed(3)} of its height in one picture, ${worst.times.toFixed(1)} times its busiest (picture ${worst.frame})` : 'nothing moves fast'}`);
}
console.log(`${want.length} bodies walked thirty seconds, ${bad} with a jump.`); process.exitCode = bad ? 1 : 0;
