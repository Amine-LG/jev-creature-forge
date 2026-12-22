import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync, readdirSync} from 'node:fs';
import {creatureSVG} from '../static/renderer.js';

test('README: a stored genome renders deterministically and local color edits make no semantic request', t => {
  const network = t.mock.method(globalThis, 'fetch', () => {
    throw new Error('Rendering must not request semantic inference');
  });
  const stored = JSON.stringify({archetype:'dragon', anatomy_family:'dragon',
    body_plan:'quadruped', leg_count:'four', arm_count:'none',
    primary_color:'crimson', head_shape:'angular', surface:'scales', bulk:2});
  const genome = JSON.parse(stored);
  const first = creatureSVG(genome, {seed:17});
  assert.match(first, /<svg/);
  assert.doesNotMatch(first, /NaN|undefined/);
  assert.equal(creatureSVG(JSON.parse(stored), {seed:17}), first);
  const edited = creatureSVG({...genome, primary_color:'cobalt'}, {seed:17});
  assert.notEqual(edited, first, 'A local palette change alters the constructed SVG');
  assert.equal(JSON.stringify(genome), stored, 'Rendering does not rewrite the stored genome');
  assert.equal(network.mock.callCount(), 0);
});

test('README: every button it names is in the app', () => {
  const at = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const app = [at('static/index.html'), at('static/app.js'), ...readdirSync(new URL('../static/ui', import.meta.url)).filter(f => f.endsWith('.js')).map(f => at('static/ui/' + f))].join('\n');
  // What is bold in a sentence is a button. The two on GitHub's own page and the names of systems are not ours.
  const bold = at('README.md').split('\n').filter(l => !/^\s*\||^\*\*|GitHub|green \*\*Code/.test(l)).flatMap(l => [...l.matchAll(/\*\*([^*]+?)\*\*/g)].map(m => m[1])).filter(b => !b.endsWith('.'));
  assert.ok(bold.length >= 5, 'The README names its buttons in bold');
  for (const name of bold) assert.ok(new RegExp(`[>'"\`]${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[<'"\`]`).test(app), `The app has no button called "${name}"`);
});
