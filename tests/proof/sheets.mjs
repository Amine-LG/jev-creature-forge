// The numbered sheets for the judges, from the plan that matching.py wrote.
//   node tests/proof/sheets.mjs DIR [--part 0/3]
// Every body is drawn once (three-quarter and side, without and with its place) and kept, so this can be stopped and started again. Whoever finds all bodies drawn joins the sheets.
import { existsSync, readFileSync, renameSync } from 'fs'; import { join } from 'path'; import { label, modelOf, sharp, strip, views } from './place.mjs';
const DIR = process.argv[2], i = process.argv.indexOf('--part'), [PART, OF] = (i < 0 ? '0/1' : process.argv[i + 1]).split('/').map(Number), R = 300, plan = JSON.parse(readFileSync(join(DIR, 'plan.json'))), all = [...new Set(Object.values(plan).flatMap(s => s.bodies))].sort(), at = (id, view) => join(DIR, 'bodies', `${id}.${view}.jpg`), kinds = [...new Set(Object.values(plan).map(s => s.view))], drawn = id => kinds.every(k => existsSync(at(id, k)));
const own = all.filter((_, k) => k % OF === PART); let failed = 0;
for (const id of [...own, ...all]) {                                                                        // first its own share, then whatever nobody has done yet
  if (drawn(id)) continue; const t = performance.now(); try { const ph = JSON.parse(readFileSync(join(DIR, 'bodies', id + '.json'))).phenotype, v = views(await modelOf(ph), ph.habitat, R); for (const k of kinds) { const tmp = at(id, k + '.' + PART); await strip(v[k], R).toFile(tmp); renameSync(tmp, at(id, k)); } console.log(all.filter(drawn).length, 'of', all.length, Math.round(performance.now() - t) + ' ms'); }
  catch (e) { failed++; console.log(id, 'FAILED', e.message); }
}
if (all.every(drawn)) for (const [sheet, s] of Object.entries(plan)) {
  const parts = []; for (const [k, id] of s.bodies.entries()) { const left = (k % 3) * R * 2, top = Math.floor(k / 3) * (R + 26); parts.push({ input: label('#' + (k + 1), R * 2), left, top }, { input: await sharp(at(id, s.view)).toBuffer(), left, top: top + 26 }); }
  const out = join(DIR, 'for-the-judge', `sheet-${sheet}.jpg`); await sharp({ create: { width: R * 6, height: (R + 26) * Math.ceil(s.bodies.length / 3), channels: 3, background: '#1b1c18' } }).composite(parts).jpeg({ quality: 88 }).toFile(out); console.log(out);
} else console.log(failed, 'could not be drawn; no sheets yet');
