import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync, statSync } from 'node:fs';
import { withOrder, withShape, withSize, withoutPart } from '../static/ui/parts/orders.js';
test('the same kind of choice replaces the one before it, and the size stays with a new shape', () => {
  const a = [{ do: 'tail', from: 'lion' }, { do: 'scale', part: 'tail', by: 1.7 }, { do: 'paint', part: 'tail', value: 'gold' }], b = withOrder(a, { do: 'tail', from: 'tiger' });
  assert.deepEqual(b.map(o => o.do), ['paint', 'tail', 'scale']); assert.equal(b[1].from, 'tiger'); assert.equal(a.length, 3);
  assert.deepEqual(withOrder(b, { do: 'paint', part: 'tail', value: 'blue' }).filter(o => o.do === 'paint').map(o => o.value), ['blue']); assert.equal(withOrder(b, { do: 'paint', part: 'head', value: 'blue' }).length, 4);
});
test('darker and lighter add up, a size starts again from birth', () => {
  const d = { do: 'paint', part: 'body', value: 'darker' }; assert.equal(withOrder(withOrder([], d), d).length, 2); assert.equal(withOrder([{ ...d, value: 'gold' }], d).length, 2);
  assert.deepEqual(withSize([{ do: 'scale', part: 'legs', by: 2.4 }], 'legs', null), []); assert.equal(withSize([{ do: 'scale', part: 'legs', by: 2.4 }], 'legs', { do: 'scale', part: 'legs', by: .8 })[0].by, .8);
});
test('a described shape takes the place of the one before it', () => { const eyes = [{ do: 'scale', part: 'eyes', by: 1.6, who: 'you' }, { do: 'paint', part: 'eyes', value: 'mint' }]; assert.deepEqual(withShape([{ do: 'tail', from: 'lion' }, { do: 'scale', part: 'eyes', by: 1.6 }, eyes[1]], [{ do: 'count', part: 'eyes', n: 6 }], eyes).map(o => o.do), ['tail', 'count']); });
test('reset leaves out this part only', () => assert.deepEqual(withoutPart([1, 2, 3], [0, 2]), [2]));
test('the pictures are small and every one that is named is there', { skip: !existsSync(new URL('../static/parts/pictures.json', import.meta.url)) }, () => {
  const at = f => new URL('../static/parts/' + f, import.meta.url), { sheets } = JSON.parse(readFileSync(at('pictures.json'))); let all = 0;
  for (const [name, s] of Object.entries(sheets)) { all += statSync(at(name + '.webp')).size; assert.ok(Math.max(...Object.values(s.at)) < s.cols * s.rows, name); } assert.ok(all < 400 * 1024, `${all} bytes`);
});
