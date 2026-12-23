import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync, readdirSync} from 'node:fs';

test('README: every button it names is in the app', () => {
  const at = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const app = [at('static/index.html'), at('static/app.js'), ...readdirSync(new URL('../static/ui', import.meta.url)).filter(f => f.endsWith('.js')).map(f => at('static/ui/' + f))].join('\n');
  // What is bold in a sentence is a button. The two on GitHub's own page and the names of systems are not ours.
  const bold = at('README.md').split('\n').filter(l => !/^\s*\||^\*\*|GitHub|green \*\*Code/.test(l)).flatMap(l => [...l.matchAll(/\*\*([^*]+?)\*\*/g)].map(m => m[1])).filter(b => !b.endsWith('.'));
  assert.ok(bold.length >= 5, 'The README names its buttons in bold');
  for (const name of bold) assert.ok(new RegExp(`[>'"\`]${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[<'"\`]`).test(app), `The app has no button called "${name}"`);
});
