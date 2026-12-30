// Words the page offers. They are only ever things to ask for: what they mean is Jev's to decide.
// Two ideas at a time, one absurd and one beautiful, only for what this creature does not have yet, and never the ones just shown.
const kind = (ph, part) => ph?.parts?.[part]?.kind || '', head = (ph, animal) => (ph?.plan?.heads || []).some(h => h.part === `head_${animal}`), all = ph => [ph?.looks?.all?.material, ph?.looks?.all?.over?.kind].filter(Boolean);
const wears = (ph, id) => (ph?.worn || []).some(w => w.id === id);
export const ABSURD = [['Make it square', () => false], ['Give it a human face', ph => head(ph, 'human') || head(ph, 'woman')], ['Give it a dinosaur body', () => false], ['Give it gorilla arms', () => false], ['Give it octopus legs', ph => !!ph?.plan?.ring], ['Give it a shark head', ph => head(ph, 'white') || head(ph, 'shark')], ['Put it in a suit', ph => !!ph?.clothes || !!ph?.plan?.thing], ['Give it sunglasses', ph => wears(ph, 'dark_glasses')], ['Make it sleepy', () => false]];
export const BEAUTIFUL = [['Change it completely', () => false], ['Make it fly', ph => !!ph?.flies], ['Make it perfectly round', () => false], ['Turn it into a star', () => false], ['Give it dragonfly wings', ph => !!ph?.parts?.wings], ['Give it a peacock tail', ph => kind(ph, 'tail') === 'eyes'], ['Make it out of ice', ph => all(ph).includes('ice')], ['Cover it in feathers', ph => ph?.cover === 'feathers'], ['Give it a golden crown', ph => wears(ph, 'crown')], ['Give it silver stripes', ph => ph?.pattern === 'stripes']];
let shown = [];
export function dares(ph) { const one = list => { const fits = list.filter(([, has]) => !has(ph)).map(([t]) => t), fresh = fits.filter(t => !shown.includes(t)); return pick(fresh.length ? fresh : fits.filter(t => !shown.slice(0, 2).includes(t)).concat(fits.length < 2 ? fits : [])); }, two = [one(ABSURD), one(BEAUTIFUL)]; shown = [...two, ...shown].slice(0, 8); return two; }

// Which parts these words are about, for the glow while Jev thinks. Corrected as soon as the answer is here.
const ABOUT = [[/\b(trunk|proboscis)/, 'trunk'], [/\btusk/, 'tusks'], [/\b(shells?|humps?|quills?)\b/, 'shell'], [/\b(sting|tail)/, 'tail'], [/\b(antler|horn|crown|crest)/, 'horns'], [/\bwing/, 'wings'], [/\b(beak|bill)\b/, 'beak'], [/\b(muzzle|mouth|jaw|snout|nose|teeth|fang|whisker)/, 'muzzle'], [/\beye/, 'eyes'], [/\bears?\b/, 'ears'], [/\bmane\b/, 'mane'], [/\b(head|face|skull)/, 'head'], [/\b(neck|throat)/, 'neck'], [/\b(arm|hand|finger)s?\b/, 'arms'], [/\b(feet|foot|paw|hoo[fv]|claw|toe)/, 'feet'], [/\b(leg|tentacle|knee)/, 'legs'], [/\bfins?\b/, 'fin'], [/\bbelly|stomach|chest/, 'belly'], [/\bback\b/, 'back'], [/\b(body|torso)\b/, 'body']];
export const PARTS = ['head', 'muzzle', 'eyes', 'ears', 'neck', 'body', 'legs', 'feet', 'tail', 'coat', 'wings', 'horns', 'arms', 'belly', 'back', 'beak', 'fin', 'mane', 'trunk', 'tusks', 'shell'];
const ELSEWHERE = /\b(put|place|move|take|bring|send|set|drop) (it|him|her|them)\b.*\b(in|on|under|into|to|inside|near)\b|\b(background|habitat|studio|scenery)\b/;
export const about = text => { const t = text.toLowerCase(), found = ABOUT.filter(([k]) => k.test(t)).map(([, p]) => p); return found.length ? found : ELSEWHERE.test(t) ? [] : PARTS; };

