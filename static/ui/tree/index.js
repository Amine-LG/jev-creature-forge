// Jev deciding, shown as a tree that grows out of your words. Every question, option and number is one Jev was really asked or gave.
//
//   const tree = mountTree(el, { onLand, onPick, avoid })   el covers the page behind the controls. onLand(node): called when a winner lights up (for its sound).
//                                               onPick(id): a branch of a finished tree was tapped. avoid: a bar at the top of the page (a selector); the tree stays under it.
//   tree.start(words, { change, free })         words: exactly what was typed. free: { left, top, right, bottom }, what controls cover, in px.
//                                               change: true leaves the creature in sight and shows only a few answers beside it.
//   tree.add(event)                             { type: 'decisions', level, items: [rows as in ARCHITECTURE.md] }, one event for every level Jev has answered.
//                                               The older { stage, items: [{ id, ask, options, more, value, sure, second, source }] } is read as well.
//                                               An item without a value is a question on its way: it waits, and its answer later lights it up.
//   tree.forming(progress)                      0 to 1, whenever a real step of building is done.
//   tree.finish()                               the creature stands: what is still growing is skipped and the branches flow into it (half a second).
//   tree.stop()                                 gone at once.
//   tree.show(levels, { words, free, note })    the whole tree of a saved creature at once, to read. levels: the `tree` of its version, or [{ items }]. note: said when there is nothing.
//   tree.replay(items, { words, free })         the same tree once more, level by level, slowly enough to read (1.5 s each), until stop().
//   tree.fit(free)                              the page has another size (the keyboard closed, the phone was turned): the same tree in the new place.
//   tree.reading                                true when somebody scrolled away from the newest answer: whoever ends the tree should ask first.
// It is a real scroller: at any moment, also while it grows, it goes up and down like every page. It follows the newest answer by itself until
// somebody scrolls; then it holds still and offers "Latest". Only transforms and opacity move, all of it handed to the browser at once.
import { LEVELS, levelOf } from '../how/rows.js';
import { choose, fromDecisions, node, spoken, worth } from './read.js';
export { fromDecisions };
const HOLD = 1500, ROW = 104, NAME = 44, STEM = { about: 'What it is about', lives: 'How it lives', parts: 'Its parts', surface: 'Skin and character', second_look: 'A second look' };
const NS = 'http://www.w3.org/2000/svg', EASE = 'cubic-bezier(.2,.8,.2,1)', AT = { body: [0, .5], legs: [0, .86], tail: [-.3, .5], skin: [.1, .45], wings: [-.1, .25], head: [.25, .16], mind: [.25, .1], moves: [0, .7], place: [0, 1] };
const put = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }, percent = p => p >= .995 ? 'certain' : `${Math.max(1, Math.round(p * 100))}%`, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountTree(el, { onLand = () => {}, onPick = null, avoid = '.top' } = {}) {
  const veil = put('div', 'tw-veil'), frame = put('div', 'tw-frame'), long = put('div', 'tw-long'), crown = put('div', 'tw-crown'), live = put('p', 'tw-live'), latest = put('button', 'tw-latest', 'Latest'); live.setAttribute('role', 'status'); latest.type = 'button'; latest.hidden = true; el.classList.add('tw'); el.hidden = true; long.append(crown); frame.append(long); el.replaceChildren(veil, frame, latest, live);
  let box, slots, used, nodes, taken, timers = [], change = false, on = false, phone = false, keep = false, two = false, still = false, named = '', bud, trunk, reach = 0, said = 0, busy = 0, size = .2, high = 0, column = 0, follows = true, history = [], began = null, W = 0, H = 0;
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; }, waiting = () => Math.max(0, busy - performance.now());
  const move = (e, frames, { delay = 0, duration = 500, easing = EASE } = {}) => { if (still) return; if (calm()) { frames = frames.map(({ transform, ...f }) => f).filter(f => Object.keys(f).some(k => k !== 'offset')); if (frames.length < 2) return; duration = Math.min(duration, 160); } return e.animate(frames, { delay, duration, easing, fill: 'both' }); };

  // The words stand at the foot and the scroller begins there, so what grows on top never moves what is being read.
  const top = () => frame.scrollHeight - frame.clientHeight, there = () => -frame.scrollTop >= top() - 48;
  // It glides by itself, to a distance from the foot: the browser's own smooth scrolling is thrown off its aim when the tree grows on the way.
  let aim = null, step = 0, last = 0;
  function follow(id) { if (!follows || change) return; const seat = nodes?.get(id)?.slot; aim = seat ? Math.min(0, seat.y - 26) : -top(); if (still || calm()) { frame.scrollTop = aim; aim = null; return; } cancelAnimationFrame(step); last = performance.now(); step = requestAnimationFrame(glide); }
  function glide(now) { if (aim === null || !on) return; const to = Math.max(aim, -top()), left = to - frame.scrollTop, part = 1 - Math.exp(-Math.min(60, Math.max(8, now - last)) / 130); last = now; if (Math.abs(left) < 1.5) { frame.scrollTop = to; aim = null; return; } frame.scrollTop += Math.sign(left) * Math.max(1, Math.abs(left) * part); step = requestAnimationFrame(glide); }
  function hold(yes) { follows = !yes; if (yes) aim = null; latest.hidden = !yes || !on; }
  // Only a person's own movement counts: a finger, the wheel, the keys, the bar at the side.
  let hand = 0; const touched = e => { hand = performance.now(); if (aim !== null && /wheel|touchmove/.test(e.type) && !there()) hold(true); };
  for (const e of ['wheel', 'touchmove', 'pointerdown', 'keydown']) frame.addEventListener(e, touched, { passive: true }); frame.tabIndex = 0; frame.setAttribute('aria-label', 'Jev’s decisions');
  frame.addEventListener('scroll', () => { if (!on || change) return; if (there()) hold(false); else if (performance.now() - hand < 900) { hand = performance.now(); hold(true); } }, { passive: true });
  latest.addEventListener('click', () => { hand = 0; hold(false); follow(); });

  // Where nodes may stand: on both sides of the stem, from the words upwards. On a phone one above the other.
  function plan(free) {
    W = el.clientWidth || innerWidth; H = el.clientHeight || innerHeight; const tall = 124, bar = document.querySelector(avoid)?.getBoundingClientRect(); box = { x: free.left || 0, y: Math.max(free.top || 0, bar?.height && bar.top < H / 3 ? bar.bottom + 8 : 0) }; box.w = W - box.x - (free.right || 0); box.h = Math.max(120, H - box.y - (free.bottom || 0)); phone = box.w < 720; slots = []; used = 0;
    box.root = box.h - (phone ? change ? 6 : 64 : 8);          // under the words of a phone there is room for "Latest"
    two = !phone && box.w >= 1210; const wide = box.wide = phone ? 214 : Math.round(Math.min(250, two ? (box.w - 354) / 4 : (box.w - 270) / 2)); box.cx = phone ? 20 : box.w / 2; box.gap = Math.max(250, Math.min(430, box.w * .27, two ? box.w - wide * 4 - 104 : 430)); column = 0; if (!change) return;
    if (phone) { for (let i = 0; i < 3; i++) slots.push({ x: 50, y: box.root - 104 - (i + 1) * 94 + 8, w: Math.min(340, box.w - 62), side: 1 }); return; }
    const far = box.gap / 2 + wide + 40; for (let r = 0; r < Math.max(2, Math.floor((box.h - 16) / tall)); r++) { const y = box.h - 16 - (r + 1) * tall; for (const side of [-1, 1]) slots.push({ x: side < 0 ? box.cx - box.gap / 2 - wide : box.cx + box.gap / 2, y, w: wide, side }); if (two && y - tall / 2 > 0) for (const side of [-1, 1]) slots.push({ x: side < 0 ? box.cx - far - wide : box.cx + far, y: y - tall / 2, w: wide, side, out: true }); }
    slots = slots.filter(s => s.y < box.h * .8 && (!two || s.out)).slice(0, 5);
  }
  // The next free place, above everything that stands already.
  function next() {
    if (change) return slots[used++]; used++; if (phone) { high -= ROW; return { x: 50, y: high, w: Math.min(440, box.w - 62), side: 1 }; }
    const k = column++ % (two ? 4 : 2), side = k % 2 ? 1 : -1, out = k > 1, far = box.gap / 2 + box.wide + 40; if (!k) high -= 126; return { x: out ? (side < 0 ? box.cx - far - box.wide : box.cx + far) : side < 0 ? box.cx - box.gap / 2 - box.wide : box.cx + box.gap / 2, y: out ? high - 63 : high, w: box.wide, side, out };
  }
  function draw(d, cls) { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; }
  function start(words, { change: only = false, free = {}, replay = false, whole = false } = {}) {
    clear(); on = true; keep = replay; change = only; still = whole; began = [words, { change: only, replay, whole }]; began.free = free; history = []; named = ''; nodes = new Map(); taken = new Map(); reach = said = busy = 0; size = .2; hold(false); el.hidden = false; veil.style.opacity = ''; el.dataset.kind = change ? 'change' : 'new'; el.toggleAttribute('data-whole', whole); plan(free); el.classList.toggle('tw-phone', phone);
    Object.assign(frame.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px' }); Object.assign(crown.style, { height: box.h + 'px' }); latest.style.bottom = H - box.y - box.h + (phone ? 10 : 20) + 'px'; long.style.height = box.h + 'px'; if (change) return;      // the creature stays in sight, so the words are not said again over it
    veil.style.opacity = 1; move(veil, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); const h = box.root - 10;
    trunk = draw(`M-4 0C-3 ${-h * .2} -7 ${-h * .4} -2 ${-h * .6}S1 ${-h * .86} 0 ${-h}C2 ${-h * .86} 6 ${-h * .7} 2 ${-h * .6}S4 ${-h * .2} 4 0Z`, 'tw-trunk'); Object.assign(trunk.style, { left: box.cx + 'px', top: box.root + 'px' });
    bud = put('div', 'tw-bud'); const wide = phone ? box.w * .9 : Math.min(box.gap + 40, box.h * .62); Object.assign(bud.style, { width: wide + 'px', height: wide + 'px', left: box.x + (phone ? box.w / 2 : box.cx) - wide / 2 + 'px', top: box.y + box.h * .42 - wide / 2 + 'px' }); veil.after(bud); if (whole) bud.style.opacity = 0;
    const root = put('p', 'tw-root', words); root.dataset.long = words.length > 160 ? 3 : words.length > 90 ? 2 : words.length > 38 ? 1 : 0; Object.assign(root.style, phone ? { left: '44px', width: box.w - 60 + 'px', bottom: '66px' } : { left: box.cx - Math.min(620, box.w - 40) / 2 + 'px', width: Math.min(620, box.w - 40) + 'px', bottom: '0' }); crown.append(trunk, root);
    high = box.root - Math.max(phone ? 78 : 96, root.offsetHeight + (phone ? 14 : 22)); box.foot = box.root - high; move(root, [{ opacity: 0, transform: 'translateY(16px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 420 }); move(bud, [{ opacity: 0, transform: 'scale(.12)' }, { opacity: .47, transform: 'scale(.2)' }], { duration: 900 }); if (!phone) grow(box.foot + 20, 0); else grow(Math.max(70, box.foot), 0);
  }
  // A stem as long as the tree: it is stretched, never drawn again.
  function grow(to, delay) { if (!trunk || to <= reach) return; const h = box.root - 10, end = `scaleY(${to / h})`; if (still) trunk.style.transform = end; else if (!calm()) trunk.animate([{ transform: end }], { delay, duration: 620, easing: EASE, fill: 'forwards' }); else trunk.style.transform = end; reach = to; }

  function put_in(list, gap) {
    if (!list.length) return; const page = document.createDocumentFragment(), begin = still ? 0 : waiting(); let n = 0; for (const x of list) { const seat = next(); if (!seat) break; const quiet = still; still ||= !!x.aside_; const at = begin + (x.aside_ ? 0 : n++ * gap); place(x, seat, page, at); still = quiet; if (!still && !x.aside_ && !change) nodes.get(x.id).e.animate([], { duration: at + 400 }).finished.then(() => follow(x.id), () => {}); } if (!still) busy = performance.now() + begin + n * gap; crown.append(page);
    if (change) return; const over = Math.max(0, 26 - (high - (two ? 63 : 0))); long.style.height = box.h + over + 'px';      // it grows at the top; every new branch comes into view as it lands, by the clock of the pictures, so on a slow phone the view never runs ahead of it.
  }
  function add(event) {
    if (!on || !Array.isArray(event?.items)) return; history.push(event); const fresh = []; let n = 0;
    for (const item of event.items) { const got = node(item), old = nodes.get(got.id); if (!old) fresh.push(got); else if (old.data.wait && !got.wait) answer(old, got, 60 * n++); }
    if (change) { put_in(choose(fresh, slots.length - used, taken), 130); return; }
    // Everything that was decided stands in the tree. The most telling answers come last, one after the other, where somebody who only watches sees them.
    const all = choose(fresh, 99), told = new Set(choose(fresh, keep ? (two ? 8 : 6) : two ? 8 : phone ? 6 : 4).map(x => x.id)), aside = all.filter(x => !told.has(x.id)); for (const x of aside) x.aside_ = true; stem(all, event); put_in([...aside, ...all.filter(x => told.has(x.id))], keep ? 70 : 130);
  }
  // Every level says its name under its first branches. The first one grows out of the words themselves.
  function stem(picked, event) {
    if (!picked.length) return; const count = {}; for (const i of event.items) if (picked.some(p => p.id === String(i.id))) { const l = levelOf(i); count[l] = (count[l] || 0) + 1; } const name = STEM[Object.keys(count).sort((a, b) => count[b] - count[a])[0]]; if (!name || name === named) return; named = name; const e = put('p', 'tw-level', name); column = 0;
    if (phone) { if (used) high -= NAME; Object.assign(e.style, { left: '44px', width: box.w - 56 + 'px', top: high + 6 + 'px' }); if (!used) return; } else { if (used) high -= 26; Object.assign(e.style, { left: box.cx - box.gap / 2 + 30 + 'px', width: box.gap - 60 + 'px', top: high - 8 + 'px' }); if (!used) return; }
    crown.append(e); move(e, [{ opacity: 0 }, { opacity: 1 }], { delay: waiting() + 200, duration: 400 });
  }
  function place(data, slot, page, delay) {
    taken.set(data.branch, (taken.get(data.branch) || 0) + 1); const e = put('div', 'tw-node'), line = put('p', 'tw-win'), rest = put('p', 'tw-rest'), held = { data, e, line, rest, slot }; nodes.set(data.id, held); e.dataset.side = slot.side; e.dataset.from = data.from; e.dataset.id = data.id; Object.assign(e.style, { left: slot.x + 'px', top: slot.y + 'px', width: slot.w + 'px' }); e.append(put('p', 'tw-ask', data.ask), line, rest);
    // From the trunk to the winner, and a fainter one to the answer that came second: the road not taken.
    if (!change) { const x = slot.side < 0 ? slot.x + slot.w + 10 - box.cx : slot.x - 10 - box.cx, y1 = slot.y + 48, y0 = Math.min(box.root - (phone ? 30 : 78), y1 + (phone ? 26 : slot.out ? 54 : 44)), d = y1 - y0, [k, j] = slot.out ? [.14, .24] : [.3, .42], b = draw(`M0 0C${x * k} ${d * .3} ${x * j} ${d} ${x} ${d}`, 'tw-branch'), s = draw(slot.out ? `M${x * .93} ${d}C${x * .96} ${d} ${x * .96} ${d + 25} ${x} ${d + 25}` : `M${x * .6} ${d * .96}C${x * .76} ${d} ${x * .82} ${d + 24} ${x} ${d + 25}`, 'tw-branch tw-other');
      for (const t of [b, s]) Object.assign(t.style, { left: box.cx + 'px', top: y0 + 'px' }); s.style.opacity = 0; held.lines = [b, s]; page.append(s, b); grow(box.root - y0 + 8, delay); move(b, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { delay: delay + 80, duration: 460 }); }
    move(e, [{ opacity: 0, transform: `translateX(${slot.side < 0 ? 14 : -14}px)` }, { opacity: 1, transform: 'none' }], { delay: delay + 200, duration: 320 }); page.append(e);
    if (onPick && !change && began[1].whole) { e.tabIndex = 0; e.setAttribute('role', 'button'); e.addEventListener('click', () => onPick(data.id)); e.addEventListener('keydown', k => { if (k.key === 'Enter' || k.key === ' ') { k.preventDefault(); onPick(data.id); } }); }
    if (data.wait) { line.textContent = data.near.map(n => n.label).join(', ') || '…'; line.classList.add('tw-wait'); rest.textContent = data.more ? `and ${data.more} more` : ''; } else answer(held, data, delay + 420);
  }
  // First every option looks the same; then one lights up.
  function answer(held, data, delay) {
    held.data = data; const { line, rest, e } = held; e.dataset.from = data.from; line.className = 'tw-win'; line.dataset.long = data.win.length > 23 ? 2 : data.win.length > 17 ? 1 : 0;
    const lit = put('b', '', data.win), word = put('span'), sure = put('small', '', data.from === 'words' && data.sure === null ? 'you said so' : data.from === 'tap' ? 'you chose it' : data.from === 'code' ? 'worked out' : data.sure === null ? '' : percent(data.sure) + (data.sure < .995 ? ' sure' : '')); word.append(lit); line.replaceChildren(word);
    const second = data.near[0]?.second; const others = data.near.map(n => put('span', n.second ? 'tw-second' : '', `${n.second ? 'or ' : ''}${n.second ? n.label[0].toLowerCase() + n.label.slice(1) : n.label}${n.sure > .02 ? ' ' + percent(n.sure) : ''}`)), pair = put('span', 'tw-pair'); if (sure.textContent) pair.append(sure); pair.append(...(second ? others.splice(0, 1) : [])); rest.replaceChildren(pair, ...others, data.more > 0 ? put('em', '', `+${data.more} more`) : '');
    if (held.lines) { held.lines[0].classList.add('tw-lit'); if (second) { if (still || calm()) held.lines[1].style.opacity = 1; else move(held.lines[1], [{ opacity: 0 }, { opacity: 1 }], { delay, duration: 300 }); } }
    if (still) return; const dim = put('i', '', data.win); word.prepend(dim); move(word, [{ transform: 'scale(.7)' }, { transform: 'scale(1.06)', offset: .6 }, { transform: 'scale(1)' }], { delay, duration: 420 }); move(dim, [{ opacity: 1 }, { opacity: 0 }], { delay, duration: 200 }); move(lit, [{ opacity: 0 }, { opacity: 1 }], { delay, duration: 200 }); move(sure, [{ opacity: 0 }, { opacity: 1 }], { delay: delay + 160, duration: 240 });
    if (!keep) later(() => { if (!on) return; swell(size + .035); onLand(data); const now = performance.now(), t = spoken(data); if (t && now - said > 1400) { said = now; live.textContent = t; } }, delay + 60);
  }
  // The place where the creature forms becomes brighter with every answer and every step of the building.
  function swell(to) { const next = Math.min(1, to); if (!bud || next <= size) return; move(bud, [{ transform: `scale(${size})`, opacity: (.35 + size * .6) * .7 }, { transform: `scale(${next})`, opacity: (.35 + next * .6) * .7 }], { duration: 600 }); size = next; }
  function forming(p) { if (on) swell(.45 + .55 * Math.min(1, Math.max(0, p || 0))); }
  function finish() {
    if (!on) return; on = false; latest.hidden = true; timers.forEach(clearTimeout); const last = [...nodes.values()].filter(h => h.data.win).pop(), end = (e, frame, duration, easing = 'ease-out') => e.animate([frame], { duration, easing, fill: 'forwards' }); if (last && said) live.textContent = spoken(last.data); const high_ = long.offsetHeight - box.h - (top() + frame.scrollTop);      // from the place in the tree to the place on screen
    for (const h of nodes.values()) { const y0 = h.slot.y + high_; if (y0 < -120 || y0 > box.h) { h.e.style.visibility = 'hidden'; for (const l of h.lines || []) l.style.visibility = 'hidden'; continue; } const [ax, ay] = AT[h.data.branch] || AT.body, x = (phone ? box.w * .5 + ax * 150 : box.cx + ax * box.gap) - h.slot.x - h.slot.w / 2, y = box.h * (.1 + ay * .66) - y0 - 40; end(h.e, calm() ? { opacity: 0 } : { transform: `translate(${x}px,${y}px) scale(.25)`, opacity: 0 }, calm() ? 160 : 480, 'cubic-bezier(.5,0,.8,.4)'); for (const l of h.lines || []) end(l, { opacity: 0 }, 180); }
    for (const e of crown.querySelectorAll('.tw-root, .tw-trunk, .tw-level')) end(e, { opacity: 0 }, 260); if (bud) end(bud, { transform: 'scale(1.5)', opacity: 0 }, 520); if (!change) end(veil, { opacity: 0 }, 420); timers = [setTimeout(clear, 620)];
  }
  function clear() { on = false; aim = null; follows = true; still = false; latest.hidden = true; timers.forEach(clearTimeout); timers = []; for (const a of el.getAnimations({ subtree: true })) a.cancel(); crown.replaceChildren(); bud?.remove(); el.hidden = true; el.removeAttribute('data-whole'); bud = trunk = null; }
  const order = i => Number.isFinite(i.level) ? i.level : LEVELS.findIndex(l => l[0] === levelOf(i));
  const rounds = items => { const levels = new Map(); for (const i of items) if (worth(node(i)) > 0) levels.set(order(i), [...(levels.get(order(i)) || []), i]); return [...levels].sort((a, b) => a[0] - b[0]).map(([, l]) => l); };
  function show(tree, { words = '', free = {}, note = '' } = {}) {
    start(words, { free, whole: true }); for (const items of rounds(tree.flatMap(l => l.items ? l.items.map(i => ({ level: l.level, ...i })) : [l]))) add({ items }); if (!used && note) { const e = put('p', 'tw-none', note); Object.assign(e.style, { left: phone ? '44px' : box.cx - 200 + 'px', width: phone ? box.w - 60 + 'px' : '400px', bottom: box.foot + 16 + 'px' }); crown.append(e); } still = false; frame.scrollTop = 0; hold(top() > 60);
  }
  function replay(items, { words = '', free = {} } = {}) {
    start(words, { free, replay: true }); swell(.5); const parts = rounds(items), go = () => { const part = parts.shift(); if (!on || !part) return; add({ type: 'decisions', items: part }); later(go, Math.min(part.length, two ? 8 : 6) * 70 + 700 + HOLD); }; later(go, 450);      // one after the other, so a slow computer holds them just as long
  }
  // Another size of the page: everything that was told so far stands in the new place at once, and what was being read stays in sight.
  function fit(free = {}) {
    if (!on || !began || change || (el.clientWidth || innerWidth) === W && (el.clientHeight || innerHeight) === H && JSON.stringify(free) === JSON.stringify(began.free)) return; const [words, how] = began, events = history, was = follows, share = top() > 0 ? -frame.scrollTop / top() : 0, wait = timers, bright = size, spoke = said; timers = []; start(words, { ...how, free, whole: true }); began[1] = how; el.toggleAttribute('data-whole', how.whole); began.free = free; for (const e of events) add(e); history = events; still = false; timers = wait; said = spoke; if (!how.whole) { bud.style.opacity = ''; size = .2; swell(bright); } if (was) frame.scrollTop = -top(); else { frame.scrollTop = -top() * share; hold(true); }
  }
  return { start, add, forming, finish, stop: clear, replay, show, fit, get reading() { return on && !change && !follows; }, get shown() { return on ? [...nodes.values()].map(h => h.data) : []; } };
}
