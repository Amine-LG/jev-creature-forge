// Jev deciding, shown as a tree that grows out of your words. Every question, option and number is one Jev was really asked or gave.
//
//   const tree = mountTree(el, { onLand, avoid })   el covers the page behind the dock. onLand(node): called when a winner lights up (for its sound).
//                                               avoid: a bar at the top of the page (a selector); the tree stays under it.
//   tree.start(words, { change, free })         words: exactly what was typed. free: { left, top, right, bottom }, what controls cover, in px.
//                                               change: true leaves the creature in sight and shows only a few answers beside it.
//   tree.add(event)                             { type: 'decisions', level, items: [rows as in ARCHITECTURE.md] }, one event for every level Jev has answered.
//                                               The older { stage, items: [{ id, ask, options, more, value, sure, second, source }] } is read as well.
//                                               An item without a value is a question on its way: it waits, and its answer later lights it up.
//   tree.forming(progress)                      0 to 1, whenever a real step of building is done.
//   tree.finish()                               the creature stands: what is still growing is skipped and the branches flow into it (half a second).
//   tree.stop()                                 gone at once.
//   tree.replay(items, { words, free })         the tree of a saved creature once more, level by level, slowly enough to read (1.5 s each), until stop(). items: the `tree` of its version put in one row
//                                               (tree.flatMap(s => s.items)), or fromDecisions(decisions) for older creatures.
// Only transforms and opacity move, all of it handed to the browser at once, so the page does no work per picture.
import { LEVELS, levelOf } from '../how/rows.js';
import { choose, fromDecisions, node, spoken, worth } from './read.js';
export { fromDecisions };
const HOLD = 1500, STEM = { about: 'What it is about', lives: 'How it lives', parts: 'Its parts', surface: 'Skin and character', second_look: 'A second look' };
const NS = 'http://www.w3.org/2000/svg', EASE = 'cubic-bezier(.2,.8,.2,1)', AT = { body: [0, .5], legs: [0, .86], tail: [-.3, .5], skin: [.1, .45], wings: [-.1, .25], head: [.25, .16], mind: [.25, .1], moves: [0, .7], place: [0, 1] };
const put = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }, percent = p => p >= .995 ? 'certain' : `${Math.max(1, Math.round(p * 100))}%`, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountTree(el, { onLand = () => {}, avoid = '.top' } = {}) {
  const veil = put('div', 'tw-veil'), frame = put('div', 'tw-frame'), crown = put('div', 'tw-crown'), live = put('p', 'tw-live'); live.setAttribute('role', 'status'); crown.setAttribute('aria-hidden', 'true'); el.classList.add('tw'); el.hidden = true; el.replaceChildren(veil, frame, live); frame.append(crown);
  let box, slots, used, nodes, taken, spare, timers = [], change = false, on = false, phone = false, keep = false, climbs = false, two = false, named = '', bud, trunk, reach = 0, said = 0, step = 0, busy = 0, size = .2;
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; }, waiting = () => Math.max(0, busy - performance.now());
  const move = (e, frames, { delay = 0, duration = 500, easing = EASE } = {}) => { if (calm()) { frames = frames.map(({ transform, ...f }) => f).filter(f => Object.keys(f).some(k => k !== 'offset')); if (frames.length < 2) return; duration = Math.min(duration, 160); } return e.animate(frames, { delay, duration, easing, fill: 'both' }); };
  // From where it is by then, not from where it is now: several levels may be on their way at once, and none may jump ahead of the one before.
  const onward = (e, frame, { delay = 0, duration = 500, easing = EASE } = {}) => { if (!calm()) e.animate([frame], { delay, duration, easing, fill: 'forwards' }); };

  // Where nodes may stand: on both sides of the place where the creature forms, from the words upwards. On a phone one above the other.
  function plan(free) {
    const W = el.clientWidth || innerWidth, H = el.clientHeight || innerHeight, wide = 214, tall = change ? 124 : 112; const bar = document.querySelector(avoid)?.getBoundingClientRect(); box = { x: free.left || 0, y: Math.max(free.top || 0, bar?.height && bar.top < H / 3 ? bar.bottom + 8 : 0) }; box.w = W - box.x - (free.right || 0); box.h = H - box.y - (free.bottom || 0); phone = box.w < 720; slots = []; used = 0;
    if (phone) { box.cx = 20; box.root = box.h - 6; const t = 94; for (let i = 0; i < (change ? 3 : 60); i++) slots.push({ x: 50, y: box.root - 104 - (i + 1) * t + 8, w: Math.min(340, box.w - 62), side: 1 }); return; }
    box.cx = box.w / 2; box.root = box.h - 8; two = box.w >= wide * 4 + 354; const gap = box.gap = Math.max(250, Math.min(430, box.w * .27, two ? box.w - wide * 4 - 104 : 430)), rows = Math.max(2, Math.floor((box.h - 16) / tall)) + (climbs ? 26 : 0), far = gap / 2 + wide + 40;
    for (let r = 0; r < rows; r++) { const y = box.h - 16 - (r + 1) * tall; for (const side of [-1, 1]) slots.push({ x: side < 0 ? box.cx - gap / 2 - wide : box.cx + gap / 2, y, w: wide, side }); if (two && (climbs || y - tall / 2 > 0)) for (const side of [-1, 1]) slots.push({ x: side < 0 ? box.cx - far - wide : box.cx + far, y: y - tall / 2, w: wide, side, out: true }); }
    if (change) slots = slots.filter(s => s.y < box.h * .8 && (!two || s.out)).slice(0, 5);
  }
  function draw(d, cls) { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('class', cls); p.setAttribute('d', d); s.append(p); return s; }
  function start(words, { change: only = false, free = {}, replay = false } = {}) {
    clear(); on = true; keep = replay; change = only; climbs = !change; named = ''; nodes = new Map(); taken = new Map(); spare = []; reach = said = step = busy = 0; size = .2; el.hidden = false; el.dataset.kind = change ? 'change' : 'new'; plan(free); el.classList.toggle('tw-phone', phone);
    Object.assign(frame.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px' }); if (change) return;      // the creature stays in sight, so the words are not said again over it
    move(veil, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); const h = box.root - 10;
    trunk = draw(`M-4 0C-3 ${-h * .2} -7 ${-h * .4} -2 ${-h * .6}S1 ${-h * .86} 0 ${-h}C2 ${-h * .86} 6 ${-h * .7} 2 ${-h * .6}S4 ${-h * .2} 4 0Z`, 'tw-trunk'); Object.assign(trunk.style, { left: box.cx + 'px', top: box.root + 'px' });
    bud = put('div', 'tw-bud'); const wide = phone ? box.w * .9 : Math.min(box.gap + 40, box.h * .62); Object.assign(bud.style, { width: wide + 'px', height: wide + 'px', left: (phone ? box.w / 2 : box.cx) - wide / 2 + 'px', top: box.h * .42 - wide / 2 + 'px' });
    const root = put('p', 'tw-root', words); root.dataset.long = words.length > 90 ? 2 : words.length > 38 ? 1 : 0; Object.assign(root.style, phone ? { left: '44px', width: box.w - 60 + 'px', bottom: '8px' } : { left: box.cx - box.gap / 2 + 14 + 'px', width: box.gap - 28 + 'px', bottom: '0' }); frame.prepend(bud); if (phone) crown.append(trunk, root); else { crown.before(trunk); frame.append(root); }      // beside a creature that forms, the words stay and the branches climb past them
    move(root, [{ opacity: 0, transform: 'translateY(16px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 420 }); move(bud, [{ opacity: 0, transform: 'scale(.12)' }, { opacity: .47, transform: 'scale(.2)' }], { duration: 900 }); grow(phone ? 110 : 130, 0);
  }
  function grow(to, delay) { if (!trunk || to <= reach) return; const h = box.root - 10; onward(trunk, { transform: `scaleY(${phone ? to / h : Math.min(1, to / h)})` }, { delay, duration: 620 }); reach = to; }

  function put_in(list, gap) {
    if (!list.length) return; const page = document.createDocumentFragment(), begin = waiting(); list.forEach((x, i) => place(x, slots[used++], page, begin + i * gap)); busy = performance.now() + begin + list.length * gap; crown.append(page);
    if (!(phone || climbs) || !used) return; const to = Math.max(0, 8 - Math.min(...slots.slice(Math.max(0, used - 4), used).map(s => s.y))); if (to > step) { const time = { delay: begin + 120, duration: Math.max(600, list.length * gap), easing: phone ? 'linear' : 'ease-in-out' }; onward(crown, { transform: `translateY(${to}px)` }, time);
      for (const h of nodes.values()) { if (h.gone || h.slot.y + to < box.h - (phone ? 84 : 100)) continue; h.gone = true; for (const e of [h.e, ...(h.lines || [])]) e.animate([{ opacity: 0 }], { ...time, duration: time.duration * .8, fill: 'forwards' }); } for (const e of crown.querySelectorAll('.tw-level')) if (e.offsetTop + to > box.h - 120) e.animate([{ opacity: 0 }], { ...time, fill: 'forwards' }); step = to; }      // the tree slides down as it grows, so the newest branch is always in view
  }
  function add(event) {
    if (!on || !Array.isArray(event?.items)) return; const fresh = []; let n = 0;
    for (const item of event.items) { const got = node(item), old = nodes.get(got.id); if (!old) fresh.push(got); else if (old.data.wait && !got.wait) answer(old, got, 60 * n++); }
    const room = slots.length - used, most = change ? room : Math.min(room, two ? (keep ? 8 : 6) : phone ? 6 : 4), picked = choose(fresh, most, climbs ? new Map() : taken); if (climbs) stem(picked, event.items); spare.push(...fresh.filter(x => !picked.includes(x))); put_in(picked, keep ? 70 : 130);
  }
  // The name of the level stands on the stem, under its first branches. The first level grows out of the words themselves.
  function stem(picked, items) {
    if (!picked.length || !used || phone) return; const count = {}; for (const i of items) if (picked.some(p => p.id === String(i.id))) { const l = levelOf(i); count[l] = (count[l] || 0) + 1; } const name = STEM[Object.keys(count).sort((a, b) => count[b] - count[a])[0]]; if (!name) return;
    used = Math.min(slots.length - picked.length, Math.ceil(used / (two ? 4 : 2)) * (two ? 4 : 2)); if (name === named) return; named = name; const e = put('p', 'tw-level', name); Object.assign(e.style, { left: box.cx - box.gap / 2 + 30 + 'px', width: box.gap - 60 + 'px', top: slots[used].y + 104 + 'px' }); crown.append(e); move(e, [{ opacity: 0 }, { opacity: 1 }], { delay: waiting() + 200, duration: 400 });
  }
  function place(data, slot, page, delay) {
    taken.set(data.branch, (taken.get(data.branch) || 0) + 1); const e = put('div', 'tw-node'), line = put('p', 'tw-win'), rest = put('p', 'tw-rest'), held = { data, e, line, rest, slot }; nodes.set(data.id, held); e.dataset.side = slot.side; e.dataset.from = data.from; Object.assign(e.style, { left: slot.x + 'px', top: slot.y + 'px', width: slot.w + 'px' }); e.append(put('p', 'tw-ask', data.ask), line, rest);
    // From the trunk to the winner, and a fainter one to the answer that came second: the road not taken.
    if (!change) { const x = slot.side < 0 ? slot.x + slot.w + 10 - box.cx : slot.x - 10 - box.cx, y1 = slot.y + 46, y0 = Math.min(box.root - (phone ? 30 : 78), y1 + (phone ? 26 : slot.out ? 54 : 44)), d = y1 - y0, [k, j] = slot.out ? [.14, .24] : [.3, .42], b = draw(`M0 0C${x * k} ${d * .3} ${x * j} ${d} ${x} ${d}`, 'tw-branch'), s = draw(slot.out ? `M${x * .93} ${d}C${x * .96} ${d} ${x * .96} ${d + 25} ${x} ${d + 25}` : `M${x * .6} ${d * .96}C${x * .76} ${d} ${x * .82} ${d + 24} ${x} ${d + 25}`, 'tw-branch tw-other');
      for (const t of [b, s]) Object.assign(t.style, { left: box.cx + 'px', top: y0 + 'px' }); s.style.opacity = 0; held.lines = [b, s]; page.append(s, b); grow(box.root - y0 + 8, delay); move(b, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { delay: delay + 80, duration: 460 }); }
    move(e, [{ opacity: 0, transform: `translateX(${slot.side < 0 ? 14 : -14}px)` }, { opacity: 1, transform: 'none' }], { delay: delay + 200, duration: 320 }); page.append(e);
    if (data.wait) { line.textContent = data.near.map(n => n.label).join(', ') || '…'; line.classList.add('tw-wait'); rest.textContent = data.more ? `and ${data.more} more` : ''; } else answer(held, data, delay + 420);
  }
  // First every option looks the same; then one lights up.
  function answer(held, data, delay) {
    held.data = data; const { line, rest, e } = held; e.dataset.from = data.from; line.className = 'tw-win'; line.dataset.long = data.win.length > 23 ? 2 : data.win.length > 17 ? 1 : 0;
    const lit = put('b', '', data.win), dim = put('i', '', data.win), word = put('span'), sure = put('small', '', data.from === 'words' && data.sure === null ? 'you said so' : data.from === 'tap' ? 'you chose it' : data.from === 'code' ? 'worked out' : data.sure === null ? '' : percent(data.sure) + (data.sure < .995 ? ' sure' : '')); word.append(dim, lit); line.replaceChildren(word);
    const second = data.near[0]?.second; const others = data.near.map(n => put('span', n.second ? 'tw-second' : '', `${n.second ? 'or ' : ''}${n.second ? n.label[0].toLowerCase() + n.label.slice(1) : n.label}${n.sure > .02 ? ' ' + percent(n.sure) : ''}`)), pair = put('span', 'tw-pair'); pair.append(sure, ...(second ? others.splice(0, 1) : [])); rest.replaceChildren(pair, ...others, data.more > 0 ? put('em', '', `+${data.more} more`) : '');
    move(word, [{ transform: 'scale(.7)' }, { transform: 'scale(1.06)', offset: .6 }, { transform: 'scale(1)' }], { delay, duration: 420 }); move(dim, [{ opacity: 1 }, { opacity: 0 }], { delay, duration: 200 }); move(lit, [{ opacity: 0 }, { opacity: 1 }], { delay, duration: 200 }); move(sure, [{ opacity: 0 }, { opacity: 1 }], { delay: delay + 160, duration: 240 });
    if (held.lines) { if (second) move(held.lines[1], [{ opacity: 0 }, { opacity: 1 }], { delay, duration: 300 }); held.lines[0].classList.add('tw-lit'); }
    if (!keep) later(() => { if (!on) return; swell(size + .035); onLand(data); const now = performance.now(), t = spoken(data); if (t && now - said > 1400) { said = now; live.textContent = t; } }, delay + 60);
  }
  // The place where the creature forms becomes brighter with every answer and every step of the building.
  function swell(to) { const next = Math.min(1, to); if (!bud || next <= size) return; move(bud, [{ transform: `scale(${size})`, opacity: .35 + size * .6 }, { transform: `scale(${next})`, opacity: .35 + next * .6 }], { duration: 600 }); size = next; }
  // Building takes a while: what there was no time for yet is told now, as long as there is room.
  function forming(p) { if (!on) return; swell(.45 + .55 * Math.min(1, Math.max(0, p || 0))); if (change || !spare.length) return; const more = choose(spare, Math.min(3, slots.length - used), taken); spare = spare.filter(x => !more.includes(x)); put_in(more, 220); }
  function finish() {
    if (!on) return; on = false; timers.forEach(clearTimeout); const last = [...nodes.values()].filter(h => h.data.win).pop(), end = (e, frame, duration, easing = 'ease-out') => e.animate([frame], { duration, easing, fill: 'forwards' }); if (last && said) live.textContent = spoken(last.data);
    for (const h of nodes.values()) { const [ax, ay] = AT[h.data.branch] || AT.body, x = (phone ? box.w * .5 + ax * 150 : box.cx + ax * box.gap) - h.slot.x - h.slot.w / 2, y = box.h * (.1 + ay * .66) - step - h.slot.y - 40; end(h.e, calm() ? { opacity: 0 } : { transform: `translate(${x}px,${y}px) scale(.25)`, opacity: 0 }, calm() ? 160 : 480, 'cubic-bezier(.5,0,.8,.4)'); for (const l of h.lines || []) end(l, { opacity: 0 }, 180); }
    for (const e of frame.querySelectorAll('.tw-root, .tw-trunk, .tw-level')) end(e, { opacity: 0 }, 260); if (bud) end(bud, { transform: 'scale(1.5)', opacity: 0 }, 520); if (!change) end(veil, { opacity: 0 }, 420); timers = [setTimeout(clear, 620)];
  }
  function clear() { on = false; timers.forEach(clearTimeout); timers = []; for (const a of el.getAnimations({ subtree: true })) a.cancel(); crown.replaceChildren(); frame.replaceChildren(crown); el.hidden = true; bud = trunk = null; }
  function replay(items, { words = '', free = {} } = {}) { 
    start(words, { free, replay: true }); swell(.5); const order = i => Number.isFinite(i.level) ? i.level : LEVELS.findIndex(l => l[0] === levelOf(i)), levels = new Map(); for (const i of items) if (worth(node(i)) > 0) levels.set(order(i), [...(levels.get(order(i)) || []), i]);
    const most = two ? 8 : phone ? 6 : 4, parts = [...levels].sort((a, b) => a[0] - b[0]).flatMap(([, l]) => Array.from({ length: Math.ceil(l.length / most) }, (_, k) => l.slice(k * most, (k + 1) * most)));
    const next = () => { const part = parts.shift(); if (!on || !part) return; add({ type: 'decisions', items: part }); later(next, part.length * 70 + 700 + HOLD); }; later(next, 450);      // one after the other, so a slow computer holds them just as long
  }
  return { start, add, forming, finish, stop: clear, replay, get shown() { return on ? [...nodes.values()].map(h => h.data) : []; } };
}