export const NAMES = { head: 'Head', muzzle: 'Mouth', trunk: 'Trunk', tusks: 'Tusks', beak: 'Beak', eyes: 'Eyes', ears: 'Ears', horns: 'Horns', mane: 'Mane', neck: 'Neck', body: 'Body', back: 'Back', shell: 'Shell', belly: 'Belly', coat: 'Skin', wings: 'Wings', arms: 'Arms', legs: 'Legs', feet: 'Feet', tail: 'Tail', fin: 'Fin', place: 'Where it lives' };
// Some parts go by the kind this creature has. Without a kind it is the animal's own: an elephant's trunk, a turtle's shell.
const KINDS = { trunk: { snout: 'Snout', bill: 'Bill' }, shell: { hump: 'Hump', quills: 'Quills', plates: 'Plates' } };
export const called = (part, ph) => KINDS[part]?.[kind(ph, part)] || NAMES[part] || 'This part';
// The word to ask with: one the server knows for this part, whatever the bubble calls it.
export const asked = (part, ph) => part === 'coat' ? 'body' : part === 'muzzle' ? 'mouth' : part === 'shell' && ['hump', 'quills'].includes(kind(ph, part)) ? kind(ph, part) : part;
export const PLACES = { swamp: 'Swamp', desert: 'Desert', forest: 'Forest', snow: 'Snow', water: 'Deep water', cave: 'Cave', ruins: 'Ruins', volcano: 'Volcano', studio: 'Plain studio' };

// Quick changes for a tapped part: six paints, and three more: its size, one idea that differs each time, and off with it.
export const PAINTS = { red: '#b3261e', gold: '#dba32a', green: '#4c8a3f', blue: '#2f63b0', pink: '#e88aa8', white: '#f4f1e6', black: '#22211f' };
const OWN = { head: [['Dinosaur head', 'give it a dinosaur head'], ['Owl head', 'give it an owl head'], ['Lion head', 'give it a lion head']], tail: [['Scorpion tail', 'give it a scorpion tail'], ['Fox tail', 'give it a fox tail']], horns: [['Antlers', 'give it antlers'], ['Bull horns', 'give it bull horns']], wings: [['Butterfly wings', 'give it butterfly wings'], ['Bat wings', 'give it bat wings'], ['Feathered wings', 'give it feathered wings']], legs: [['Eight legs', 'give it eight legs'], ['Longer', 'make its legs longer']], body: [['Give it wings', 'give it wings']], back: [['Give it wings', 'give it wings'], ['Shell', 'give it a turtle shell'], ['Two humps', 'give it two humps']], neck: [['Longer', 'make its neck longer']], ears: [['Rabbit ears', 'give it rabbit ears'], ['Elephant ears', 'give it elephant ears']], muzzle: [['Trunk', 'give it the nose of an elephant']] };
const SURFACES = [['Gold', 'out of gold'], ['Crystal', 'out of crystal'], ['Stone', 'out of stone'], ['Glass', 'out of glass']], COVERS = [['Moss', 'moss'], ['Frost', 'frost'], ['Armour', 'armour'], ['Flowers', 'flowers']], LOOSE = new Set(['tail', 'horns', 'wings', 'arms', 'mane', 'fin', 'ears', 'trunk', 'tusks', 'shell']);
const pick = list => list[Math.floor(Math.random() * list.length)];
// now: the reason shown with the part. What it already is, or already has, is not offered again.
export function quick(part, now = '', ph = null) {
  const them = `the ${asked(part, ph)}`, has = l => new RegExp(`\\b${l.split(' ')[0]}`, 'i').test(now) || l === 'Trunk' && (!!ph?.parts?.trunk || head(ph, 'elephant')), own = pick((OWN[part] || []).filter(([l]) => !has(l))), surface = pick(SURFACES), cover = pick(COVERS);
  if (part === 'eyes') return [['Bigger', 'make the eyes bigger'], ['Smaller', 'make the eyes smaller']];
  const special = own && Math.random() < .6 ? own : pick([[surface[0], `make ${them} ${surface[1]}`], [cover[0], `cover ${them} in ${cover[1]}`]]);
  return [part === 'trunk' ? ['Longer', 'make its trunk longer'] : ['Bigger', `make ${them} bigger`], special, LOOSE.has(part) ? ['Remove', `remove ${them}`] : ['Smaller', `make ${them} smaller`]];
}

