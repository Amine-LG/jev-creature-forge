// The rows of "How Jev made it", read from the saved answers. Nothing is made up here: every word in a sentence is an answer, every number is Jev's.
// No browser needed.
//
//   levels(tree)              → [{ level, title, says, rows }] in order, from `done.tree`, from one flat list of rows, or from the older items
//   summary(rows, words)      → [[ 'text' | { row, text } , …], …]: short sentences; the blanks are filled with real answers and point to their row
//   row.again                 → true when this answer only steered what was asked after it: to change it, Jev has to be asked again from there
//   forPart(rows, part)       → the rows that made this part, the most telling first
//   facts({ model, calls, ms, cost }, rows) → 'Jev 1 · 5 calls · 41 decisions · 3.2 s · $0.004'; what is not known is left out
//   settled(changes, parts)   → the parts an edit left alone
import { money } from '../money.js';
import { KIND, plainly, unquoted } from '../tree/read.js';
export const LEVELS = [['asked', 'What you asked for', 'Your words, read closely.'], ['about', 'What it is about', 'Before any shape: what it is for, and how it should feel.'], ['lives', 'How it lives', 'How it stands, moves and senses. Then the body that can do that.'], ['parts', 'Its parts', 'First the job of each part. Then the shape that does this job best.'], ['surface', 'Skin and character', 'What covers it, and what it is like to meet.'], ['second_look', 'A second look', 'Three complete designs side by side. Then: does it all belong together? The weakest part may change once.']];
const NAMED = { 1: 'asked', 2: 'lives', 3: 'parts', 4: 'surface', 5: 'second_look', request: 'asked', intent: 'asked', essence: 'about', words: 'asked', body: 'lives', regions: 'parts', region: 'parts', person: 'surface', check: 'second_look', coherence: 'second_look' };
const BY_ID = [['second_look', /^((again|fits|better|against)_|(habitat_fits|design|surprise)$)/], ['about', /^(purpose|feeling|feature|believable)$/], ['lives', /^(stands|moves|senses|body|joined|thing)$/], ['parts', /^(job|shape|other|whose)_/], ['surface', /^(skin|colou?r|second_colou?r|pattern|growth|size|weight|age|temper|voice|movement|dance|habitat|name|ratings?)$|^rate_/],
  ['asked', /^(kind|tells|group|animal|speaks|number|request|usual|rest|known)(_|$)|_(head|eyes|crown|arms|legs|tail|back|skin|body|coat|horns|ears|wings|neck|all)$/]];      // colour is a matter of taste, colour_head is what your words say about the head
const chance = v => Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null, tidy = t => unquoted(String(t ?? '')).replace(/_/g, ' ').replace(/\s+/g, ' ').trim(), upper = t => t ? t[0].toUpperCase() + t.slice(1) : t, SOURCES = ['jev', 'words', 'tap', 'code'], YES = { yes: 'Yes', no: 'No', true: 'Yes', false: 'No' };
export const levelOf = r => LEVELS.some(([k]) => k === r.level) ? r.level : BY_ID.find(([, x]) => x.test(r.id))?.[0] || NAMED[r.level] || NAMED[r.stage] || 'parts';

