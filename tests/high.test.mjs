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
test('grey stays grey: the plain studio light is almost white, and fur only gets lighter or darker', () => {
  const sun = /studio: \{[^\n]*?sun: \[([^\]]+)\]/.exec(world)[1].split(',').map(Number); assert.ok(sun[0] / sun[2] < 1.27, 'the studio lamp is no warmer than in Light (1.25)');
  const fur = /float shade; float a = strand[^\n]+/.exec(read('static/forge3d/high/glsl.js'))[0]; assert.match(fur, /diffuseColor\.rgb \*= shade \* mix\([\d., ]+, pow\(vLayer, [\d.]+\)\);/);
});
test('High is finer than Medium', () => { const { medium: m, high: h } = LEVELS; assert.equal(h.renderer, 'webgl'); assert.ok(h.detail > m.detail && h.texture >= m.texture && h.hairs > m.hairs && h.shells >= 16 && h.shadow.size >= 2048); });
