// Do the words in the box change this creature or make a new one? One rule for every way the words can get there.
//   mode   what the switch says now             text   what is in the box          last    { text, mode } as it was last sent
//   own    a creature you made or changed stands there, and the last request is what made it so
//   base   what the switch said before these words
//   hand   you set the switch yourself for these words, or walked to them in the history
// After "an elephant" is made the box still says "an elephant". The moment you type anything else, you are talking about the elephant.
// Beside a ready-made creature you came to make your own, unless your words plainly speak about the one that stands there: "make it blue", "remove the tail".
const ORDER = /^(?!.*\b(me|us)\b)(please\s+|now\s+)*((make|turn|give|let|cover|paint|colou?r|dress|put|take|grow|shrink)\b.*\b(it|its)\b|(add|remove|change|swap|replace)\b)/i;
export function meant({ mode, text, last, own, hand, base = mode }) {
  text = String(text || '').trim(); if (hand || !text) return mode; if (!own) return ORDER.test(text) ? 'edit' : base; return last && text === last.text ? last.mode : 'edit';
}
