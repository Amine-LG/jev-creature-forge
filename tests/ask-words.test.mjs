// Which words, typed while New is on, still mean the creature that stands there.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { SURPRISES } from '../static/ui/words.js';
const src = fs.readFileSync(new URL('../static/ui/ask.js', import.meta.url), 'utf8'), changes = new Function(src.match(/const IT = [\s\S]*?export const changes.*\n/)[0].replace('export ', '') + 'return changes;')();
test('words that can only mean a change', () => { for (const t of ['remove the glasses', 'Take off its sunglasses', 'take the hat off', 'make it fly', 'give him a hat', 'add wings', 'please make her taller', 'change its colour to red', 'put a hat on it', 'let it fly', 'turn it blue']) assert.ok(changes(t), t); });
test('and words for a new creature', () => { for (const t of ['a horse without a head', 'a dragon', 'make a dragon', 'an elephant who takes the bus', 'the group chat at 3 AM', 'give me a lion', 'addicted to coffee', 'a removal man', 'drop of water with legs', 'the sock that never came back', 'without words', 'a fly', '', ...SURPRISES]) assert.ok(!changes(t), t); });
