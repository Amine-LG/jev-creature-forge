// Small pictures of every tail, head, wing, horn… for the part panel, drawn with the page's own light renderer.
//   node tools/parts-pictures.mjs            draws what is missing or has changed, then writes static/parts/*.webp and pictures.json
//   node tools/parts-pictures.mjs --most 12   draws twelve at most and stops, to go on later. With --most 0 only the sheets are written
//   node tools/parts-pictures.mjs --described  only the shapes that library/*.json describes (with --most as well)
//   node tools/parts-pictures.mjs --only garden_snail,gold,moss    draws these animals and materials again
// backend/choices.py says which animals look different. Drawn pictures are kept in artifacts/parts-pictures (or PARTS_CACHE) and reused while the plan is the same.
import { createHash } from 'crypto'; import { execFileSync } from 'child_process'; import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'; import { dirname, join } from 'path'; import { fileURLToPath } from 'url'; import sharp from 'sharp';
import { modelOf } from './test/shot.mjs';
import { Soft } from '../static/forge3d/soft.js';
import { partOf } from '../static/forge3d/actor.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'static/parts'), CACHE = process.env.PARTS_CACHE || join(ROOT, 'artifacts/parts-pictures'), CELL = 84, TAN = Math.tan(13 * Math.PI / 180), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const args = process.argv.slice(2), opt = k => { const i = args.indexOf('--' + k); return i < 0 ? '' : args[i + 1]; }, most = opt('most') === '' ? Infinity : +opt('most'), only = new Set(opt('only').split(',').filter(Boolean));
// Where the eye stands for each part, and what has to be in the picture.
const LOOK = { head: [.62, .06, ['head', 'muzzle', 'eyes', 'ears', 'beak', 'trunk', 'tusks']], ears: [.3, .1, ['ears', 'eyes']], legs: [1.0, .1, ['legs', 'feet']], arms: [.6, .1, ['arms']], tail: [2.35, .16, ['tail', 'fin']], wings: [.7, .22, ['wings']], horns: [.62, .06, ['horns', 'eyes']],
  body: [1.25, .12, ['body', 'belly', 'back', 'neck', 'shell', 'mane']], trunk: [.8, .06, ['trunk', 'eyes']], tusks: [.7, .04, ['tusks', 'muzzle']], shell: [1.1, .3, ['shell', 'back']], fin: [1.35, .12, ['fin']], mane: [.9, .08, ['mane', 'neck', 'head']] };
const BALLS = { fur: 0, wool: 0, feathers: 0, scales: 0, skin: 0, chitin: 0, shell: 0, stone: 0, bark: 0, metal: 0, gold: 0, glass: 0, crystal: 0, ice: 0, slime: 0, energy: 0, smoke: 0, moss: 1, frost: 1, crystals: 1, armour: 1, flowers: 1 };

