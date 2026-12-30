// High in plain code: what can be checked without a graphics card.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs'; import { dirname, join } from 'node:path'; import { LEVELS } from '../static/forge3d/quality.js';
const ROOT = new URL('..', import.meta.url).pathname, read = p => readFileSync(join(ROOT, p), 'utf8'), world = read('static/forge3d/high/world.js');
test('High is loaded only when somebody chooses it: nothing else imports it or three.js up front', () => {
  const open = ['static/app.js', 'static/forge3d/viewer.js', 'static/forge3d/maker.js', 'static/forge3d/maker.worker.js'], seen = new Set(open);      // what a visitor's browser fetches before any choice
  for (const f of open) for (const m of read(f).matchAll(/^\s*(?:import|export)\b[^;]*?from\s*['"]([^'"]+)['"]/gm)) { assert.ok(!/(^three$|^three\/|\/high\/)/.test(m[1]), `${f} imports ${m[1]} at the start`); const next = join(dirname(f), m[1]); if (m[1].startsWith('.') && !seen.has(next)) { seen.add(next); open.push(next); } } assert.ok(open.length > 12);
  assert.match(read('static/forge3d/viewer.js'), /await import\('\.\/high\/index\.js'\)/);
});
test('every photograph High uses is there and its source is written down', () => {
  const credits = read('ASSETS.md'), skies = [...world.matchAll(/sky: '([^']+)'/g)].map(m => m[1]), grounds = [...world.matchAll(/ground: \['([^']+)'/g)].map(m => m[1]); assert.ok(skies.length >= 5 && grounds.length >= 7);
  for (const s of skies) { assert.ok(existsSync(join(ROOT, 'static/assets3d/env', s + '.hdr')), s); assert.ok(credits.includes(`env/${s}.hdr`), `${s} has no credit`); } for (const g of grounds) { assert.ok(existsSync(join(ROOT, 'static/assets3d/ground', g + '.jpg')), g); assert.ok(credits.includes(`${g}.jpg`), `${g} has no credit`); }
});
test('every place of the other levels is there in High too, with its plants, stones and specks', async () => {
  const { PLACES } = await import('../static/forge3d/habitat.js'), shapes = read('static/forge3d/high/shapes.js'), rows = Object.fromEntries([...world.slice(world.indexOf('PLACES = {'), world.indexOf('export const known')).matchAll(/^  (\w+): (\{.*\}),$/gm)].map(m => [m[1], m[2]])), specks = /const list = \[([^\]]+)\]/.exec(world)[1];
  assert.deepEqual(Object.keys(rows).sort(), [...PLACES].sort());
  for (const [name, row] of Object.entries(rows)) { for (const [, what] of row.matchAll(/\['(\w+)', [\d.]+, [\d.]+, [\d.]+, [\d.]+, [\d.]+\]/g)) assert.ok(/^(grass|clover|reed)$/.test(what) || new RegExp(`^  ${what}: `, 'm').test(shapes), `${name}: nothing draws ${what}`); const speck = /speck: '(\w+)'/.exec(row)?.[1]; assert.ok(!speck || specks.includes(`'${speck}'`), `${name}: ${speck}`); }
});
test('a skin that light does not go through is not asked for the light behind it', () => {        // a creature of cloud had eyes and a mouth, and no body
  const code = readFileSync(new URL('../static/forge3d/high/glsl.js', import.meta.url), 'utf8'), part = code.slice(code.indexOf('const THROUGH'), code.indexOf('const FINISH')); assert.match(part, /attenuationColor/); assert.match(part, /#if [^\n]*defined\(USE_TRANSMISSION\)[^#]*attenuationColor/);
});
test('grey stays grey: the plain studio light is almost white, and fur only gets lighter or darker', () => {
  const sun = /studio: \{[^\n]*?sun: \[([^\]]+)\]/.exec(world)[1].split(',').map(Number); assert.ok(sun[0] / sun[2] < 1.27, 'the studio lamp is no warmer than in Light (1.25)');
  const fur = /float shade; float a = strand[\s\S]+?discard; diffuseColor\.a = a;[^\n]+/.exec(read('static/forge3d/high/glsl.js'))[0]; assert.match(fur, /diffuseColor\.rgb \*= shade \* mix\([\d., ]+, pow\(vLayer, [\d.]+\)\);/);
});
test('High is finer than Medium', () => { const { medium: m, high: h } = LEVELS; assert.equal(h.renderer, 'webgl'); assert.ok(h.detail > m.detail && h.texture >= m.texture && h.hairs > m.hairs && h.shells >= 16 && h.shadow.size >= 2048); });
