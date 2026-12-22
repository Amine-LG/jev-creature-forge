// The input's memory and its guard against double sending, without a page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Gate } from '../static/ui/gate.js';
import { History } from '../static/ui/history.js';

const box = (first = null) => { let v = first; return () => ({ getItem: () => v, setItem: (k, t) => { v = t; } }); }, at = (text, mode = 'new') => ({ text, mode });

test('up walks from the newest to the oldest, down comes back to the text you had not sent', () => {
  const h = new History(box()); for (const t of ['a wolf', 'an owl', 'a crab']) h.add(t, 'new');
  assert.equal(h.older(at('a dragon that')).text, 'a crab'); assert.equal(h.older().text, 'an owl'); assert.equal(h.older().text, 'a wolf'); assert.equal(h.older(), null);
  assert.equal(h.newer().text, 'an owl'); assert.equal(h.newer().text, 'a crab'); assert.deepEqual(h.newer(), at('a dragon that')); assert.equal(h.newer(), null);
});
test('the text you just sent is still in the box, so the first step goes to the one before', () => { const h = new History(box()); h.add('a wolf', 'new'); h.add('an owl', 'new'); assert.equal(h.older(at('an owl')).text, 'a wolf'); assert.equal(h.newer().text, 'an owl'); assert.equal(h.newer(), null); });
test('each entry remembers whether it made or changed; unusable ones are passed over', () => { const h = new History(box()); h.add('a wolf', 'new'); h.add('make it red', 'edit'); assert.deepEqual(h.older(at('')), at('make it red', 'edit')); h.leave(); assert.equal(h.older(at(''), e => e.mode === 'new').text, 'a wolf'); });
test('it survives a reload, holds each text once and at most fifty, and forgives broken or forbidden storage', () => {
  const s = box(), h = new History(s); for (let i = 0; i < 70; i++) h.add('creature ' + i, 'new'); h.add('creature 60', 'new'); const again = new History(s); assert.equal(again.items.length, 50); assert.equal(again.items[0].text, 'creature 60'); assert.equal(again.items.filter(i => i.text === 'creature 60').length, 1);
  assert.deepEqual(new History(box('{oops')).items, []); assert.deepEqual(new History(box('[1,null,{"text":""},{"text":"x","mode":"odd"}]')).items, []); const no = new History(() => { throw new Error('forbidden'); }); no.add('a wolf', 'new'); assert.equal(no.older(at('')).text, 'a wolf');
});
test('the same request goes out once, until it has ended and a moment has passed', () => {
  let now = 0; const g = new Gate(600, () => now); assert(g.enter('a')); assert(!g.enter('a')); now = 5000; assert(!g.enter('a'), 'still being answered'); assert(g.enter('b'), 'other words may always replace it'); g.leave('a'); assert(!g.enter('b')); g.leave('b'); now += 700; assert(g.enter('b'), 'a deliberate second try');
  g.leave('b'); now += 200; assert(!g.enter('b'), 'the second click of a double click, after a very quick answer'); now += 600; assert(g.enter('b')); g.open(); assert(g.enter('b'), 'after Stop');
});
