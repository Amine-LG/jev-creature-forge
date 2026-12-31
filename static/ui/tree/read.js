// What the tree shows, read from the answers themselves. Nothing is made up: a question, its options, the winner, and how sure Jev was.
// No browser needed.
// Answers that decided nothing one can see on the creature: they are in "How Jev made it", the growing tree leaves them out.
const ASIDE = /^(rate_|usual_|speaks_|names_|beyond$|on_it$|known_|rest$|group_|habitat_fits$)|_same$/;
const QUIET = /^(none|nothing|unspecified|not mentioned|no|false|neither|plain|ordinary)\b/i, upper = t => t ? t[0].toUpperCase() + t.slice(1) : t;
// Which branch a question belongs to, and with it the part of the body the branch grows into.
const PLACES = [['place', /home|habitat|climate|light_level|medium|place|weather/], ['moves', /dance|voice|move_|walk|gait|quickness|bearing|sound/], ['mind', /purpose|feeling|temper|menace|comfort|role|character|mood|lifestyle|diet|name|feature|wrong|believ|defence|display|age|life_stage/], ['head', /head|eye|ear(?!th)|mouth|muzzle|beak|horn|face|neck|crest|sense|mane|tusk|feeler|jaw/], ['wings', /wing|fin\b|fins|extras/], ['tail', /tail|sting/], ['legs', /stands|leg|feet|foot|arm(?!our|or)|limb|hand|contact|claw/], ['skin', /colou?r|pattern|surface|made_of|growth|skin|coat|marking|accent|material|wear|condition|garment|cover|paint|make_/]];
export const branch = item => item.part && PLACES.some(([p]) => p === item.part) ? item.part : PLACES.find(([, r]) => r.test(String(item.id).toLowerCase()))?.[0] || 'body';
// The long options of the first question, said short.
export const KIND = { idea: 'an idea', being: 'an invented being', mixture: 'a mixture', real: 'a real animal or person', role: 'a character with a story', animal: 'an animal', somebody: 'a person', legend: 'a being from tales', unknown: 'a being nobody has seen', thing: 'a thing' };
const cut = (t, most) => t.length <= most ? t : t.slice(0, most - 1).replace(/[\s,;:]+\S*$/, '') + '…', clean = t => unquoted(String(t ?? '')).replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
// Jev is asked about `description`, `edit_request` and so on; on the page those are your words.
export const unquoted = t => t.replace(/`(?:description|edit_request|request)` does\b/gi, 'your words do').replace(/`(?:description|edit_request|request)`/gi, 'your words').replace(/`/g, '');
// "Two arms: like a person's" is called "Two arms" here; the long form is for Jev.
export const short = (t, most = 34) => { t = clean(t).replace(/^something halfway between them$/i, 'Halfway between them'); if (t.length <= most) return upper(t); const first = t.split(/[:;(]|,\s|\.\s/)[0].trim(); return cut(upper(first.length > 1 ? first : t), most); };
const ITS = /\bthe ([\w ]+?) of (?:this creature|`creature`)/gi;
export function plainly(ask) {
  let t = String(ask || '').replace(/\bthe machine in `description`/gi, 'this machine').replace(/`description` itself\b/g, '`description`').replace(ITS, (m, part) => /\bits\b/.test(part) ? `the ${part}` : `its ${part}`).replace(/\bthis creature(?!'s)\b/gi, 'it').replace(/`creature`'s/g, 'its').replace(/`creature`/g, 'it')
    .replace(/\bthe creature(?:'s| in `?\w+`? has)?/gi, m => /'s/.test(m) ? 'its' : 'it').replace(/\bit in `?\w+`?/gi, 'it').replace(/`(?:description|edit_request|request)`/g, 'your words').replace(/\bdoes your words\b/gi, m => m[0] === 'D' ? 'Do your words' : 'do your words').replace(/`/g, '').replace(/\s+/g, ' ').trim();
  if (t.length > 130) { const main = t.split(/[:;]|,\s(?!and\b)/)[0]; if (main.length > 24 && /^(wh|how|is|do|if)/i.test(main)) t = main.replace(/[?.]*$/, '?'); } return upper(t);      // a question that goes on to list or explain its options: they are shown anyway
}

