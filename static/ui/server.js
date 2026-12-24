// Talking to the local server, in plain words when something goes wrong.
import { readEvents, responseError } from '../transport.js';
import { hosted, version } from './files.js';
import { session } from './money.js';
const headers = { 'content-type': 'application/json', 'x-creature-forge': '1', ...(version ? { 'x-creature-files': version } : {}), 'x-creature-page': Math.random().toString(36).slice(2) + Date.now().toString(36) }, wait = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); no(new DOMException('Stopped', 'AbortError')); }, { once: true }); });


// On a public site your own key is kept by the open page alone: never written to the browser's storage, gone with a reload. It goes out only with a question to Jev.
const ASKS = (path, body) => /^\/api\/(generate|mutate|edit|look)$/.test(path) || path === '/api/whatif' && body.again === true;
export const visitor = {
  key: '',
  set(key) { this.key = key.trim(); },
};

// Only the hosted site fills this in (ui/hosted.js): the check around a question, what is left today, and how a refusal is said.
// `ready` is the first look at /api/info, waited for so that a quick first sentence gets its check too.
export const site = { ready: null, ask: null, left: null, show: null, clear: null };

async function post(path, body, signal) {
  for (let tries = 0; ; tries++) {
    let response; try { response = await fetch(path, { method: 'POST', headers: visitor.key && !site.ask && ASKS(path, body) ? { ...headers, 'x-jev-key': visitor.key } : headers, body: JSON.stringify(body), signal }); }
    catch (e) { if (e.name === 'AbortError') throw e; throw Object.assign(new Error('The app cannot reach its server right now.'), { plain: true }); }
    if (response.ok) return response;
    if (response.status === 409 && ASKS(path, body) && tries < 20) { await wait(200, signal); continue; }        // the run we just cancelled is still letting go
    const e = await responseError(response); if (response.status === 409 && ASKS(path, body)) e.message = 'Another creature is still being made. Try again in a moment.'; if (!hosted && response.status === 503 && /key/i.test(e.message)) { if (!/today/.test(e.message)) e.message = 'Add your key first, then try again.'; e.key = true; } throw e;
  }
}

// Jev's answers for new words or a change. Tells when the choosing starts, returns the last event.
export async function answers(path, body, hooks) {
  if (site.ready) await site.ready;
  const once = () => stream(path, body, hooks), done = await (site.ask ? site.ask(once, hooks.signal) : once());
  if (typeof done?.left === 'number') site.left?.(done.left);
  return done;
}
async function stream(path, body, { signal, onChoosing, onLanded, onDecisions }) {
  let done = null, named = false; const response = await post(path, body, signal).catch(e => { if (e.status === 422 && body.part) { const { part, ...rest } = body; return post(path, rest, signal); } throw e; });
  try {
    await readEvents(response, e => {
      if (e.type === 'cancelled') throw Object.assign(new Error('This was stopped by a newer request. Try again.'), { plain: true });
      if (e.spent) session.add(e.spent);                                                            // paid, even if it is stopped now
      if (signal.aborted) throw new DOMException('Stopped', 'AbortError');
      if (e.type === 'stage') { named = true; if (e.stage === 'choosing') onChoosing(); } else if (e.type === 'landed') onLanded?.(e); else if (e.type === 'decisions' || e.type === 'questions') onDecisions?.(e); else if (e.type === 'done' || e.type === 'rejected') done = e; else if (!named && e.type !== 'start') onChoosing();
    });
  } catch (e) { if (signal.aborted) throw new DOMException('Stopped', 'AbortError'); if (!hosted && e.code === 'authentication') { e.message = 'Your key was not accepted.'; e.key = true; } else if (/receipt|local server|refresh the page/i.test(e.message)) e.message = 'Something went wrong on the way. Nothing was changed.'; throw e; }
  return done;
}
export const phenotype = async (body, signal) => { try { return await (await post('/api/phenotype', body, signal)).json(); } catch (e) { if (e.status !== 422 || !body.habitat) throw e; const { habitat, ...rest } = body; return (await post('/api/phenotype', rest, signal)).json(); } };
export const second = async (body, signal) => (await post('/api/switch', body, signal)).json();
// Rows that come in one list are put back into their rounds, as they are kept everywhere else.
const rounds = tree => !tree?.length || tree[0].items ? tree : [...new Set(tree.map(r => r.level))].map(level => ({ level, items: tree.filter(r => r.level === level) }));
// "What if?": one saved answer exchanged for another, and everything built from the answers again. With `again`, Jev is asked anew for all that follows from it.
// Creatures from before know only the second choice.
export const whatif = async ({ genome, history, id, option, again }, signal) => { if (again) { const e = await answers('/api/whatif', { genome, history, id, option, again }, { signal, onChoosing() {} }); if (e?.type !== 'done') throw new Error(e?.note || 'Jev did not answer.'); return e; } try { const r = await (await post('/api/whatif', { genome, history, id, option }, signal)).json(); return { ...r, tree: rounds(r.tree) }; } catch (e) { if (![404, 409].includes(e.status)) throw e; return second({ genome, history, gene: id, value: option }, signal); } };
// The same sentence through the same code twice: from the words as code alone reads them, and from Jev's saved answers. No call to Jev.
export const versus = async (body, signal) => (await post('/api/versus', body, signal)).json();
export const invite = async secret => (await post('/api/invite', { invite: secret })).json();
export const verify = async (token, signal) => (await post('/api/check', { token }, signal)).json();
export async function info() { const r = await fetch('/api/info', { cache: 'no-store' }); if (!r.ok) throw new Error(); return r.json(); }
export async function setKey(api_key) { const r = await fetch('/api/settings/api-key', { method: 'POST', headers, body: JSON.stringify({ api_key }) }); if (!r.ok) throw await responseError(r); return r.json(); }
