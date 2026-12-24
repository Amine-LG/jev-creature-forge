// Every ready-made creature still becomes what its frozen picture shows. The design itself is checked in tests/test_catalogue.py.
// When the code that builds or draws them changed on purpose: scripts/freeze-catalogue, and look at the pictures.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync } from 'node:fs';
import { apart, design, drawing, kept, list, open, slug } from '../tools/test/frozen.mjs';
const all = list();
test('four shelves of five', () => { const by = Map.groupBy(all, c => c.shelf); assert.deepEqual([...by].map(([k, v]) => [k, v.length]), [['Beautifully Bizarre', 5], ['Evolutionary Mistakes', 5], ['Too Relatable', 5], ['Creatures With Problems', 5]]); assert.equal(new Set(all.map(c => c.id)).size, all.length); });
for (const c of all) test(`${c.name} looks like its picture`, async () => { const path = new URL(`${slug(c)}.webp`, kept); assert.ok(existsSync(path), 'no frozen picture'); const d = apart(await drawing(design(c)), await open(path)); assert.ok(d.mean < 2 && d.worst < 16, `${c.name}: ${d.mean.toFixed(2)} on average, ${d.worst.toFixed(1)} at the worst place`); });
