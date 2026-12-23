// The pictures of the part panel: static/parts/<part>/<id>.webp, one for each part and id, drawn from the real part with the page's own light renderer.
//   node tools/parts-pictures.mjs                    draws what is missing or has changed
//   node tools/parts-pictures.mjs --seconds 55       stops after about a minute, to go on later
//   node tools/parts-pictures.mjs --of 2 --at 0      this process takes every second creature (start a second one with --at 1)
//   node tools/parts-pictures.mjs --only back,lion   draws these parts or ids again
// backend/choices.py says what has to be drawn (`jobs`). What each picture was made from is kept in artifacts/parts-pictures (or PARTS_CACHE).
import { createHash } from 'crypto'; import { spawnSync } from 'child_process'; import { appendFileSync, createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'fs'; import { createInterface } from 'readline'; import { dirname, join } from 'path'; import { fileURLToPath } from 'url'; import sharp from 'sharp';
import { modelOf } from './test/shot.mjs';
import { Soft } from '../static/forge3d/soft.js';
import { partOf } from '../static/forge3d/actor.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'static/parts'), CACHE = process.env.PARTS_CACHE || join(ROOT, 'artifacts/parts-pictures'), CELL = 96, TAN = Math.tan(13 * Math.PI / 180), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; }, seconds = +opt('seconds', Infinity), of = +opt('of', 1), at = +opt('at', 0), only = new Set(opt('only', '').split(',').filter(Boolean));
// For each part: where the eye stands (turn, height), what has to fill the picture, and whether the rest is dimmed so that the part stands out.
const LOOK = { head: [.62, .06, ['head', 'muzzle', 'eyes', 'ears', 'beak', 'trunk', 'tusks']], muzzle: [1.0, .02, ['muzzle', 'beak', 'trunk', 'tusks'], true], beak: [1.25, .02, ['beak', 'muzzle'], true], ears: [.3, .1, ['ears'], true], eyes: [.45, .05, ['eyes']],
  neck: [1.35, .1, ['neck', 'mane'], true], body: [1.2, .14, ['body', 'belly', 'back', 'neck', 'shell']], belly: [.85, -.16, ['belly'], true], legs: [1.0, .1, ['legs', 'feet']], feet: [.8, .2, ['feet'], true], arms: [.6, .1, ['arms']], tail: [2.35, .16, ['tail', 'fin']],
  back: [2.25, .55, ['back', 'shell', 'wings', 'fin'], true], wings: [.7, .22, ['wings']], horns: [.62, .06, ['horns', 'eyes']], trunk: [.8, .06, ['trunk', 'eyes']], tusks: [.7, .04, ['tusks', 'muzzle']], shell: [1.7, .42, ['shell', 'back']], fin: [1.35, .12, ['fin']], mane: [.9, .08, ['mane', 'neck', 'head']], coat: [1.45, .1, ['body', 'belly', 'back']], ball: [1.35, .16, ['body', 'belly', 'back']] };
const TIGHT = { coat: .2, ball: .12 };          // a patch of the skin, this share of the height to each side

// One square of a model as RGBA on nothing: the wanted parts fill it.
function square(model, part, res) {
  const [yaw, pitch, wanted, dim] = LOOK[part], mine = dim ? [model.skin, ...(model.extras || [])].map(e => { const step = e.light.length / (e.pos.length / 3); return e.light.map((v, i) => wanted.includes(partOf(e, Math.floor(i / step))) ? v * 1.12 : v * .34); }) : null;
  const shown = mine ? { ...model, skin: { ...model.skin, light: mine[0] }, extras: (model.extras || []).map((e, i) => ({ ...e, light: mine[i + 1] })) } : model;
  const soft = new Soft(); soft.load(shown); const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), Z = [sy * cp, sp, cy * cp], X = [cy, 0, -sy], Y = cross(Z, X);
  const points = want => { const pts = []; for (const e of [model.skin, ...(model.extras || [])]) for (let i = 0; i < e.pos.length / 3; i += 2) if (!want || want.includes(partOf(e, i))) { const p = [e.pos[i * 3], e.pos[i * 3 + 1], e.pos[i * 3 + 2]]; pts.push([p[0] * X[0] + p[2] * X[2], p[0] * Y[0] + p[1] * Y[1] + p[2] * Y[2], p[0] * Z[0] + p[1] * Z[1] + p[2] * Z[2]]); } return pts; };
  let pts = points(wanted); if (part === 'eyes' && model.eyes?.length) pts = model.eyes.slice(0, 2).flatMap(e => [-1, 1].flatMap(s => [[e.at[0] + s * e.r * 1.7, e.at[1], e.at[2]], [e.at[0], e.at[1] + s * e.r * 1.7, e.at[2]]])).map(p => [p[0] * X[0] + p[2] * X[2], p[0] * Y[0] + p[1] * Y[1] + p[2] * Y[2], p[0] * Z[0] + p[1] * Z[1] + p[2] * Z[2]]);
  if (!pts.length) pts = points(null); const side = k => { const v = pts.map(p => p[k]).sort((a, b) => a - b), q = f => v[Math.min(v.length - 1, Math.floor(f * v.length))]; return [q(.004), q(.996)]; }, [x0, x1] = side(0), [y0, y1] = side(1), [, z1] = side(2);
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, least = part === 'eyes' ? .02 : .13, r = TIGHT[part] ? model.height * TIGHT[part] : Math.max((x1 - x0) / 2 * 1.12, (y1 - y0) / 2 * 1.12, model.height * least), mz = pts.reduce((a, p) => a + p[2], 0) / pts.length, d = Math.max(r / TAN, z1 - mz + r * .5), W = res * 2, eye = [0, 1, 2].map(k => X[k] * mx + Y[k] * my + Z[k] * (mz + d));
  const cam = { X, Y, Z, eye, d, dist: d, focal: W / 2 / (r / d), cx: W / 2, cy: W / 2, lift: 0, tanX: r / d, tanY: r / d }; soft.size(W, W); for (const _ of soft.frame(cam)); const C = soft.rgba, out = Buffer.alloc(res * res * 4);
  for (let y = 0, o = 0; y < res; y++) for (let x = 0; x < res; x++, o += 4) { let R = 0, G = 0, B = 0, A = 0; for (const i of [y * 2 * W + x * 2, y * 2 * W + x * 2 + 1, (y * 2 + 1) * W + x * 2, (y * 2 + 1) * W + x * 2 + 1]) { const q = C[i], k = q >>> 24; R += (q & 255) * k; G += (q >>> 8 & 255) * k; B += (q >>> 16 & 255) * k; A += k; } if (A) { out[o] = R / A; out[o + 1] = G / A; out[o + 2] = B / A; out[o + 3] = A / 4; } }
  return out;
}