// A long question is told by the sentence that asks, and by its main part: "Whose chest does it have, directly below the neck?"
// The tree has room for two short lines. "The head of `creature` should above all watch in darkness. Which of these does that best and suits it?" is one question here.
const SAID = { meant: 'Do your words name a creature that exists?', tells: 'Is there more to it than one can see?', thing: 'Which thing could it be?', design: 'Which of the whole designs fits best?', surprise: 'Which of them would surprise you most?', against_one: 'Does a part of the first design not fit?', against_two: 'Does a part of the second design not fit?', against_three: 'Does a part of the third design not fit?', beyond: 'Do your words ask for something that cannot be made?', closest: 'Which thing comes closest to that?', on_it: 'Do your words put an object on it?', made_coat: 'What do your words say it is made of?', group_1: 'Which kind of animal or person comes first?', group_2: 'And which kind comes second?', group_3: 'And which kind comes third?' };
const LOOSE = /(?:\s+(?:in|on|at|its|the|an?|of|your|or|and|that|to|from|with))+$/i, whole = t => t.length <= 60 ? t : cut(t, 60).replace(/…$/, '').replace(LOOSE, '');          // cut short, a question does not end in "on its?"
const WHOLE = { one: 'The first design', two: 'The second design', three: 'The third design' };
function asking(t, id = '') {
  if (/^animal_\d$/.test(id)) return id === 'animal_1' ? 'Which animal or person is it?' : 'And which is the other one?'; t = String(t || '');
  if (SAID[id]) return SAID[id]; if (id === 'second_colour' && /^The machine in/.test(t)) return 'Which second colour stands out on it?';
  const worn = t.match(/\bwhat would (?:it|`creature`) ((?:wear|carry) (?:on|at|in|over|round|around) (?:its|the) [\w ]+)/i), again = t.match(/\bdid not go with the rest: (its [\w ]+?)\./i); if (worn) return `What would it ${worn[1]}?`; if (again) return `What goes better with the rest, for ${again[1]}?`; const job = t.match(/^(?:This creature's|The) ([\w ]+?)(?: of `?creature`?)? (?:is there to|are there to|should above all) (.+?)\. Which of these/i), change = t.match(/^If (?:its|the) ([\w ]+?)(?: of `?creature`?)? had to change/i);
  if (job) return cut(`Which ${job[1]} ${/s$/.test(job[1]) ? 'are' : 'is'} best to ${job[2]}`, 60).replace(/…?$/, m => m + '?'); if (change) return `Which other ${change[1]} would suit it better?`;
  t = plainly((t.split(/(?<=[.?!])\s+/).find(x => x.includes('?')) || t).replace(/\ba creature that is there to .+? (?=(?:hold|move|get|notice|sense|stand|walk)\b)/i, 'it ').replace(/, above all\?/, '?')); if (t.length <= 60) return t; const main = t.split(/[,:;]/)[0]; return main.length > 13 && /^(wh|how|is|does|do|in wh|on wh)/i.test(main) ? whole(main).replace(/[?…]*$/, '?') : cut(t, 60);
}
const bare = t => upper(t.replace(/^(?:an?|the)\s+(?=\S)/i, ''));

// One question as a node: { id, branch, ask, win, sure, near: [{ label, sure, second }], more, from, wait, quiet }.
export function node(item) {
  const chance = v => Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null, options = (item.options || []).map(o => typeof o === 'string' ? { label: o } : { label: /^(design|surprise)$/.test(item.id) && WHOLE[o.id ?? o.key] || (o.label ?? o.text ?? o.id ?? o.key), id: o.id ?? o.key, sure: chance(o.sure ?? o.p) }), value = item.winner ?? item.value, text = v => clean((options.find(o => o.id === v || o.label === v) || { label: v }).label);
  const wait = value === undefined || value === null, took = wait ? '' : text(value), won = item.id === 'kind' && KIND[value] || took, sure = item.sure ?? options.find(o => o.id === String(value))?.sure, next = item.second && (typeof item.second === 'object' ? { label: text(item.second.value ?? item.second.label), sure: chance(item.second.sure ?? item.second.p) } : { label: text(item.second), sure: null });
  const near = [...(next?.label && next.label !== took ? [{ ...next, second: true }] : []), ...options.map(o => ({ label: clean(o.label), sure: o.sure ?? null })).filter(o => o.label !== took && o.label !== next?.label).sort((a, b) => (b.sure ?? 0) - (a.sure ?? 0))], shown = near.slice(0, wait ? 3 : 2).map(n => ({ ...n, label: short(n.label, wait ? 32 : 21) }));
  return { id: String(item.id), branch: branch(item), ask: asking(item.ask, String(item.id)), win: item.id === 'kind' ? short(won, 48) : bare(short(won, 48)), sure: chance(sure), near: shown, more: near.length - shown.length + (Number(item.more) || 0), from: item.source || 'jev', wait, quiet: !wait && QUIET.test(won), aside: ASIDE.test(item.id) || /^(not needed|another shape came|only one part)/i.test(item.did || '') };
}
// The most telling answers first: something was really chosen, and it was Jev who chose. A close call is more interesting than a sure one.
export const worth = n => (n.aside ? -9 : n.quiet ? -2.4 : 0) + ({ jev: 3, words: 2, tap: 2 }[n.from] ?? -2) + (n.from === 'jev' && n.near[0]?.second ? .8 : 0) + ({ body: .9, head: .5, legs: .6, skin: .4, tail: .3, wings: .6, mind: .3, moves: .2, place: .35 }[n.branch] || 0);
const ORDER = ['body', 'legs', 'tail', 'skin', 'wings', 'head', 'mind', 'moves', 'place'];
export function choose(nodes, room, taken = new Map()) {
  const left = nodes.map((n, i) => ({ n, i })).filter(x => worth(x.n) > 0), out = [], seen = new Map(taken);
  while (out.length < room && left.length) { let best = 0, top = -1e9; left.forEach((x, k) => { const w = worth(x.n) - .7 * (seen.get(x.n.branch) || 0) - x.i * .001; if (w > top) { top = w; best = k; } }); const [x] = left.splice(best, 1); seen.set(x.n.branch, (seen.get(x.n.branch) || 0) + 1); out.push(x); }
  return out.sort((a, b) => ORDER.indexOf(a.n.branch) - ORDER.indexOf(b.n.branch) || a.i - b.i).map(x => x.n);
}
export const spoken = n => n.win ? `${n.from === 'words' ? n.sure === null ? 'You said' : 'Jev understood' : n.from === 'tap' ? 'You chose' : n.from === 'code' ? 'Worked out' : 'Jev chose'}: ${n.win.toLowerCase()}` : '';

// Creatures from before the tree was kept: the same items, read from the decisions they carry.
export function fromDecisions(decisions = []) {
  const named = v => v === true || v === 'true' ? 'Yes' : v === false || v === 'false' ? 'No' : clean(v);
  return decisions.filter(d => d?.gene && ['inferred', 'explicit', 'creative', 'user'].includes(d.origin) && d.value !== false && !QUIET.test(named(d.value))).map(d => {
    const p = Object.entries(d.probabilities || {}).filter(([, v]) => Number.isFinite(v)).sort((a, b) => b[1] - a[1]); if (typeof d.value === 'number' || p.length && p.every(([k]) => /^\d+$/.test(k))) return null;      // a level on a scale has no name here
    const value = String(d.value), rest = p.filter(([k]) => k !== value && named(k) !== named(d.value));      // the raw value is the key: it can be sent back to the server
    return { id: d.gene, ask: d.ask || d.label, options: p.map(([k, v]) => ({ id: k, label: named(k), sure: v })), value, sure: p.find(([k]) => k === value || named(k) === named(d.value))?.[1], second: rest[0]?.[1] >= .05 ? { value: rest[0][0], sure: rest[0][1] } : null, source: d.origin === 'explicit' ? 'words' : d.origin === 'user' ? 'tap' : 'jev' };
  }).filter(Boolean);
}
