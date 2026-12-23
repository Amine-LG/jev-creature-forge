import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { inflateSync, inflateRawSync, crc32 } from 'node:zlib';
import { png, zip, stl } from '../static/forge3d/export/files.js';
import { creditsFor, creditsText, usedParts } from '../static/forge3d/export/credits.js';
import { readStl } from './export-tools.mjs';

const root = new URL('../', import.meta.url), json = async p => JSON.parse(await readFile(new URL(p, root), 'utf8'));
const book = await json('static/assets3d/credits.json');

test('every sculpted part has a complete credit', async () => {
  const files = (await readdir(new URL('static/assets3d/parts/', root))).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)); assert.ok(files.length > 20);
  for (const f of files) if (!book.grown.includes(f)) assert.ok(book.sources[book.parts[f]], `${f} needs a line in static/assets3d/credits.json`);
  for (const [k, s] of Object.entries(book.sources)) { for (const field of ['title', 'author', 'url', 'licence', 'licence_url']) assert.ok(s[field], `${k} has no ${field}`); assert.match(s.url, /^https:\/\//); }
});
test('a part made by our own code is known as such', async () => { const { grownParts } = await import('../static/forge3d/assembly/registry.js'); assert.ok(Object.keys(grownParts).length > 50); assert.deepEqual(Object.keys(grownParts).filter(p => !book.grown.includes(p)), [], 'these would be reported as parts without an author'); });
test('the credits of a creature name what it uses, and an unknown part is reported', async () => {
  const wolf = await json('tests/fixtures/export/wolf.json'), c = creditsFor(wolf, book), text = creditsText(c, { title: 'Wolf' }); assert.ok(usedParts(wolf).length > 3); assert.deepEqual(c.missing, []); assert.ok(c.sources.length);
  for (const s of c.sources) for (const v of [s.author, s.title, s.url, s.licence]) assert.ok(text.includes(v)); assert.match(text, /modified/i);
  assert.deepEqual(creditsFor({ plan: { head: { part: 'unknown-head' } } }, book).missing, ['unknown-head']);
});
test('pictures and archives open with other tools', async () => {
  const data = Uint8Array.from({ length: 5 * 3 * 4 }, (_, i) => i * 4), p = Buffer.from(await png({ data, width: 5, height: 3 }, 4)); assert.equal(p.readUInt32BE(16), 5); assert.equal(p.readUInt32BE(20), 3); let at = 8, idat = []; while (at < p.length) { const n = p.readUInt32BE(at), type = p.toString('latin1', at + 4, at + 8); assert.equal(p.readUInt32BE(at + 8 + n), crc32(p.subarray(at + 4, at + 8 + n))); if (type === 'IDAT') idat.push(p.subarray(at + 8, at + 8 + n)); at += 12 + n; } assert.equal(inflateSync(Buffer.concat(idat)).length, 3 * (5 * 4 + 1));
  const body = new TextEncoder().encode('hello '.repeat(200)), z = Buffer.from(await zip([{ name: 'a.txt', data: body }])); assert.equal(z.readUInt32LE(0), 0x04034b50); const n = z.readUInt32LE(18), start = 30 + z.readUInt16LE(26) + z.readUInt16LE(28), raw = z.subarray(start, start + n), back = z.readUInt16LE(8) === 8 ? inflateRawSync(raw) : raw; assert.deepEqual(new Uint8Array(back), body); assert.equal(z.readUInt32LE(z.length - 22), 0x06054b50);
});
test('the saved creature is not the download, and both are named plainly', async () => {
  const html = await readFile(new URL('static/index.html', root), 'utf8'), app = await readFile(new URL('static/app.js', root), 'utf8'); assert.match(html, /<button id="download"/); assert.match(html, />Save this creature</); const drawer = await readFile(new URL('static/ui/library/drawer.js', root), 'utf8'); assert.match(drawer, /'Import'/); assert.match(drawer, /'Export all'/); assert.match(html, /id="library"/); assert.doesNotMatch(html, />Export</); assert.match(app, /\.recipe\.json/);
});
