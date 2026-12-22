// Talking to the local server, in plain words when something goes wrong.
import { readEvents, responseError } from '../transport.js';
const headers = { 'content-type': 'application/json', 'x-creature-forge': '1', 'x-creature-page': Math.random().toString(36).slice(2) + Date.now().toString(36) }, wait = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(t); no(new DOMException('Stopped', 'AbortError')); }, { once: true }); });

async function post(path, body, signal) {
  for (let tries = 0; ; tries++) {
    let response; try { response = await fetch(path, { method: 'POST', headers, body: JSON.stringify(body), signal }); }
    catch (e) { if (e.name === 'AbortError') throw e; throw Object.assign(new Error('The app cannot reach its server. Is it still running?'), { plain: true }); }
    if (response.ok) return response;
    if (response.status === 409 && tries < 20) { await wait(200, signal); continue; }        // the run we just cancelled is still letting go
    const e = await responseError(response); if (response.status === 409) e.message = 'Another creature is still being made. Try again in a moment.'; if (response.status === 503 && /key/i.test(e.message)) { e.message = 'Add your key first, then try again.'; e.key = true; } throw e;
  }
}

// Jev's answers for new words or a change. Tells when the choosing starts, returns the last event.
export async function answers(path, body, { signal, onChoosing, onLanded }) {
  let done = null, named = false; const response = await post(path, body, signal).catch(e => { if (e.status === 422 && body.part) { const { part, ...rest } = body; return post(path, rest, signal); } throw e; });
  try {
    await readEvents(response, e => {
      if (e.type === 'cancelled') throw Object.assign(new Error('This was stopped by a newer request. Try again.'), { plain: true });
      if (signal.aborted) throw new DOMException('Stopped', 'AbortError');
      if (e.type === 'stage') { named = true; if (e.stage === 'choosing') onChoosing(); } else if (e.type === 'landed') onLanded?.(e); else if (e.type === 'done' || e.type === 'rejected') done = e; else if (!named && e.type !== 'start') onChoosing();
    });
  } catch (e) { if (signal.aborted) throw new DOMException('Stopped', 'AbortError'); if (e.code === 'authentication') { e.message = 'Your key was not accepted.'; e.key = true; } else if (/receipt|local server|refresh the page/i.test(e.message)) e.message = 'Something went wrong on the way. Nothing was changed.'; throw e; }
  return done;
}
export const phenotype = async (body, signal) => { try { return await (await post('/api/phenotype', body, signal)).json(); } catch (e) { if (e.status !== 422 || !body.habitat) throw e; const { habitat, ...rest } = body; return (await post('/api/phenotype', rest, signal)).json(); } };
export const second = async (body, signal) => (await post('/api/switch', body, signal)).json();
export async function info() { const r = await fetch('/api/info', { cache: 'no-store' }); if (!r.ok) throw new Error(); return r.json(); }
export async function setKey(api_key) { const r = await fetch('/api/settings/api-key', { method: 'POST', headers, body: JSON.stringify({ api_key }) }); if (!r.ok) throw await responseError(r); return r.json(); }
