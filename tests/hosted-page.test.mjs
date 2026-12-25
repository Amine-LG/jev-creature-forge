// The hosted page's own logic (static/ui/hosted.js): what a refusal says, the times, one quiet second check, no key ever sent. No browser, no Jev call.
import assert from 'node:assert/strict'; import test from 'node:test';
import { DEAD, INVITED, Visit, invitation, kept, leftText, promise, refusal, until, widget } from '../static/ui/hosted.js'; import { answers, site, visitor } from '../static/ui/server.js'; import { readEvents, responseError } from '../static/transport.js';

const now = Date.parse('2026-12-23T20:55:00Z'), here = { per_day: 15, now, locale: 'en-US', timeZone: 'UTC' }, back_at = '2026-12-24T00:00:00Z';

test('the refill time is said on the visitor\'s own clock, with how long that is', () => {
  assert.equal(until(back_at, now, 'en-US', 'UTC'), 'tomorrow at 12:00 AM, in 3 hours and 5 minutes');
  assert.equal(until(back_at, now, 'en-US', 'Africa/Casablanca').replace('tomorrow ', ''), 'at 1:00 AM, in 3 hours and 5 minutes');
  assert.equal(until(back_at, now, 'en-US', 'America/New_York'), 'at 7:00 PM, in 3 hours and 5 minutes');
  assert.equal(until(back_at, Date.parse(back_at) - 1000, 'en-US', 'UTC').endsWith('in 1 minute'), true);
  assert.equal(until(back_at, Date.parse(back_at) + 1, 'en-US', 'UTC'), 'now'); assert.equal(until(null), 'at midnight UTC');
});
test('limits are a panel, everything else a line', () => {
  for (const code of ['visitor_limit', 'address_limit', 'day_budget', 'total_budget', 'opens_soon', 'jev_off', 'jev_down']) assert.equal(refusal({ code, back_at }, here).panel, true, code);
  for (const code of ['visitor_limit', 'address_limit', 'day_budget']) assert.match(refusal({ code, back_at }, here).text, /12:00 AM, in 3 hours/);
  assert.match(refusal({ code: 'visitor_limit', back_at }, here).text, /your 15 creatures/);
  for (const code of ['not_allowed', 'too_fast', 'check_failed', 'check_needed', 'check_blocked', 'own_key', 'not_here']) assert.equal(refusal({ code }, here).panel, false, code);
  assert.match(refusal({ code: 'too_fast', wait: 20 }, here).text, /Wait 20 seconds/); assert.equal(refusal({ code: 'not_allowed' }).again, false); assert.equal(refusal({ code: 'check_blocked' }).again, true);
  assert.equal(refusal({ code: 'storage' }), null); assert.equal(refusal(new Error('x')), null);
});
test('what is left is said only when something was used', () => { assert.equal(leftText(15, 15), ''); assert.equal(leftText(12, 15), '12 left today.'); assert.equal(leftText(0, 15), '0 left today.'); assert.equal(leftText(undefined, 15), ''); assert.equal(leftText(15, 15, 'opens_soon'), 'Creating opens soon.'); });
test('the code of a refusal is kept, before the stream and inside it', async () => {
  const e = await responseError(new Response(JSON.stringify({ detail: 'Slow', code: 'too_fast', wait: 4, back_at: null }), { status: 429 })); assert.deepEqual([e.code, e.wait, e.status], ['too_fast', 4, 429]);
  await assert.rejects(readEvents(new Response(JSON.stringify({ type: 'error', code: 'day_budget', message: 'x', back_at })), () => {}), e => e.code === 'day_budget' && e.back_at === back_at);
});

const visit = (runs, checked = false) => { const seen = []; const v = new Visit({ checked, token: async () => `t${seen.length}`, send: async t => { seen.push(t); return { left: 15 }; } }); let n = 0; return { v, seen, run: async () => { const step = runs[n++]; if (step) throw Object.assign(new Error(step), { code: step }); return 'made'; }, ran: () => n }; };
test('one check for a visit, and a token is never used twice', async () => { const a = visit([]); assert.equal(await a.v.ask(a.run), 'made'); assert.equal(await a.v.ask(a.run), 'made'); assert.deepEqual(a.seen, ['t0']); const b = visit([], true); await b.v.ask(b.run); assert.deepEqual(b.seen, []); });
test('check_needed: checked again quietly and asked once more', async () => { const a = visit(['check_needed'], true); assert.equal(await a.v.ask(a.run), 'made'); assert.deepEqual([a.seen.length, a.ran()], [1, 2]); });
test('never in a loop', async () => { const a = visit(['check_needed', 'check_needed', 'check_needed']); await assert.rejects(a.v.ask(a.run), { code: 'check_needed' }); assert.deepEqual([a.seen.length, a.ran()], [2, 2]); const b = visit(['day_budget']); await assert.rejects(b.v.ask(b.run), { code: 'day_budget' }); assert.equal(b.ran(), 1); });

