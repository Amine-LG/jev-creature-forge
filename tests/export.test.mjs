import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { inflateSync, inflateRawSync, crc32 } from 'node:zlib';
import { unwrap } from '../static/forge3d/export/atlas.js';
import { png, zip, stl } from '../static/forge3d/export/files.js';
import { march, solid } from '../static/forge3d/export/solid.js';
import { creditsFor, creditsText, usedParts } from '../static/forge3d/export/credits.js';
import { readStl } from './export-tools.mjs';

const root = new URL('../', import.meta.url), json = async p => JSON.parse(await readFile(new URL(p, root), 'utf8'));
const book = await json('static/assets3d/credits.json');
function ball(r, at = [0, 0, 0], W = 32, H = 16) { const pos = [], tri = []; for (let y = 0; y <= H; y++) for (let x = 0; x < W; x++) { const a = y / H * Math.PI, b = x / W * Math.PI * 2; pos.push(at[0] + r * Math.sin(a) * Math.cos(b), at[1] + r * Math.cos(a), at[2] + r * Math.sin(a) * Math.sin(b)); if (y) { const i = y * W + x, j = y * W + (x + 1) % W; if (y > 1) tri.push(i - W, j - W, i); if (y < H) tri.push(j - W, j, i); } } return { pos: Float32Array.from(pos), tri: Uint32Array.from(tri) }; }
const closed = s => { assert.equal(s.boundary, 0); assert.equal(s.crowded, 0); assert.equal(s.twisted, 0); assert.equal(s.degenerate, 0); };

