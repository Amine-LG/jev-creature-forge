// Every module of the page can be read, also those that only the builder's worker loads. A slip there shows only as "The builder stopped".
import assert from 'node:assert/strict'; import test from 'node:test'; import { execFileSync } from 'node:child_process'; import { readFileSync, readdirSync, statSync } from 'node:fs'; import { dirname, join, normalize } from 'node:path';
const list = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? (n === 'vendor' ? [] : list(p)) : n.endsWith('.js') ? [p] : []; });
test('every module parses', () => { for (const f of list('static')) assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }), f); });
test('the worker finds everything it imports', async () => { for (const f of ['skin/bake.js', 'skin/extras.js', 'assembly/assemble.js', 'assembly/library.js', 'motion.js']) await import(`../static/forge3d/${f}`); });
// A name that is imported but not exported stops the whole page, and `node --check` does not see it.
test('every name a module imports is there', () => {
  const code = new Map(list('static').map(f => [normalize(f), readFileSync(f, 'utf8')])), gives = f => { const t = code.get(f), names = new Set([...t.matchAll(/(?:^|[;}] *)export (?:default )?(?:async )?(?:function\*?|class|const|let|var) ?([\w$]+)/gm)].map(m => m[1])); for (const [, l] of t.matchAll(/(?:^|[;}] *)export (?:const|let|var) (.+)$/gm)) for (const m of l.matchAll(/(?:^|, *)([\w$]+) *=(?!=|>)/g)) names.add(m[1]); for (const [, l] of t.matchAll(/(?:^|[;}] *)export \{([^}]*)\}/gm)) for (const n of l.split(',')) names.add(n.trim().split(/\s+as\s+/).at(-1)); return names; };
  let looked = 0; for (const [f, t] of code) for (const [, l, from] of t.matchAll(/^import (?:[\w$]+, *)?\{([^}]*)\} from '(\.[^']+)'/gm)) { const to = normalize(join(dirname(f), from)); if (!code.has(to)) continue; const has = gives(to); for (const n of l.split(',').map(x => x.trim().split(/\s+as\s+/)[0]).filter(Boolean)) { looked++; assert(has.has(n), `${f} imports ${n}, but ${from} does not export it`); } }
  assert(looked > 100, 'the imports were read');
});
