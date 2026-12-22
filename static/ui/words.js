// Words the page offers. They are only ever things to ask for: what they mean is Jev's to decide.
export const DARES = ['Give it wings', 'Make it red', 'Give it eight legs', 'Turn it to glass', 'Cover it in moss', 'Give it a dinosaur head', 'Make it out of gold', 'Give it antlers', 'Give it a scorpion tail', 'Put it in armour', 'Make it older and thinner', 'Cover it in frost', 'Give it human arms', 'Make it purple'];

// Which parts these words are about, for the glow while Jev thinks. Corrected as soon as the answer is here.
const ABOUT = [[/\b(sting|tail)/, 'tail'], [/\b(antler|horn|crown|crest)/, 'horns'], [/\bwing/, 'wings'], [/\b(beak|bill)\b/, 'beak'], [/\b(muzzle|mouth|jaw|snout|nose|teeth|fang|tusk|whisker)/, 'muzzle'], [/\beye/, 'eyes'], [/\bears?\b/, 'ears'], [/\bmane\b/, 'mane'], [/\b(head|face|skull)/, 'head'], [/\b(neck|throat)/, 'neck'], [/\b(arm|hand|finger)s?\b/, 'arms'], [/\b(feet|foot|paw|hoo[fv]|claw|toe)/, 'feet'], [/\b(leg|tentacle|knee)/, 'legs'], [/\bfins?\b/, 'fin'], [/\bbelly|stomach|chest/, 'belly'], [/\bback\b/, 'back'], [/\b(body|torso)\b/, 'body']];
export const PARTS = ['head', 'muzzle', 'eyes', 'ears', 'neck', 'body', 'legs', 'feet', 'tail', 'coat', 'wings', 'horns', 'arms', 'belly', 'back', 'beak', 'fin', 'mane'];
const ELSEWHERE = /\b(put|place|move|take|bring|send|set|drop) (it|him|her|them)\b.*\b(in|on|under|into|to|inside|near)\b|\b(background|habitat|studio|scenery)\b/;
export const about = text => { const t = text.toLowerCase(), found = ABOUT.filter(([k]) => k.test(t)).map(([, p]) => p); return found.length ? found : ELSEWHERE.test(t) ? [] : PARTS; };

export const NAMES = { head: 'Head', muzzle: 'Mouth', beak: 'Beak', eyes: 'Eyes', ears: 'Ears', horns: 'Horns', mane: 'Mane', neck: 'Neck', body: 'Body', back: 'Back', belly: 'Belly', coat: 'Skin', wings: 'Wings', arms: 'Arms', legs: 'Legs', feet: 'Feet', tail: 'Tail', fin: 'Fin' };
export const PLACES = { swamp: 'Swamp', desert: 'Desert', forest: 'Forest', snow: 'Snow', water: 'Deep water', cave: 'Cave', ruins: 'Ruins', studio: 'Plain studio' };

