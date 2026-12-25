// The hosted site: the check that a visitor is a person, what is left today, the notice and the calm words for a refusal.
// Loaded only when /api/info has `hosted`; at home none of this exists.
import { anew, file, version } from './files.js';
import { info, invite, site, verify } from './server.js';

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const $ = id => document.getElementById(id), el = (tag, text = '', props = {}) => Object.assign(document.createElement(tag), { textContent: text, ...props }), many = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const fail = code => Object.assign(new Error(code), { code });

// "at 1:00 AM, in 3 hours and 5 minutes", on the visitor's own clock.
export function until(back_at, now = Date.now(), locale = undefined, timeZone = undefined) {
  const then = Date.parse(back_at || ''); if (!Number.isFinite(then)) return 'at midnight UTC'; if (then <= now) return 'now';
  const clock = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(then), day = new Intl.DateTimeFormat('en-CA', { timeZone }), minutes = Math.ceil((then - now) / 60000), h = Math.floor(minutes / 60), m = minutes % 60;
  return `${day.format(then) === day.format(now) ? '' : 'tomorrow '}at ${clock}, in ${[h && many(h, 'hour'), m && many(m, 'minute')].filter(Boolean).join(' and ')}`;
}

// What a refusal says. A panel: nothing more can be made for now, so it offers what still works. A line: the usual place, with "Try again" when that can help.
export function refusal({ code, back_at, wait } = {}, { per_day, now, locale, timeZone } = {}) {
  const when = () => until(back_at, now, locale, timeZone), panel = (title, text) => ({ panel: true, title, text }), line = (text, again = false) => ({ panel: false, text, again });
  switch (code) {
    case 'visitor_limit': return panel('That is all for today', `You have made your ${per_day ? `${per_day} ` : ''}creatures and changes for today. More ${when()}.`);
    case 'address_limit': return panel('That is all for today', `Your internet connection has used today's creations and changes. More ${when()}.`);
    case 'day_budget': return panel('Back tomorrow', `Today's budget for new creatures is used up. It refills ${when()}.`);
    case 'total_budget': return panel('No new creatures for now', 'The budget for new creatures on this site is used up.');
    case 'opens_soon': return panel('Creating opens soon', 'Until then you can open the ready-made creatures, let them dance and change them by hand.');
    case 'jev_off': return panel('Jev is resting', 'Nothing new can be made here right now.');
    case 'jev_down': return panel('Jev cannot be reached', 'Try again in a few minutes.');
    case 'too_fast': return line(`That was a lot at once. Wait ${wait > 0 ? many(Math.ceil(wait), 'second') : 'a moment'} and try again.`, true);
    case 'check_blocked': return line('The check that you are a person could not load. An ad blocker or a weak connection can stop it.', true);
    case 'check_needed': case 'check_failed': return line('The check that you are a person did not work.', true);
    case 'not_allowed': return line("Let's not make that one. Try another creature.");
    case 'own_key': return line('This site does not take keys. To use your own, run Creature Forge yourself.');
    case 'updated': return { ...panel('Creature Forge was updated', 'Reload the page to go on. Your creatures are kept.'), reload: true };
    case 'not_here': return line('This is only possible when you run Creature Forge yourself.');
    default: return null;
  }
}

export const leftText = (left, per_day, why) => why === 'opens_soon' ? 'Creating opens soon.' : typeof left === 'number' && left < per_day ? `${Math.max(0, left)} left today.` : '';

// An invite link carries its secret behind the "#", which no browser sends anywhere. It is taken out of the address bar at once.
export const INVITED = 'You are invited. Creating is open for you.', DEAD = 'This invite link no longer works.';
export function invitation(at = location, past = history) {
  if (!at.hash.startsWith('#invite=')) return null;
  const secret = at.hash.slice(8); past.replaceState(past.state, '', at.pathname + at.search); return secret;
}

// One check for each visit. If the server says in the middle that it ran out, it is done again and the question asked once more, never twice.
export class Visit {
  constructor({ checked = false, token, send }) { this.checked = checked; this.token = token; this.send = send; }
  async check(signal) { const got = await this.send(await this.token(signal), signal); this.checked = true; return got; }
  async ask(run, signal) {
    if (!this.checked) await this.check(signal);
    try { return await run(); }
    catch (e) { if (e.code !== 'check_needed') throw e; this.checked = false; await this.check(signal); return run(); }
  }
}

