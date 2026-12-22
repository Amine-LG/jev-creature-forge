// After "an elephant" is made, "make it blue" changes the elephant. The whole table of cases.
import assert from 'node:assert/strict'; import test from 'node:test'; import { meant } from '../static/ui/intent.js';
const made = { text: 'an elephant', mode: 'new' }, changed = { text: 'make it red', mode: 'edit' };
for (const [name, now, want] of [
  ['the old text, untouched, keeps the meaning it had', { mode: 'new', text: 'an elephant', last: made, own: true }, 'new'],
  ['something else is about the creature that stands there', { mode: 'new', text: 'make it blue', last: made, own: true }, 'edit'],
  ['the first letter is enough', { mode: 'new', text: 'm', last: made, own: true }, 'edit'],
  ['a longer version of the old text too', { mode: 'new', text: 'an elephant with wings', last: made, own: true }, 'edit'],
  ['typed back to the old text, it means what it meant', { mode: 'edit', text: ' an elephant ', last: made, own: true }, 'new'],
  ['you chose New by hand', { mode: 'new', text: 'a whale', last: made, own: true, hand: 'switch' }, 'new'],
  ['you chose Change by hand', { mode: 'edit', text: 'an elephant', last: made, own: true, hand: 'switch' }, 'edit'],
  ['words from the history keep their own meaning while you touch them up', { mode: 'new', text: 'a wolf with wings', last: made, own: true, hand: 'history' }, 'new'],
  ['after a change you go on changing', { mode: 'edit', text: 'make it blue', last: changed, own: true }, 'edit'],
  ['a ready-made creature: you came to make your own', { mode: 'new', text: 'a wolf', last: null, own: false }, 'new'],
  ['the last request failed: you are repairing the same words', { mode: 'new', text: 'an elefant', last: { text: 'an elefnt', mode: 'new' }, own: false }, 'new'],
  ['beside a ready-made creature "it" is that creature', { mode: 'new', base: 'new', text: 'make it blue', last: null, own: false }, 'edit'],
  ['so is a part you want gone', { mode: 'new', base: 'new', text: 'Remove the tail', last: null, own: false }, 'edit'],
  ['and back to an animal means a new one again', { mode: 'edit', base: 'new', text: 'a wolf', last: null, own: false }, 'new'],
  ['an animal with its own things is a new one', { mode: 'new', base: 'new', text: 'a wolf that guards its cub', last: null, own: false }, 'new'],
  ['"make me" asks for a new one', { mode: 'new', base: 'new', text: 'make me a dragon with its wings on fire', last: null, own: false }, 'new'],
  ['a failed change stays a change while you repair it', { mode: 'edit', base: 'edit', text: 'eight legs', last: { text: 'eigt legs', mode: 'edit' }, own: false }, 'edit'],
  ['an empty box decides nothing', { mode: 'new', text: '  ', last: made, own: true }, 'new'],
]) test(name, () => assert.equal(meant(now), want));
