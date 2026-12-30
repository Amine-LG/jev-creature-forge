// Does anything go through the ground? Builds creatures as the page does, lets them rest and walk, and looks for the lowest place of the body and of what hangs on it.
//   node tools/test/floor.mjs                        the ready-made creatures
//   node tools/test/floor.mjs plans.jsonl [0/3]      one {name, phenotype} per line (tests/posture_plans.py), or a share of them; prints every one that sinks
import { readFileSync } from 'fs'; import { dirname, join } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), at = p => pathToFileURL(join(ROOT, p)).href;
const { modelOf } = await import(at('tools/test/shot.mjs')), { Motion, joint, loops, pose } = await import(at('static/forge3d/motion.js'));
export const DEEP = .015;                                     // of its own height: what grass, fur and a soft sole hide

export async function built(ph, detail = .3) {
  const m = await modelOf(ph, { size: 512, detail }), b = m.body, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const p of [m.skin.pos, ...m.extras.map(e => e.pos)]) for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; }
  return joint({ ...m, box: { min: lo, max: hi }, manner: ph.manner, phenotype: ph, rig: { ...b.rig, legs: b.legs, arms: b.arms, chains: b.chains, upper: b.upper, float: ph.plan?.float } }, { pairs: ph.parts?.wings?.pairs });
}
// The lowest corner of everything under the matrices M, below the ground: [how deep, which bone, of what].
export function lowest(model, M, ground) {
  let deep = 0, bone = '', of = ''; for (const s of [{ ...model.skin, name: 'skin' }, ...model.extras]) { if (!s.joints || /shadow|bubble|spark|mist|breath/.test(s.name || '')) continue; const out = new Float32Array(s.pos.length); pose(s, M, out); for (let i = 1; i < out.length; i += 3) if (ground - out[i] > deep) { deep = ground - out[i]; const v = (i - 1) / 3 * 4; let b = v; for (let k = v + 1; k < v + 4; k++) if (s.weights[k] > s.weights[b]) b = k; bone = model.bones[s.joints[b]]?.name; of = s.name; } } return [deep, bone, of];
}
// Rest and walk, as the page shows them and as they are in the download. In parts of the creature's height.
export function sinks(model, manner) {
  const tall = model.height || model.box.max[1] - model.box.min[1] || 1, worst = {}, note = (how, [d, bone, of]) => { if (d / tall > (worst[how]?.deep ?? 0)) worst[how] = { deep: d / tall, bone, of }; };
  for (const mode of ['rest', 'walk']) { const mo = new Motion(model, manner); mo.play(mode); for (let i = 0; i < 150; i++) { mo.update(1 / 20); if (i % 10 === 9) note(mode, lowest(model, mo.M, mo.ground)); } }
  return worst;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, share = '0/1'] = process.argv.slice(2), [k, n] = share.split('/').map(Number), dir = join(ROOT, 'static/gallery');
  const rows = file ? readFileSync(file, 'utf8').trim().split('\n').map(l => JSON.parse(l)) : JSON.parse(readFileSync(join(dir, 'index.json'))).map(c => ({ name: c.name, phenotype: JSON.parse(readFileSync(join(dir, c.file))).phenotype }));
  let bad = 0, all = 0; for (const [i, r] of rows.entries()) { if (i % n !== k) continue; all++; try { const m = await built(r.phenotype), w = sinks(m, r.phenotype.manner), hit = Object.entries(w).filter(([, x]) => x.deep > DEEP); if (hit.length) { bad++; console.log(r.name, '|', hit.map(([h, x]) => `${h} ${(x.deep * 100).toFixed(1)} % (${(x.deep * 100 * (r.phenotype.height_m || 1)).toFixed(1)} cm) ${x.bone} of ${x.of}`).join(', ')); } } catch (e) { console.log(r.name, '| FAILED', e.message.slice(0, 140)); } }
  console.log(`${bad} of ${all} sink`);
}
