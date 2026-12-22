// load.mjs PORT: what one first visit and a second one load
import { chromium } from 'playwright';
const port = process.argv[2], b = await chromium.launch({ channel: 'chrome', headless: true }), c = await b.newContext({ viewport: { width: 1366, height: 768 } });
for (const visit of ['first', 'second']) {
  const p = await c.newPage(), cdp = await c.newCDPSession(p), rows = new Map(); await cdp.send('Network.enable');
  cdp.on('Network.responseReceived', e => rows.set(e.requestId, { url: e.response.url, type: e.type, status: e.response.status, cached: e.response.fromDiskCache, bytes: 0 }));
  cdp.on('Network.loadingFinished', e => { const r = rows.get(e.requestId); if (r) r.bytes = e.encodedDataLength; });
  const t = Date.now(); await p.goto(`http://127.0.0.1:${port}/`); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1200);
  const list = [...rows.values()].filter(r => r.url.startsWith('http')), sum = {}; for (const r of list) { const k = /\.(\w+)(\?|$)/.exec(r.url)?.[1] || 'page'; (sum[k] ??= [0, 0]); sum[k][0]++; sum[k][1] += r.bytes; }
  console.log(visit, list.length, 'files', (list.reduce((a, r) => a + r.bytes, 0) / 1024).toFixed(0), 'KB', JSON.stringify(Object.fromEntries(Object.entries(sum).map(([k, [n, b]]) => [k, `${n}: ${(b / 1024).toFixed(0)} KB`]))));
  if (visit === 'first') console.log(list.sort((a, b) => b.bytes - a.bytes).slice(0, 12).map(r => `${(r.bytes / 1024).toFixed(0)} KB ${r.url.split('/static/')[1] || r.url}`).join('\n'));
  await p.close();
}
await b.close();
