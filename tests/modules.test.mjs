// Every module of the page can be read, also those that only the builder's worker loads. A slip there shows only as "The builder stopped".
import assert from 'node:assert/strict'; import test from 'node:test'; import { execFileSync } from 'node:child_process'; import { readdirSync, statSync } from 'node:fs'; import { join } from 'node:path';
const list = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? (n === 'vendor' ? [] : list(p)) : n.endsWith('.js') ? [p] : []; });
test('every module parses', () => { for (const f of list('static')) assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }), f); });
test('the worker finds everything it imports', async () => { for (const f of ['skin/bake.js', 'skin/extras.js', 'assembly/assemble.js', 'assembly/library.js', 'motion.js']) await import(`../static/forge3d/${f}`); });
