import assert from 'node:assert/strict'; import test from 'node:test';
const kept = {}; globalThis.localStorage = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; const { prefs, clean } = await import('../static/ui/prefs.js');
test('choices start sensible, are kept, and tell everyone once', () => {
  assert.deepEqual(prefs.get(), { quality: 'auto', background: 'full', sound: true, volume: .6, dance: 'auto' }); const heard = [], off = prefs.on(v => heard.push(v));
  prefs.set({ quality: 'high', volume: .25 }); assert.equal(heard.length, 1); assert.equal(heard[0].quality, 'high'); assert.equal(JSON.parse(kept['creature-forge-choices']).volume, .25);
  prefs.set({ quality: 'high' }); assert.equal(heard.length, 1, 'nothing new, nothing said'); off(); prefs.set({ sound: false }); assert.equal(heard.length, 1); assert.equal(prefs.get().sound, false); });
test('broken or unknown choices fall back one at a time', () => {
  assert.deepEqual(clean({ quality: 'ultra', background: 'off', sound: 'yes', volume: 7, dance: 'robot' }), { quality: 'auto', background: 'off', sound: true, volume: 1, dance: 'robot' }); for (const v of [null, 'x', [], 4]) assert.equal(clean(v).quality, 'auto'); assert.equal(clean({ volume: null }).volume, .6); });