// Quick changes for a tapped part: paint, size, one dare that belongs to it, one surface, and off with it.
export const PAINTS = { red: '#b3261e', gold: '#dba32a', green: '#4c8a3f', blue: '#2f63b0', pink: '#e88aa8', white: '#f4f1e6', black: '#22211f' };
const OWN = { head: [['Dinosaur head', 'give it a dinosaur head'], ['Owl head', 'give it an owl head'], ['Lion head', 'give it a lion head']], tail: [['Scorpion tail', 'give it a scorpion tail'], ['Fox tail', 'give it a fox tail']], horns: [['Antlers', 'give it antlers'], ['Bull horns', 'give it bull horns']], wings: [['Butterfly wings', 'give it butterfly wings'], ['Bat wings', 'give it bat wings'], ['Feathered wings', 'give it feathered wings']], legs: [['Eight legs', 'give it eight legs'], ['Longer', 'make its legs longer']], body: [['Give it wings', 'give it wings']], back: [['Give it wings', 'give it wings']], neck: [['Longer', 'make its neck longer']], ears: [['Rabbit ears', 'give it rabbit ears']] };
const SURFACES = [['Gold', 'out of gold'], ['Crystal', 'out of crystal'], ['Stone', 'out of stone'], ['Glass', 'out of glass']], COVERS = [['Moss', 'moss'], ['Frost', 'frost'], ['Armour', 'armour'], ['Flowers', 'flowers']], LOOSE = new Set(['tail', 'horns', 'wings', 'arms', 'mane', 'fin', 'ears']);
const pick = list => list[Math.floor(Math.random() * list.length)];
export function quick(part) {
  const it = part === 'coat' ? 'body' : part === 'muzzle' ? 'mouth' : part, them = `the ${it}`, own = OWN[part] && pick(OWN[part]), surface = pick(SURFACES), cover = pick(COVERS);
  if (part === 'eyes') return [['Bigger', 'make the eyes bigger'], ['Smaller', 'make the eyes smaller']];
  return [['Bigger', `make ${them} bigger`], ['Smaller', `make ${them} smaller`], ...(own ? [own] : []), pick([[surface[0], `make ${them} ${surface[1]}`], [cover[0], `cover ${them} in ${cover[1]}`]]), ...(LOOSE.has(part) ? [['Remove', `remove ${them}`]] : [])];
}

// Animals for "cross two": everyday names, in the order people look for them.
export const ANIMALS = ['human', 'wolf', 'red fox', 'fennec fox', 'lion', 'tiger', 'cheetah', 'house cat', 'brown bear', 'polar bear', 'giant panda', 'red deer', 'moose', 'horse', 'zebra', 'giraffe', 'sheep', 'goat', 'bison', 'elephant', 'rhinoceros', 'kangaroo', 'rabbit', 'red squirrel', 'otter', 'badger', 'raccoon', 'gorilla', 'chimpanzee', 'lemur', 'golden eagle', 'barn owl', 'raven', 'macaw', 'flamingo', 'ostrich', 'penguin', 'swan', 'peacock', 'toucan', 'dolphin', 'orca', 'great white shark', 'hammerhead shark', 'goldfish', 'crocodile', 'komodo dragon', 'chameleon', 'cobra', 'frog', 'axolotl', 'praying mantis', 'stag beetle', 'honey bee', 'monarch butterfly', 'tarantula', 'scorpion', 'crab', 'octopus', 'tyrannosaurus', 'velociraptor', 'triceratops'];
export const a = noun => `${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`;
export const crossed = (x, y) => { const t = `${a(x)} crossed with ${a(y)}`; return t[0].toUpperCase() + t.slice(1); };
export function two() { const x = pick(ANIMALS); let y = x; while (y === x) y = pick(ANIMALS); return [x, y]; }

const WHO = ['retired', 'very proud', 'nervous', 'sleepy', 'vain', 'grumpy', 'overconfident', 'suspicious', 'heartbroken', 'ancient', 'clumsy', 'dramatic'], WITH = ['butterfly wings', 'antlers', 'a scorpion tail', 'eight legs', 'bat wings', 'bull horns', 'the head of an owl', 'the head of a tyrannosaurus', 'the tail of a peacock'], OF = ['glass', 'gold', 'wet stone', 'crystal', 'ice', 'bark and moss', 'slime'], DOES = ['that guards a drowned library', 'that steals sandwiches', 'that has never lost an argument', 'that is afraid of its own feet', 'that sings to the moon', 'that thinks it is a horse', 'that eats thunderstorms', 'that collects lost umbrellas', 'that lives behind a waterfall'];
export function surprise() {
  const animal = pick(ANIMALS.slice(1)), t = pick([() => `${a(pick(WHO))} ${animal} with ${pick(WITH)}`, () => `${a(pick(WHO))} ${animal} ${pick(DOES)}`, () => `${a(animal)} made of ${pick(OF)} ${pick(DOES)}`, () => { const [x, y] = two(); return `${a(x)} crossed with ${a(y)} ${pick(DOES)}`; }, () => `${a(animal)} with ${pick(WITH)} ${pick(DOES)}`])(); return t[0].toUpperCase() + t.slice(1);
}
