// Is every outfit cut for every body, and does it stay whole when it moves? Built and jointed as the page does it; what hangs free then walks and dances: three styles on each body, all seven in turn.
//   node tools/test/outfits.mjs plans.jsonl [--detail .2] [--share 0/1]      lines as from tests/outfit_plans.py; every outfit is put on each
// Prints what fails: an error while building, a number that is none, and cloth without a bone. Ends with exit code 1 when anything did.
import { readFileSync } from 'fs'; import { dirname, join } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), at = p => pathToFileURL(join(ROOT, p)).href, args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; };
const [{ loadPart }, { assemble }, { extras }, { joint, Motion, pose }, { STYLES }, { CUTS }] = await Promise.all(['assembly/library.js', 'assembly/assemble.js', 'skin/extras.js', 'motion.js', 'score.js', 'skin/garments.js'].map(f => import(at('static/forge3d/' + f))));
const kept = new Map(), load = n => { if (!kept.has(n)) kept.set(n, loadPart(n, async n => readFileSync(join(ROOT, 'static/assets3d/lite', n + '.glb')))); return kept.get(n); };
const detail = +opt('detail', .2), [k, n] = opt('share', '0/1').split('/').map(Number); let of = 0, bad = 0, bare = 0, bodies = 0;
const fine = a => { for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return false; return true; };
for (const [i, line] of readFileSync(args[0], 'utf8').split('\n').filter(Boolean).entries()) {
  if (i % n !== k) continue; const { name, phenotype: ph, error } = JSON.parse(line); const say = t => { bad++; console.log(`${name}: ${t}`); }; if (error) { of++; say(`no plan: ${error}`); continue; }
  let body; try { body = await assemble(ph.plan, load, detail); } catch (e) { of++; say(`no body: ${e.message}`); continue; }
  if (++bodies % 40 === 0) console.error(`${bodies} bodies, ${bad} faults`);
  for (const kind of Object.keys(CUTS)) { of++; try {
    const list = extras(body, { ...ph, clothes: { ...ph.clothes, kind } }), made = list.filter(e => e.name.startsWith('clothes_')), skin = { pos: body.pos, joints: body.joints.slice(), weights: body.weights.slice() }; if (!made.length) bare++;
    const model = joint({ height: body.height, unit: body.unit, bones: body.bones, skin, extras: list, phenotype: ph, rig: { ...body.rig, legs: body.legs, arms: body.arms, chains: body.chains, upper: body.upper, float: ph.plan.float } }, { pairs: ph.parts?.wings?.pairs });
    const lost = list.find(e => !fine(e.pos) || !fine(e.weights) || e.joints.some(j => !(j < model.bones.length))); if (lost) { say(`${lost.name} of ${kind} is not whole`); continue; }
    const hung = made.filter(e => e.drape); if (!hung.length && kind !== 'tee') continue;
    const mo = new Motion(model, ph.manner), out = hung.map(e => new Float32Array(e.pos.length)); let fault = '';
    for (const [mode, style] of [['walk'], ...[0, 3, 5].map(s => ['dance', STYLES[(i + s) % STYLES.length]])]) { mo.play(mode, style ? { style } : {}); for (let f = 0; f < 16 && !fault; f++) { mo.update(1 / 6); if (!fine(mo.M)) fault = 'a bone is lost'; hung.forEach((e, j) => { pose(e, mo.M, out[j]); if (!fine(out[j])) fault = `${e.name} tears`; }); } if (fault) { say(`${kind}, ${style || mode}: ${fault}`); break; } }
  } catch (e) { say(`${kind} fails: ${e.stack.split('\n').slice(0, 2).join(' ').slice(0, 260)}`); } }
}
console.log(`${bodies} bodies: ${bad} of ${of} dressed creatures have a fault; ${bare} wear nothing that can be seen`); process.exitCode = bad ? 1 : 0;