export function row(r) {
  const options = (r.options || []).map(o => typeof o === 'string' ? { key: o, text: upper(tidy(o)), p: null } : { key: String(o.key ?? o.id ?? o.text), text: upper(tidy(o.text ?? o.label ?? o.key ?? o.id)), p: chance(o.p ?? o.sure) }), won = r.winner ?? r.value, near = r.second && typeof r.second === 'object' ? r.second.key ?? r.second.value : r.second;
  const find = v => v === undefined || v === null || v === '' ? null : options.find(o => o.key === String(v)) || options.find(o => o.text === upper(tidy(v))) || null, win = find(won) || { key: String(won ?? ''), text: upper(tidy(YES[String(won).toLowerCase()] ?? won)), p: null }; if (win.p === null) win.p = chance(r.sure);
  if (!options.includes(win) && win.text) options.unshift(win); options.sort((a, b) => (b === win) - (a === win) || (b.p ?? 0) - (a.p ?? 0)); const second = find(near), source = SOURCES.includes(r.source) ? r.source : 'code';
  return { id: String(r.id), level: levelOf(r), region: r.region || null, part: r.part || null, ask: plainly(r.ask), options, win, second: second === win ? null : second, more: Number(r.more) || 0, state: ['clear', 'close', 'flat'].includes(r.state) ? r.state : second && second !== win && (win.p ?? 1) - (second.p ?? 0) < .15 ? 'close' : 'clear', source, did: tidy(r.did), rule: r.rule?.says ? { says: tidy(r.rule.says), became: r.rule.became ?? null } : null, again: /^(kind|group|animal|purpose|feeling|feature|believable|stands|moves|senses|body|joined|job|whose|number|speaks|rest|known)(_|$)/.test(r.id) && 'winner' in r, waits: won === undefined || won === null };
}
export function flat(tree = []) { return (tree || []).flatMap(x => Array.isArray(x?.items) ? x.items.map(i => ({ level: x.level ?? x.stage, ...i })) : x?.id ? [x] : []).map(row).filter(r => r.ask && r.win.text); }
export function levels(tree) { const rows = tree?.[0]?.win ? tree : flat(tree); return LEVELS.map(([level, title, says]) => ({ level, title, says, rows: rows.filter(r => r.level === level) })).filter(l => l.rows.length); }

// How sure Jev was, in words that need no explanation.
export const sureness = r => r.source === 'words' ? 'You said so' : r.source === 'tap' ? 'You chose it' : r.source === 'code' ? 'A fixed rule' : r.state === 'flat' ? 'Jev had no clear favourite' : r.win.p === null ? 'Jev chose' : r.win.p >= .93 ? 'Jev was certain' : r.state === 'close' ? 'A close call' : r.win.p >= .6 ? 'Jev was fairly sure' : 'Jev leaned this way';
export const percent = p => p === null ? '' : p >= .995 ? '100%' : p < .01 ? 'under 1%' : `${Math.round(p * 100)}%`;