// What a new one could be, the best eight at the front. No animal and no part of a body is named, so everything you see is Jev's judgment. Eight mixtures for the end. Each was made with Jev and looked at.
export const IDEAS = [
  'a parking ticket that feels a little guilty', 'a lighthouse that is afraid of the dark', 'the email I should not have sent', 'a sunflower that prefers the night',
  'a kettle about to lose its temper', 'a gingerbread man who fears the rain', 'a traffic light with trust issues', 'a pineapple in sunglasses who is on holiday forever',
  'a bus that never stops', 'the small noise in the kitchen at 2 AM', 'a snowflake who looks like all the others', 'a library book forty years late',
  'the wind that stole my hat', 'a laptop with ninety tabs open', 'the last leaf of autumn, holding on', 'a boiled egg who cracks under pressure',
  'a compass that is always lost', 'a wardrobe full of secrets', 'a microwave that can\'t wait', 'a puddle that wants to be an ocean',
  'a vacuum cleaner that is afraid of dust', 'a mango on its first date', 'a goblin who returns lost wallets', 'a sandcastle waiting for the tide',
  'a croissant who feels fancy', 'a radio that only plays yesterday\'s news', 'a statue that blinked', 'a grandmother who is secretly a superhero',
];
export const MIXTURES = ['half zebra, half lobster', 'a flamingo crossed with a dinosaur', 'a camel with a toucan beak', 'a hippo with dragonfly wings', 'a polar bear with swan wings', 'a fox with a peacock tail', 'a wolf with deer antlers', 'a giraffe with butterfly wings'];
// The empty page shows the front of the list; two at a time, they go through it in order.
let turn = 0;
export function ideas(n, mixed = 0) { const from = mixed ? 0 : turn, some = Array.from({ length: n }, (_, i) => IDEAS[(from + i) % IDEAS.length]), odd = [...MIXTURES]; if (!mixed) turn = (turn + n) % IDEAS.length; for (let i = 0; i < mixed; i++) some.push(...odd.splice(Math.floor(Math.random() * odd.length), 1)); return some; }

// "Surprise me": a hundred sentences, those above among them, each tried with Jev and looked at. They come in any order, and none comes back before all of them had their turn, also after a reload.
export const SURPRISES = [...IDEAS, ...MIXTURES,
  'a raccoon who found your password', 'a koala after eleven coffees', 'a mole with a brand new pair of glasses', 'a panda with a cup of tea and no plans', 'an owl with a monocle who corrects your grammar',
  'a rooster who overslept', 'a donkey who won the horse race', 'a poodle who joined a biker gang', 'a moose stuck in a video call', 'homework that ate the dog',
  'an otter who reads the terms and conditions', 'a goat who climbed too high and won\'t admit it', 'a shopping trolley with one bad wheel', 'the leftover noodles at the back of the fridge', 'my neighbour\'s dog, the manager of the whole street',
  'a rabbit with a crocodile tail', 'an eagle with the legs of a horse', 'a crab who only walks forwards', 'a giraffe with a sore throat', 'a skunk who owns a perfume shop',
  'a beaver who built a skyscraper', 'a sheep who can\'t fall asleep', 'a porcupine who just wants to cuddle', 'a mouse who is not afraid of the cat', 'a gorilla who loves knitting',
  'a crow who collects shiny things', 'a camel who is always thirsty', 'a pug in a superhero cape', 'a cheetah stuck in traffic', 'a seal who wants applause for everything',
  'a wild boar at a tea party', 'a clock that is always five minutes late', 'a guitar with one string left', 'a garden gnome who escaped', 'a key that fits no door',
  'an onion that makes itself cry', 'a lemon trying to be sweet', 'a burger on a diet', 'a watermelon on its last summer day', 'an avocado that was ripe for ten minutes',
  'a doughnut searching for its missing middle', 'a dragon who is allergic to smoke', 'a yeti who loves hot chocolate', 'a robot butler who broke one plate', 'a knight who is afraid of horses',
  'a ninja who can\'t stop sneezing', 'a cat in a space suit', 'a mailbox that only gets bills', 'a hippo in a pink tutu', 'an ostrich who sells sunglasses',
  'a bulldog in a chef\'s hat', 'a frying pan that has had enough', 'a teddy bear who works the night shift', 'a rubber duck who wants to see the ocean', 'a robot gardener covered in flowers',
  'a tiger with dragonfly wings', 'a pelican who has eaten your lunch', 'a toucan who sells ice cream', 'an armadillo who takes everything personally', 'a snail with a golden shell',
  'a dragon covered in flowers', 'a rhino with butterfly wings', 'a strawberry who lifts weights', 'a wolf made of ice',
];
const HAD = 'creature-forge-surprises'; let had = [], unsaved = false;
export function surprise(store) {
  try { store ??= globalThis.localStorage; const kept = JSON.parse(store.getItem(HAD)); if (Array.isArray(kept) && !unsaved) had = kept; } catch { /* a browser that keeps nothing: remembered until the page closes */ }
  let left = SURPRISES.filter(t => !had.includes(t)); if (!left.length) { left = SURPRISES.filter(t => t !== had.at(-1)); had = []; }
  const one = pick(left); had = [...had, one]; try { store.setItem(HAD, JSON.stringify(had)); unsaved = false; } catch { unsaved = true; } return one;
}