// Cloudflare's widget: loaded when first needed, a new one for every token, unseen unless Cloudflare wants a click.
export function widget({ siteKey, box, asking, wait = 20000, doc = globalThis.document, win = globalThis }) {
  let loading = null, script = null;
  const forget = () => { loading = null; script?.remove(); script = null; };
  const load = () => loading ??= new Promise((ok, no) => {
    if (win.turnstile) return ok(); script = doc.createElement('script'); script.src = SCRIPT; script.async = true;
    script.onload = () => win.turnstile ? ok() : no(fail('check_blocked')); script.onerror = () => no(fail('check_blocked')); doc.head.append(script);
  }).catch(e => { forget(); throw e; });
  const token = signal => new Promise((ok, no) => {
    let id, timer, over = false;
    const end = (done, value) => { if (over) return; over = true; clearTimeout(timer); signal?.removeEventListener('abort', stop); asking(false); setTimeout(() => { if (id !== undefined) try { win.turnstile.remove(id); } catch { /* gone already */ } }); done(value); };
    const stop = () => end(no, new DOMException('Stopped', 'AbortError')), lost = code => () => { end(no, fail(code)); return true; }, clock = () => { clearTimeout(timer); timer = setTimeout(() => { if (!win.turnstile) forget(); end(no, fail('check_blocked')); }, wait); };
    if (signal?.aborted) return stop(); signal?.addEventListener('abort', stop, { once: true }); clock();
    load().then(() => {
      if (over) return;
      id = win.turnstile.render(box, {
        sitekey: siteKey, action: 'make', appearance: 'interaction-only', theme: 'light', size: 'flexible', retry: 'never', 'refresh-expired': 'never', 'refresh-timeout': 'never',
        callback: t => end(ok, t), 'error-callback': lost('check_failed'), 'timeout-callback': lost('check_failed'), 'unsupported-callback': lost('check_blocked'),
        // A person needs their time: the clock stands while the widget waits for them.
        'before-interactive-callback': () => { clearTimeout(timer); asking(true); }, 'after-interactive-callback': () => { asking(false); clock(); },
      });
    }).catch(e => end(no, e.code ? e : fail('check_blocked')));
  });
  return { load: () => { load().catch(() => {}); }, token };
}

let data = null, visit = null, panel = null, note = null, said = '', inviting = null;      // said: what became of an invite link, shown until something is made
function redeem() {
  const secret = invitation(); if (secret === null) return;
  const tell = (words, left) => { said = words; counted(left); };
  if (!/^[\w-]{1,100}$/.test(secret)) return tell(DEAD, data.left);
  inviting = invite(secret).then(got => { data = { ...data, ...got.hosted }; visit.checked = !!got.hosted.checked; if (got.invited) site.clear?.(); tell(got.invited ? INVITED : DEAD, data.left); },
    e => tell(e.code === 'too_fast' ? refusal(e).text : 'The invite link could not be checked. Open it again in a moment.', data.left));
}
export function start(hosted, hooks = {}) {
  data = { ...data, ...hosted };
  if (version && hosted.files && hosted.files !== version) replaced();
  if (visit) { data.why = hosted.why; visit.checked = !!hosted.checked; counted(hosted.left); return; }
  document.head.append(el('link', '', { rel: 'stylesheet', href: file('ui/hosted.css') }));

  // The check stands over everything, also while the dock is away, and is seen only when it wants a click.
  const box = el('div', '', { className: 'site-check', id: 'site-check' }), words = el('p', '', { role: 'status' }), slot = el('div'); box.append(words, slot); $('ask').after(box);
  const check = widget({ siteKey: data.site_key, box: slot, asking: yes => { box.toggleAttribute('data-asking', yes); words.textContent = yes ? 'One click to show you are a person, then your creature is made.' : ''; } });
  visit = new Visit({ checked: !!hosted.checked, token: check.token, send: async (t, signal) => { const got = await verify(t, signal); counted(got.left); return got; } });
  $('words').addEventListener('beforeinput', () => { if (!visit.checked && data.why !== 'opens_soon') check.load(); });

  notice(); refusals(hooks); counted(data.left); updates(hooks);
  // Not open yet: said at once, without a robot check. Looked up again first, it may have opened since.
  site.ask = async (run, signal) => { await inviting; if (data.why === 'opens_soon') { const i = await info(); if (i.hosted) start(i.hosted); if (data.why === 'opens_soon') throw fail('opens_soon'); } const done = await visit.ask(run, signal); typing = ''; return done; }; site.left = left => { said = ''; counted(left); };
  redeem(); addEventListener('hashchange', redeem);
  document.addEventListener('visibilitychange', async () => { if (!document.hidden) try { const i = await info(); if (i.hosted) start(i.hosted); } catch { /* the next request tells */ } });
}

function counted(left) { if (typeof left !== 'number') return; data.left = left; const text = said || leftText(left, data.per_day, data.why); note.textContent = text ? `${text} ` : ''; note.hidden = !text; }

