// Stand-in for the server (?mock=1). A word in your text picks the outcome: fail, slow, nothing, partly, pebble (not a creature), nokey, broken (the builder fails).
const colors = { red: '#a8412f', wings: '#7d8f6a', dinosaur: '#5f7d4c' }, why = { head: [{ text: 'A dinosaur head, as you asked', kind: 'words' }], eyes: [{ text: 'Large forward eyes, made for the dark', kind: 'jev' }], body: [{ text: 'A supple trunk built to spring', kind: 'jev' }], legs: [{ text: 'Longer legs, for speed', kind: 'jev' }], coat: [{ text: 'Wet stone, dark in the cracks', kind: 'words' }] };
const looks = (id, text) => ({ id, plan: {}, label: text, color: Object.entries(colors).find(([k]) => text.includes(k))?.[1] || '#8c8468', why }), json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
export function install() {
  window.mockLog ??= []; const native = window.fetch.bind(window); let key = 'none', number = 0, failed = 0;
  window.fetch = async (path, init = {}) => {
    if (!String(path).startsWith('/api/')) return native(path, init); const body = init.body ? JSON.parse(init.body) : {}, text = body.instruction || body.prompt || '';
    if (path === '/api/info') return json({ key_configured: key !== 'none', key_source: key }); if (path === '/api/settings/api-key') { key = body.api_key ? 'session' : 'none'; return json({ key_configured: key !== 'none', key_source: key }); }
    window.mockLog.push(`ask ${text}`); if (path === '/api/phenotype') return json({ genome: body.genome, phenotype: { ...looks(body.without_jev ? 'plain' : 'opened', body.genome.words || ''), id: body.without_jev ? 'plain' : 'opened' } });
    if (text.includes('nokey') && key === 'none') return json({ detail: 'Add a TypeSafe API key in Settings before forging' }, 503);
    const same = text.includes('nothing'), n = ++number, words = same ? body.genome?.words : text, genome = { words, n: same ? body.genome?.n : n }, ph = looks(`${words}`, words || ''), slow = text.includes('slow') ? 1500 : 0;
    const note = same ? 'It has no tail, so there is nothing to take away.' : text.includes('partly') ? 'It is older now, but it cannot be made of light.' : undefined;
    const script = [[0, { type: 'start' }], [0, { type: 'stage', stage: 'understanding' }], [250, { type: 'stage', stage: 'choosing' }], [300 + slow, text.includes('fail') && !failed++ ? { type: 'error', message: 'Jev did not answer. Check your internet connection.' } : text.includes('pebble') ? { type: 'rejected' } : { type: 'done', genome, decisions: [], phenotype: ph, note }]], enc = new TextEncoder();
    return new Response(new ReadableStream({ async start(c) { let over = false; init.signal?.addEventListener('abort', () => { over = true; window.mockLog.push(`stopped ${text}`); c.error(new DOMException('Stopped', 'AbortError')); }, { once: true }); for (const [ms, e] of script) { await new Promise(r => setTimeout(r, ms)); if (over) return; c.enqueue(enc.encode(JSON.stringify(e) + '\n')); } c.close(); } }));
  };
}