test('no key leaves the hosted page, and what is left is heard', async () => {
  const sent = [], native = globalThis.fetch; let left = null;
  globalThis.fetch = async (path, init) => { sent.push(init.headers); return new Response('{"type":"done","left":11}\n'); };
  try { visitor.set('sk-secret'); Object.assign(site, { ask: run => run(), left: n => { left = n; } }); await answers('/api/generate', { prompt: 'a fox' }, { signal: new AbortController().signal, onChoosing() {} }); assert.equal(sent[0]['x-jev-key'], undefined); assert.equal(left, 11); }
  finally { globalThis.fetch = native; visitor.set(''); Object.assign(site, { ask: null, left: null }); }
});

test('an invite link leaves the address bar at once, and only an invite link', () => {
  const seen = [], past = { state: { layers: 0 }, replaceState: (...a) => seen.push(a) }, at = hash => ({ hash, pathname: '/', search: '?x=1' });
  assert.equal(invitation(at('#invite=abc_DEF-123'), past), 'abc_DEF-123'); assert.deepEqual(seen, [[{ layers: 0 }, '', '/?x=1']]);
  assert.equal(invitation(at('#invite='), past), ''); assert.equal(seen.length, 2);
  for (const hash of ['', '#', '#invite', '#other=1']) assert.equal(invitation(at(hash), past), null, hash);
  assert.equal(seen.length, 2); assert.match(INVITED, /invited/); assert.match(DEAD, /no longer works/);
});

// A page with only as much of a document as the loader needs.
const fake = (turnstile, load = true) => { const added = [], win = {}, doc = { createElement: () => ({ remove() {} }), head: { append(s) { added.push(s); setTimeout(() => { if (load) { win.turnstile = turnstile; s.onload(); } else s.onerror(); }); } } }; return { added, win, doc }; };
test('a widget that stays silent is given up, a blocked script too, and both can be tried again', async () => {
  const silent = fake({ render: () => 1, remove() {} }); await assert.rejects(widget({ siteKey: 'k', asking() {}, wait: 30, doc: silent.doc, win: silent.win }).token(), { code: 'check_blocked' });
  const blocked = fake(null, false), w = widget({ siteKey: 'k', asking() {}, wait: 500, doc: blocked.doc, win: blocked.win }); await assert.rejects(w.token(), { code: 'check_blocked' }); await assert.rejects(w.token(), { code: 'check_blocked' }); assert.equal(blocked.added.length, 2, 'loaded anew');
});
test('the clock stands while a person is asked to click, and every token has its own widget', async () => {
  let n = 0; const removed = [], asked = [], f = fake({ render: (box, o) => { const id = ++n; setTimeout(() => { o['before-interactive-callback'](); setTimeout(() => { o['after-interactive-callback'](); o.callback(`tok${id}`); }, 60); }); return id; }, remove: id => removed.push(id) });
  const w = widget({ siteKey: 'k', asking: yes => asked.push(yes), wait: 30, doc: f.doc, win: f.win }); assert.equal(await w.token(), 'tok1'); assert.equal(await w.token(), 'tok2'); await new Promise(ok => setTimeout(ok, 10)); assert.deepEqual(removed, [1, 2]); assert.equal(asked[0], true); assert.equal(f.added.length, 1);
  const stop = new AbortController(), p = w.token(stop.signal); stop.abort(); await assert.rejects(p, { name: 'AbortError' });
});

test('the page says how long a sentence is kept, and never that it stays with you when it does not', () => {
  assert.match(promise(30), /keeps it and the creature for 30 days/); assert.doesNotMatch(promise(30), /stay in your browser/); assert.match(kept(30), /No name and no internet address/);
  for (const none of [0, undefined]) { assert.match(promise(none), /stay in your browser/); assert.doesNotMatch(promise(none), /days/); assert.equal(kept(none), ''); }
  for (const days of [0, 30]) assert.match(promise(days), /TypeSafe[\s\S]*anything private/);
});
