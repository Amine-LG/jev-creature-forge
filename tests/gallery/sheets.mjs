// The gallery as pictures, without a browser.
//   node tests/gallery/sheets.mjs draw  FORGED_DIR OUT_DIR prompts.json [--part 0/4] [--only creatures|edits] [--size 1024]     one strip (front, side, back) per creature and per edit
//   node tests/gallery/sheets.mjs sheets FORGED_DIR OUT_DIR prompts.json [--seed 7] [--only creatures|edits]      named sheets, edit sheets, and blind sheets in shuffled order; the key goes to OUT_DIR/blind-key.json
// Strips are drawn once and reused by every sheet. A strip that exists and is newer than its creature is kept unless --fresh.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'fs'; import { join } from 'path'; import sharp from 'sharp';
import { label, modelOf, view } from '../../tools/test/shot.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; }, flag = k => { const i = args.indexOf('--' + k); if (i >= 0) args.splice(i, 1); return i >= 0; };
const part = opt('part', '0/1').split('/').map(Number), seed = +opt('seed', 7), res = +opt('res', 330), fresh = flag('fresh'), only = opt('only', ''), size = +opt('size', 1024), [what, from, out, list] = args, VIEWS = [[.45, .1], [1.57, .08], [3.14, .14]], W = res * 3, BAR = 26;
const jobs = JSON.parse(readFileSync(list)), rows = jobs.flatMap(j => [{ ...j, id: j.name }, ...(j.edits || []).map((e, i) => ({ ...j, id: `${j.name}-${i + 1}`, edit: e }))]); mkdirSync(join(out, 'strips'), { recursive: true });
const file = r => join(out, 'strips', r.id + '.jpg'), blank = (w, h) => sharp({ create: { width: w, height: h, channels: 3, background: '#1b1c18' } });
if (what === 'draw') {
  const timing = {};
  for (const [i, r] of rows.filter(r => !only || (only === 'edits') === !!r.edit).entries()) { if (i % part[1] !== part[0]) continue; const f = join(from, r.id + '.json'); if (!existsSync(f)) { console.log('MISSING', r.id); continue; } if (!fresh && existsSync(file(r)) && statSync(file(r)).mtimeMs > statSync(f).mtimeMs) continue;
    try { const d = JSON.parse(readFileSync(f)); if (!d.phenotype) throw new Error('not forged: ' + d.message); const t = performance.now(), m = await modelOf(d.phenotype, { size }), ms = Math.round(performance.now() - t); await blank(W, res).composite(VIEWS.map(([yaw, pitch], k) => ({ input: view(m, { yaw, pitch, res }), raw: { width: res, height: res, channels: 3 }, left: k * res, top: 0 }))).jpeg({ quality: 88 }).toFile(file(r)); timing[r.id] = ms; console.log(r.id, ms + ' ms'); }
    catch (e) { console.log('FAILED', r.id, e.message); writeFileSync(join(out, r.id + '.error.txt'), String(e.stack || e)); } }
}
if (what === 'sheets') {
  const lay = async (items, name, text, cols = 2, rowsMax = 4) => { const per = cols * rowsMax; for (let s = 0; s * per < items.length; s++) { const page = items.slice(s * per, s * per + per), tiles = page.flatMap((r, i) => { const left = (i % cols) * W, top = Math.floor(i / cols) * (res + BAR); return [{ input: label(text(r), W, BAR), left, top }, ...(existsSync(file(r)) ? [{ input: file(r), left, top: top + BAR }] : [])]; }), f = join(out, `${name}-${s + 1}.jpg`); await blank(W * cols, Math.ceil(page.length / cols) * (res + BAR)).composite(tiles).jpeg({ quality: 86 }).toFile(f); console.log(f); } };
  const first = rows.filter(r => !r.edit).map((r, i) => ({ ...r, n: i + 1 })); if (only !== 'edits') await lay(first, 'sheet', r => `${r.n}. ${r.prompt}`);
  const chains = only === 'creatures' ? [] : jobs.filter(j => j.edits); for (const j of chains) await lay([{ ...j, id: j.name }, ...j.edits.map((e, i) => ({ id: `${j.name}-${i + 1}`, edit: e, k: i + 1 }))], 'edits-' + j.name, r => r.edit ? `${r.k}. ${r.edit}` : r.prompt, 2, 3);
  if (only === 'edits') process.exit(0);
  let x = seed; const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647, mixed = [...first]; for (let i = mixed.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [mixed[i], mixed[k]] = [mixed[k], mixed[i]]; }
  mixed.forEach((r, i) => r.code = i + 1); await lay(mixed, 'blind', r => '#' + r.code); writeFileSync(join(out, 'blind-key.json'), JSON.stringify(Object.fromEntries(mixed.map(r => [r.code, { name: r.name, prompt: r.prompt }])), null, 1));
}