const link = text => el('a', text, { href: data.repo, target: '_blank', rel: 'noopener' });
// What the line under the box says about the sentence. `days`: how long the server keeps a run, 0 for not at all (backend/runs.py).
export const promise = days => `Your sentence goes to TypeSafe, whose model Jev decides. ${days ? `This site keeps it and the creature for ${days} days, to fix problems. Don't type anything private.` : "Don't type anything private. Your creatures stay in your browser."} `;
export const kept = days => days ? `For ${days} days this site keeps what you type, the creature, Jev's answers, the time and any error, so that its maker can look into problems. A scrambled number tells which of them came from the same browser. No name and no internet address is kept with them.` : '';
function notice() {
  const line = el('p', '', { className: 'site-note' }), more = el('button', 'More', { type: 'button' });
  note = el('strong', '', { role: 'status', hidden: true }); line.append(note, promise(data.keep_days), more); $('ask').append(line);
  const dialog = el('dialog', '', { id: 'site-more' }), head = el('header'), back = el('button', 'Back', { type: 'button', className: 'back' }), code = el('p'); dialog.setAttribute('aria-labelledby', 'site-more-title');
  head.append(el('h2', 'Good to know', { id: 'site-more-title' }), back); code.append(link('Read the code'), '.');
  dialog.append(head, ...(data.keep_days ? [el('p', kept(data.keep_days))] : []), el('p', "One cookie counts today's creations. A second one remembers an invitation."), el('p', 'Cloudflare Turnstile checks that you are a person.'), el('p', 'Jev chooses, so results can be odd.'), code); document.body.append(dialog);
  back.addEventListener('click', () => dialog.close()); dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); }); more.addEventListener('click', () => dialog.showModal());
}

function refusals({ progress, gallery: show }) {
  panel = el('section', '', { className: 'site-panel', id: 'site-panel', hidden: true });
  const said = el('div', '', { role: 'status' }), title = el('h2'), text = el('p'), acts = el('div', '', { className: 'site-acts' }), gallery = el('button', 'Look at the gallery', { type: 'button' }), own = link('Run it yourself'), again_ = el('button', 'Reload', { type: 'button' }), close = el('button', 'Close', { type: 'button', className: 'site-close' });
  said.append(title, text); acts.append(gallery, own, close); panel.append(said, acts); $('progress').after(panel);
  let stays = false; const shut = () => { panel.hidden = true; stays = false; };
  again_.addEventListener('click', reload); close.addEventListener('click', shut); $('words').addEventListener('input', () => { if (!stays) shut(); });          // after an update only Reload helps: the page writing into the field does not take that away
  gallery.addEventListener('click', () => { shut(); show(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]')) { e.preventDefault(); shut(); } }, true);
  site.clear = shut;
  // Says it, and returns the words; nothing when this is an ordinary failure.
  site.show = (error, again) => {
    const r = refusal(error, data); if (!r) { info().then(i => { if (version && i.hosted?.files !== version) outdated(); }, () => {}); return null; }          // an ordinary failure, or files that are gone since an update
    if (error.code === 'visitor_limit') counted(0);
    if (r.panel) { progress.clear(); panel.hidden = false; stays = !!r.reload; acts.replaceChildren(...(r.reload ? [again_, close] : [gallery, own, close])); title.textContent = r.title; text.textContent = r.text; }
    else progress.offer(r.text, r.again ? again : undefined);
    return r.text;
  };
}

// The site was updated while this page was open. Its files and answers are refused then, never mixed with the new ones, and the page says so. What was typed comes back after Reload.
const WORDS = 'creature-forge-typing'; let typing = '';          // typed by the visitor and not made yet; what the page itself writes there does not count
function reload() { try { sessionStorage.setItem(WORDS, typing); } catch { /* then they are typed again */ } location.reload(); }
const outdated = () => site.show?.({ code: 'updated' });
// Noticed when looking at the page again: with nothing on it, it is simply loaded anew. Otherwise it stays as it is until something is asked of the server.
function replaced() { if (document.body.dataset.view === 'empty' && !$('words').value.trim()) anew(); }
function updates({ words }) {
  $('words').addEventListener('input', e => { if (e.isTrusted) typing = $('words').value; });
  try { if (data.files === version) sessionStorage.removeItem('again'); const text = sessionStorage.getItem(WORDS); sessionStorage.removeItem(WORDS); if (text) { words?.(text); typing = text; } } catch { /* a browser that keeps nothing */ }
  if (!version) return;
  // Whatever the page asks for passes here; files the browser asks for itself, modules and pictures, are seen by the observer. Said last, so that no smaller message stands beside it.
  const later = () => setTimeout(outdated, 50), ask = window.fetch; window.fetch = async (...a) => { const r = await ask.apply(window, a); if (r.status === 410 && r.url.startsWith(location.origin)) later(); return r; };
  if (globalThis.PerformanceObserver) new PerformanceObserver(l => { if (l.getEntries().some(e => e.responseStatus === 410 && e.name.startsWith(location.origin))) later(); }).observe({ type: 'resource' });
}
