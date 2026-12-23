// Whose paint does every corner wear? A head keeps its own skin and the body's coat does
// not climb onto a lent head, nor the head's coat down to the legs.
//   node tools/test/owners.mjs plans.jsonl [--detail .3]      lines as from tests/posture_plans.py or tests/pair_plans.py
import { readFileSync } from 'fs'; import { dirname, join } from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), at = p => pathToFileURL(join(ROOT, p)).href;
const { loadPart } = await import(at('static/forge3d/assembly/library.js')), { assemble } = await import(at('static/forge3d/assembly/assemble.js'));
const { paint, looksOf } = await import(at('static/forge3d/skin/coat.js')), { layer } = await import(at('static/forge3d/skin/over.js'));
const kept = new Map(), load = n => { if (!kept.has(n)) kept.set(n, loadPart(n, async n => readFileSync(join(ROOT, 'static/assets3d/lite', n + '.glb')))); return kept.get(n); };
const file = process.argv[2], detail = +(process.argv[process.argv.indexOf('--detail') + 1] || 0) || .3;
let of = 0, bad = 0; const only = (process.argv[process.argv.indexOf('--only') + 1] || '').split(','), some = process.argv.includes('--only');
for (const line of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
  const { name, phenotype: ph, error } = JSON.parse(line); if (some && !only.includes(name)) continue; if (error) { console.log(`${name}: not built: ${error}`); bad++; of++; continue; }
  let body; try { body = await assemble(ph.plan, load, detail); } catch (e) { console.log(`${name}: ${e.message.slice(0, 120)}`); bad++; of++; continue; }
  const coat = paint(body, ph, looksOf(ph, layer)), H = body.height, plan = ph.plan, lent = plan.heads?.[0]?.owner || 0, own = (plan.rise || plan.trunk)?.owner || 0;
  const head = body.bones.map(b => /^(head|skull|jaw|ear|trunk|tongue)/.test(b.name)), leg = body.bones.map(b => /^(thigh|shin|foot|toe|leg)/.test(b.name));
  const on = (set, i) => { let w = 0; for (let j = 0; j < 4; j++) if (set[body.joints[i * 4 + j]]) w += body.weights[i * 4 + j]; return w > .8; };
  let heads = 0, taken = 0, legs = 0, down = 0;
  for (let i = 0; i < body.count; i++) {
    if (body.grown?.[i] === 3 || body.grown?.[i] === 4) continue;          // shell and ivory have one colour of their own
    if (on(head, i)) {
      heads++;
      if (coat.blend && lent !== own && Math.abs(body.kin[i]) > .05 * H && (lent ? coat.blend[i] < 0 : coat.blend[i] > 0)) taken++;
    } else if (on(leg, i)) { legs++; if (coat.blend && lent !== own && !plan.rise && (lent ? coat.blend[i] > 0 : coat.blend[i] < 0)) down++; }
  }
  of++; const faults = [taken > heads * .02 && `body's skin on the head ${taken}/${heads}`, down > legs * .02 && `head's skin on the legs ${down}/${legs}`].filter(Boolean);
  if (faults.length) { bad++; console.log(`${name}: ${faults.join(', ')}`); }
}
console.log(`${bad} of ${of} creatures have paint of the wrong owner`);