const low = t => !t ? t : /^(I|[A-Z]{2,})\b/.test(t) ? t : t[0].toLowerCase() + t.slice(1), end = t => t.replace(/[.\s]+$/, ''), brief = (t, most = 90) => { t = end(t); if (t.length <= most) return t; const cut = t.slice(0, most), at = Math.max(cut.lastIndexOf(','), cut.lastIndexOf(' with '), cut.lastIndexOf(':')); return at > 24 ? t.slice(0, at).replace(/[,:;\s]+$/, '') : cut.replace(/\s+\S*$/, '') + '…'; };
const EMPTY = /^(none|nothing|no\b|unspecified|not mentioned|plain\b)/i, PLURAL = new Set(['eyes', 'arms', 'legs', 'horns', 'ears', 'wings', 'feet', 'tusks']), CALLED = { crown: 'top of its head', coat: 'skin' };
// A few sentences with blanks. A sentence is only said when every blank in it has a real answer.
export function summary(rows, words = '') {
  const by = new Map(rows.map(r => [r.id, r])), has = id => { const r = by.get(id); return r && !EMPTY.test(r.win.text) ? r : null; }, blank = (r, t = r.win.text) => ({ row: r.id, text: low(brief(t, 64)) }), out = [], say = (...parts) => out.push(parts);
  const kind = has('kind'), purpose = has('purpose'), feeling = has('feeling'), feature = has('feature'), body = has('body'), moves = has('moves');
  if (kind) say('Jev read your words as ', blank(kind, KIND[kind.win.key] || kind.win.text.split(/[,:]/)[0]), '.');
  const mood = feeling && blank(feeling, feeling.win.text.split(':')[0]); if (purpose && feeling) say('It is there to ', blank(purpose), ', and people should feel ', mood, '.'); else if (purpose) say('It is there to ', blank(purpose), '.'); else if (feeling) say('People should feel ', mood, ' when they meet it.');
  const sentence = moves && /^it /i.test(moves.win.text); if (body) say(purpose || feeling ? 'So Jev gave it ' : 'Jev gave it ', blank(body), ...(moves && !sentence ? [', to ', blank(moves)] : []), '.'); if (body && sentence) say({ row: moves.id, text: brief(moves.win.text, 64) }, '.');
  const shaped = rows.filter(r => /^(shape|other)_/.test(r.id) && !EMPTY.test(r.win.text) && !/not chosen|not to be seen/.test(r.did)).map(r => ({ r, job: has(r.id.replace(/^(shape|other)_/, 'job_')) })).sort((a, b) => !!b.job - !!a.job || (b.r.win.p ?? 0) - (a.r.win.p ?? 0)).slice(0, 2);
  for (const { r, job } of shaped) { const n = r.region || r.id.slice(6), name = CALLED[n] || n; if (job) say(`${n === 'crown' ? 'The' : 'Its'} ${name} ${PLURAL.has(n) ? 'are' : 'is'} there to `, blank(job), ', so it got ', blank(r), '.'); else say(`For its ${name}, Jev chose `, blank(r), '.'); }
  // A mixture: what came from whom.
  const called = r => CALLED[r.region] || r.region || r.id.replace(/^[a-z]+_/, ''), from = new Map(); for (const r of rows) if (r.id.startsWith('whose_') && /^that of /i.test(r.win.text)) { const who = r.win.text.replace(/^that of (?:the (?=an? ))?/i, ''); from.set(who, [...(from.get(who) || []), r]); }
  const several = (l, one) => l.flatMap((r, i) => [...(i ? [i === l.length - 1 ? ' and ' : ', '] : []), one(r)]); for (const [who, l] of from) say('Its ', ...several(l, r => ({ row: r.id, text: called(r) })), ` ${l.length > 1 || PLURAL.has(l[0].region) ? 'come' : 'comes'} from ${who}.`);
  const animals = rows.filter(r => /^animal_\d$/.test(r.id) && !EMPTY.test(r.win.text)); if (!from.size && !body && !shaped.length && animals.length) say('It takes after ', ...animals.slice(0, 3).flatMap((r, i, l) => [...(i ? [i === l.length - 1 ? ' and ' : ', '] : []), blank(r)]), '.');
  if (feature) say('What nobody should forget: ', blank(feature), '.');
  // The second look at the whole: one part may have changed, others were chosen again.
  const looked = rows.filter(r => r.id.startsWith('again_')), other = looked.find(r => /^at a second look|^so this took its place/i.test(r.did)), kept = looked.filter(r => r !== other && by.get(r.id.replace('again_', 'shape_'))?.win.key === r.win.key), its = r => ({ row: r.id, text: `its ${called(r)}` });
  const design = by.get('design'), whole = design?.options.length > 1; if (whole) say('Out of three complete designs, ', { row: design.id, text: /still right|surprising/i.test(design.did) && /another/i.test(design.did) ? 'the one that fits and surprises' : 'the one that fits best' }, ' was built.');
  if (other && whole) say('One thing did not go with the rest, so ', `its ${called(other)} became `, blank(other), '.'); else if (other) say('Then Jev looked at it as a whole: ', `its ${called(other)} became `, blank(other), ...(kept.length ? [', and ', ...several(kept, its), ' stayed'] : []), '.'); else if (kept.length) say('Then Jev looked at it as a whole and chose ', ...several(kept, its), ' again.');
  return out;
}

export const forPart = (rows, part) => rows.filter(r => r.part === part || r.region === part).sort((a, b) => (b.source === 'jev') - (a.source === 'jev') || LEVELS.findIndex(l => l[0] === b.level) - LEVELS.findIndex(l => l[0] === a.level));
export function facts({ model, calls, ms, cost } = {}, rows = []) {
  const n = rows.filter(r => r.source === 'jev').length;
  return [model && String(model).replace(/^jev-?/i, 'Jev ').replace(/^Jev $/, 'Jev'), calls > 0 && `${calls} ${calls === 1 ? 'call' : 'calls'}`, n && `${n} ${n === 1 ? 'decision' : 'decisions'} by Jev`, ms > 0 && `${(ms / 1000).toFixed(1)} s`, Number.isFinite(cost) && cost > 0 && money(cost)].filter(Boolean).join(' · ');
}
export const settled = (changes = [], parts = []) => { const touched = new Set(changes.flatMap(c => c.part ? [c.part] : [])); return parts.filter(p => !touched.has(p)); };