test('every sculpted part has a complete credit', async () => {
  const files = (await readdir(new URL('static/assets3d/parts/', root))).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)); assert.ok(files.length > 20);
  for (const f of files) if (!book.grown.includes(f)) assert.ok(book.sources[book.parts[f]], `${f} needs a line in static/assets3d/credits.json`);
  for (const [k, s] of Object.entries(book.sources)) { for (const field of ['title', 'author', 'url', 'licence', 'licence_url']) assert.ok(s[field], `${k} has no ${field}`); assert.match(s.url, /^https:\/\//); }
});
test('the credits of a creature name what it uses, and an unknown part is reported', async () => {
  const wolf = await json('tests/fixtures/export/wolf.json'), c = creditsFor(wolf, book), text = creditsText(c, { title: 'Wolf' }); assert.ok(usedParts(wolf).length > 3); assert.deepEqual(c.missing, []); assert.ok(c.sources.length);
  for (const s of c.sources) for (const v of [s.author, s.title, s.url, s.licence]) assert.ok(text.includes(v)); assert.match(text, /modified/i);
  assert.deepEqual(creditsFor({ plan: { head: { part: 'unknown-head' } } }, book).missing, ['unknown-head']);
});
test('modules used by the worker never import a bare name, which workers cannot resolve', async () => {
  for (const f of ['worker', 'atlas', 'files', 'solid', 'curve']) for (const [, from] of (await readFile(new URL(`static/forge3d/export/${f}.js`, root), 'utf8')).matchAll(/from\s+['"]([^'"]+)['"]/g)) { assert.match(from, /^\.\/(atlas|files|solid|curve)\.js$/, `${f}.js imports ${from}`); }
});
test('the atlas covers every triangle once, inside the picture', () => {
  const b = ball(1), a = unwrap({ ...b, size: 512 }); assert.equal(a.index.length, b.tri.length); const paint = new Uint8Array(512 * 512); let twice = 0, seen = 0; for (const v of a.uv) assert.ok(v >= 0 && v <= 1);
  const names = (T, f) => Array.from({ length: T.length / 3 }, (_, t) => { const q = [0, 1, 2].map(k => f(T[t * 3 + k])), m = q.indexOf(Math.min(...q)); return [q[m], q[(m + 1) % 3], q[(m + 2) % 3]].join(); }).sort(); assert.deepEqual(names(a.index, v => a.source[v]), names(b.tri, v => v));
  for (let t = 0; t < a.index.length; t += 3) { const [p, q, r] = [0, 1, 2].map(k => [a.uv[a.index[t + k] * 2] * 512, a.uv[a.index[t + k] * 2 + 1] * 512]), w = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); assert.notEqual(w, 0); for (let y = Math.floor(Math.min(p[1], q[1], r[1])); y <= Math.max(p[1], q[1], r[1]); y++) for (let x = Math.floor(Math.min(p[0], q[0], r[0])); x <= Math.max(p[0], q[0], r[0]); x++) { const X = x + .5, Y = y + .5, u = ((q[0] - X) * (r[1] - Y) - (q[1] - Y) * (r[0] - X)) / w, v = ((r[0] - X) * (p[1] - Y) - (r[1] - Y) * (p[0] - X)) / w; if (u > 1e-6 && v > 1e-6 && 1 - u - v > 1e-6) { seen++; if (paint[y * 512 + x]++) twice++; } } }
  assert.ok(seen > 512 * 512 * .3, `only ${seen} texels used`); assert.ok(twice < seen * .002, `${twice} texels are shared`);
});
test('pictures and archives open with other tools', async () => {
  const data = Uint8Array.from({ length: 5 * 3 * 4 }, (_, i) => i * 4), p = Buffer.from(await png({ data, width: 5, height: 3 }, 4)); assert.equal(p.readUInt32BE(16), 5); assert.equal(p.readUInt32BE(20), 3); let at = 8, idat = []; while (at < p.length) { const n = p.readUInt32BE(at), type = p.toString('latin1', at + 4, at + 8); assert.equal(p.readUInt32BE(at + 8 + n), crc32(p.subarray(at + 4, at + 8 + n))); if (type === 'IDAT') idat.push(p.subarray(at + 8, at + 8 + n)); at += 12 + n; } assert.equal(inflateSync(Buffer.concat(idat)).length, 3 * (5 * 4 + 1));
  const body = new TextEncoder().encode('hello '.repeat(200)), z = Buffer.from(await zip([{ name: 'a.txt', data: body }])); assert.equal(z.readUInt32LE(0), 0x04034b50); const n = z.readUInt32LE(18), start = 30 + z.readUInt16LE(26) + z.readUInt16LE(28), raw = z.subarray(start, start + n), back = z.readUInt16LE(8) === 8 ? inflateRawSync(raw) : raw; assert.deepEqual(new Uint8Array(back), body); assert.equal(z.readUInt32LE(z.length - 22), 0x06054b50);
});
test('marching cubes closes any field, however wild', () => {
  let s = 3; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; for (let round = 0; round < 6; round++) { const n = 14, F = new Float32Array(n ** 3).map((_, i) => { const x = i % n, y = Math.floor(i / n) % n, z = Math.floor(i / n / n); return !x || !y || !z || x === n - 1 || y === n - 1 || z === n - 1 ? .5 : rnd() - .5; }), m = march(F, { nx: n, ny: n, nz: n, h: 1, o: [0, 0, 0] }); const r = readStl(stl(Float32Array.from(m.pos), Uint32Array.from(m.tri), 'noise')); closed(r); assert.ok(r.volume > 0); }
});
test('open, overlapping parts become one closed, outward-facing solid', () => {
  const body = ball(1); body.tri = body.tri.slice(0, body.tri.length - 3 * 6); const r = solid({ surfaces: [body, ball(.5, [0, 1.1, 0]), ball(.3, [.9, 0, 0])], longest: 40, grounded: false }), s = readStl(r.file ?? stl(r.pos, r.tri, 'x')); closed(s); assert.equal(s.shells, 1); assert.ok(Math.abs(s.low) < .01); assert.ok(s.volume > 15000, `volume ${s.volume}: the body must not be hollow`);
});
test('a piece that floats free is tied to the rest, so nothing prints loose', () => {
  const r = solid({ surfaces: [ball(1), ball(.4, [0, 1.6, 0]), ball(.4, [1.7, 0, 0])], longest: 40, grounded: false }), s = readStl(r.file ?? stl(r.pos, r.tri, 'x')); closed(s); assert.equal(r.linked, 2); assert.equal(s.shells, 1);
});
test('the saved creature is not the download, and both are named plainly', async () => {
  const html = await readFile(new URL('static/index.html', root), 'utf8'), app = await readFile(new URL('static/app.js', root), 'utf8'); assert.match(html, /<button id="download"/); assert.match(html, />Save this creature</); const drawer = await readFile(new URL('static/ui/library/drawer.js', root), 'utf8'); assert.match(drawer, /'Import'/); assert.match(drawer, /'Export all'/); assert.match(html, /id="library"/); assert.doesNotMatch(html, />Export</); assert.match(app, /\.recipe\.json/);
});