mkdirSync(CACHE, { recursive: true }); const list = join(CACHE, 'jobs.jsonl'), mine = join(CACHE, `made-${at}.tsv`), t0 = Date.now();
if (!existsSync(list) || args.includes('--list')) { const got = spawnSync(join(ROOT, '.venv/bin/python'), ['-m', 'backend.choices'], { cwd: ROOT, maxBuffer: 1 << 29 }); if (got.status) throw new Error(String(got.stderr)); writeFileSync(list, got.stdout); }
if (args.includes('--list')) process.exit(0);
const made = new Map(); for (const f of readdirSync(CACHE).filter(f => f.startsWith('made-'))) for (const line of readFileSync(join(CACHE, f), 'utf8').split('\n')) { const [k, v] = line.split('\t'); if (v) made.set(k, v); }
// The list is read line by line: all the plans together are large. One creature serves every part that is drawn from it.
const groups = new Map(); let lines = 0;
for await (const line of createInterface({ input: createReadStream(list), crlfDelay: Infinity })) {
  const { part, id, ph } = JSON.parse(line), body = JSON.stringify(ph), key = createHash('sha1').update(body).digest('hex'), name = `${part}/${id}`, stamp = createHash('sha1').update(JSON.stringify([key, LOOK[part], TIGHT[part] || 0, CELL])).digest('hex').slice(0, 12); lines++;
  if (parseInt(key.slice(0, 6), 16) % of !== at) continue;
  if (only.size ? !(only.has(part) || only.has(id) || only.has(name)) : made.get(name) === stamp && existsSync(join(OUT, part, id + '.webp'))) continue;
  (groups.get(key) || groups.set(key, { body, todo: [] }).get(key)).todo.push([part, id, stamp]);
}
let left = [...groups.values()].reduce((n, g) => n + g.todo.length, 0), done = 0; console.log(`${lines} pictures in all, ${left} for this process, ${groups.size} creatures`);
for (const { body, todo } of groups.values()) {
  if ((Date.now() - t0) / 1000 > seconds) break;
  let model = null; try { model = await modelOf(JSON.parse(body), { size: 256, detail: .4 }).catch(() => modelOf(JSON.parse(body), { size: 512, detail: .4 })); } catch (e) { console.log('FAILED', todo[0][0], todo[0][1], e.message); continue; }          // a very spiny one needs the larger sheet
  for (const [part, id, stamp] of todo) try { mkdirSync(join(OUT, part), { recursive: true }); await sharp(square(model, part, CELL), { raw: { width: CELL, height: CELL, channels: 4 } }).webp({ quality: 58, alphaQuality: 60, effort: 5 }).toFile(join(OUT, part, id + '.webp')); appendFileSync(mine, `${part}/${id}\t${stamp}\n`); done++; left--; } catch (e) { console.log('FAILED', part, id, e.message); }
}
console.log(`${done} drawn in ${((Date.now() - t0) / 1000).toFixed(0)} s, ${left} to go`);
