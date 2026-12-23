import test from 'node:test'; import assert from 'node:assert/strict'; 
import { withBack, withOrder, withShape, withSize, withoutPart } from '../static/ui/parts/orders.js';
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
test('on a back, each thing replaces only its own kind', () => {
  const a = withBack([{ do: 'back', kind: 'spine' }], [{ do: 'wings', kind: 'feathered' }, { do: 'count', part: 'wings', n: 6 }]);
  assert.deepEqual(withBack(a, [{ do: 'back', kind: 'sail' }]).map(o => o.kind || o.do), ['spine', 'feathered', 'count', 'sail']);
  assert.deepEqual(withBack(a, [{ do: 'wings', on: false }]), [{ do: 'back', kind: 'spine' }, { do: 'wings', on: false }]);
  assert.deepEqual(withBack(a, [{ do: 'back', on: false }])[2], { do: 'back', on: false });
});