// One square of a model as RGBA on nothing: the named parts fill it.
function square(model, [yaw, pitch, wanted], res, tight = 0) {
  const soft = new Soft(); soft.load(model); const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), Z = [sy * cp, sp, cy * cp], X = [cy, 0, -sy], Y = cross(Z, X), pts = [];
  for (const e of [model.skin, ...(model.extras || [])]) for (let i = 0; i < e.pos.length / 3; i += 2) if (!wanted || wanted.includes(partOf(e, i))) { const p = [e.pos[i * 3], e.pos[i * 3 + 1], e.pos[i * 3 + 2]]; pts.push([p[0] * X[0] + p[2] * X[2], p[0] * Y[0] + p[1] * Y[1] + p[2] * Y[2], p[0] * Z[0] + p[1] * Z[1] + p[2] * Z[2]]); }
  if (!pts.length) return null; const side = k => { const v = pts.map(p => p[k]).sort((a, b) => a - b), at = q => v[Math.min(v.length - 1, Math.floor(q * v.length))]; return [at(.004), at(.996)]; }, [x0, x1] = side(0), [y0, y1] = side(1), [, z1] = side(2);
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = tight || Math.max((x1 - x0) / 2 * 1.12, (y1 - y0) / 2 * 1.12, model.height * .13), mz = pts.reduce((a, p) => a + p[2], 0) / pts.length, d = Math.max(r / TAN, z1 - mz + r * .5), W = res * 2, eye = [0, 1, 2].map(k => X[k] * mx + Y[k] * my + Z[k] * (mz + d));
  const cam = { X, Y, Z, eye, d, dist: d, focal: W / 2 / (r / d), cx: W / 2, cy: W / 2, lift: 0, tanX: r / d, tanY: r / d }; soft.size(W, W); for (const _ of soft.frame(cam)); const C = soft.rgba, out = Buffer.alloc(res * res * 4);
  for (let y = 0, o = 0; y < res; y++) for (let x = 0; x < res; x++, o += 4) { let R = 0, G = 0, B = 0, A = 0; for (const i of [y * 2 * W + x * 2, y * 2 * W + x * 2 + 1, (y * 2 + 1) * W + x * 2, (y * 2 + 1) * W + x * 2 + 1]) { const q = C[i], k = q >>> 24; R += (q & 255) * k; G += (q >>> 8 & 255) * k; B += (q >>> 16 & 255) * k; A += k; } if (A) { out[o] = R / A; out[o + 1] = G / A; out[o + 2] = B / A; out[o + 3] = A / 4; } }
  return out;
}
// The builder changes the plan it is given, so the name of a picture is worked out before it is drawn.
const { jobs, shared, balls, described } = JSON.parse(execFileSync(join(ROOT, '.venv/bin/python'), ['-m', 'backend.choices'], { cwd: ROOT, maxBuffer: 1 << 28 }).toString()); mkdirSync(CACHE, { recursive: true }); mkdirSync(OUT, { recursive: true });
const names = new Map(), stamp = (part, ph) => createHash('sha1').update(JSON.stringify([part, LOOK[part], CELL, { ...ph, why: 0, explain: 0 }])).digest('hex').slice(0, 16), file = (part, ph) => { const k = names.get(ph) || names.set(ph, {}).get(ph); return k[part] ||= join(CACHE, `${stamp(part, ph)}.rgba`); }, todo = [];
for (const [animal, parts] of Object.entries(jobs)) for (const [part, ph] of Object.entries(parts)) if (only.size ? only.has(animal) : !existsSync(file(part, ph))) todo.push([animal, part, ph, file(part, ph)]);
for (const [name, ph] of Object.entries(balls)) if (only.size ? only.has(name) : !existsSync(file('ball', ph))) todo.push([name, 'ball', ph, file('ball', ph)]);
// The sheets: one for each part, so a panel loads only its own. Written again after every twenty pictures, so what is drawn can be used.
async function sheets(quality = 40) {
  const index = { cell: CELL, sheets: {} }; let total = 0;
  async function sheet(name, cells, cell, quality) {
    const cols = Math.min(12, cells.length), at = {}, put = []; for (const [i, [key, path]] of cells.entries()) { at[key] = i; put.push({ input: readFileSync(path), raw: { width: cell, height: cell, channels: 4 }, left: i % cols * cell, top: Math.floor(i / cols) * cell }); }
    const out = await sharp({ create: { width: cols * cell, height: Math.ceil(cells.length / cols) * cell, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(put).webp({ quality, alphaQuality: 60, effort: 6 }).toBuffer(); writeFileSync(join(OUT, name + '.webp'), out); total += out.length; 
    return { cols, rows: Math.ceil(cells.length / cols), cell, at };
  }
  for (const [part, who] of Object.entries(shared)) {
    const cells = Object.entries(jobs).filter(([a, p]) => p[part] && existsSync(file(part, p[part]))).map(([a, p]) => [a, file(part, p[part])]); if (!cells.length) continue; const s = await sheet(part, cells, CELL, quality);
    index.sheets[part] = { cols: s.cols, rows: s.rows, at: Object.fromEntries(Object.entries(who).map(([a, list]) => [a, s.at[list.find(k => k in s.at)]]).filter(([, i]) => i !== undefined)) };
  }
  const round = Object.entries(balls).filter(([, ph]) => existsSync(file('ball', ph))).map(([n, ph]) => [n, file('ball', ph)]); if (round.length) { const s = await sheet('balls', round, 64, 55); index.sheets.balls = { cols: s.cols, rows: s.rows, cell: 64, at: s.at }; }
  if (total > 395 * 1024 && quality > 12) return sheets(quality - 6);          // all of them together stay under 400 KB
  writeFileSync(join(OUT, 'pictures.json'), JSON.stringify(index)); console.log(new Date().toLocaleTimeString('en-GB'), done, 'drawn, all sheets together', (total / 1024).toFixed(0), 'KB');
}
const waits = new Set(todo.map(t => t[0])), animals = args.includes('--described') ? described.filter(a => waits.has(a)) : [...new Set([...described, ...Object.keys(balls), ...Object.keys(jobs)])].filter(a => waits.has(a)), t0 = Date.now(); let done = 0; console.log(`${todo.length} pictures of ${animals.length} animals to draw`);
for (const a of animals) {
  if (done >= most) break;
  let last = '', model = null; for (const [, part, ph, to] of todo.filter(t => t[0] === a)) { try { const key = JSON.stringify({ ...ph, why: 0 }); if (key !== last) { const again = structuredClone(ph); model = await modelOf(ph, { size: 256, detail: .4 }).catch(() => modelOf(again, { size: 512, detail: .4 }));          // a very spiny one needs the larger sheet
      last = key; }
    const made = part === 'ball' ? square(model, [1.35, .16, ['body', 'belly', 'back']], 64, model.height * .12) : square(model, LOOK[part], CELL); if (made) { writeFileSync(to, made); if (++done % 20 === 0) await sheets(); } else console.log('nothing to see:', a, part); } catch (e) { console.log('FAILED', a, part, e.message); } }
}
console.log(done, 'drawn in', ((Date.now() - t0) / 1000).toFixed(0), 's,', Math.max(0, todo.length - done), 'to go'); 
await sheets();
