import assert from 'node:assert/strict'; import test from 'node:test';
const { money, paid, paidLine, session, sessionLine } = await import('../static/ui/money.js');

test('small amounts are told as they are, and nothing is free', () => {
  assert.deepEqual([money(0), money(.00013), money(.000021), money(.0042), money(1.5)], ['Free', '$0.00013', '$0.000021', '$0.0042', '$1.50']);
});

test('what was just done, and what the creature cost until now', () => {
  const answered = { estimated_cost_usd: .00012, reported_cost_usd: null };
  assert.equal(paidLine(paid('new', answered), .00012), 'Made for $0.00012'); assert.equal(paidLine(paid('edit', answered), .0003), 'This change: $0.00012 · in all $0.00030');
  assert.equal(paidLine(paid('whatif', answered), 0), 'This change: $0.00012'); assert.equal(paidLine(paid('try', answered), .0003), 'Last try: $0.00012 · in all $0.00030');
  for (const how of ['panel', 'swap', 'whatif', 'plain']) assert.equal(paidLine(paid(how), .0003), 'This change: Free · in all $0.00030');
  assert.equal(paidLine(paid('open'), .0003), 'Opened: Free · made for $0.00030'); assert.equal(paidLine(paid('open')), 'Opened: Free'); assert.equal(paidLine(paid('panel')), 'This change: Free');
});

test('the session adds every answered call', () => {
  assert.equal(sessionLine(session.now), 'Jev this session: nothing yet'); let heard; session.on(now => { heard = sessionLine(now); });
  session.add({ calls: 1, cost_usd: .0001 }); session.add({ calls: 1, cost_usd: .00005 }); assert.equal(heard, 'Jev this session: $0.00015 for 2 calls');
});
