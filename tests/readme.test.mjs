import assert from 'node:assert/strict';
import test from 'node:test';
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
