// The pictures of the ready-made creatures: the plain ones that tests/catalogue.test.mjs compares with, and the small ones on the page, which the
// page itself draws, each creature in its own place. Called by scripts/freeze-catalogue. Own server, no Jev call.
//   node scripts/freeze-pictures.mjs [--only NAME] [--plain | --page]
import { spawn } from 'node:child_process'; import { once } from 'node:events'; import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'; import { createServer } from 'node:net'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { chromium } from 'playwright';
import { apart, design, drawing, gallery, kept, list, pack, slug } from '../tools/test/frozen.mjs';
const args = process.argv.slice(2), only = args[args.indexOf('--only') + 1], some = list().filter(c => !args.includes('--only') || [slug(c), c.name].includes(only)); if (!some.length) throw new Error('No creature of that name.'); mkdirSync(kept, { recursive: true });
const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening'); const port = probe.address().port; await new Promise(ok => probe.close(ok)); const data = mkdtempSync(join(tmpdir(), 'freeze-'));
const server = spawn(process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python', ['-m', 'uvicorn', 'backend.app:app', '--host', '127.0.0.1', '--port', String(port)], { env: { ...process.env, FORGE_JEV_OFFLINE: '1', TYPESAFE_API_KEY: '', FORGE_KEY_FILE: join(data, 'none'), FORGE_DATA_DIR: data }, stdio: 'ignore' });
const browser = await chromium.launch({ channel: 'chrome' });
async function small() {
  const p = await browser.newPage({ viewport: { width: 560, height: 560 } }); await p.addInitScript(() => localStorage.setItem('creature-forge-choices', JSON.stringify({ quality: 'light', background: 'full', sound: false }))); for (let i = 0; ; i++) try { await p.goto(`http://127.0.0.1:${port}/`); break; } catch (e) { if (i > 60) throw e; await new Promise(ok => setTimeout(ok, 250)); }
  await p.waitForFunction(() => window.CreatureForge?.viewer && document.querySelector('#shelf button'), null, { timeout: 60000 });
  for (const c of some) {
    await p.evaluate(id => document.querySelector(`#shelf button[data-id="${id}"]`).click(), c.id); await p.waitForFunction(id => CreatureForge.state.seat?.id === id && CreatureForge.state.model && !CreatureForge.state.busy, c.id, { timeout: 90000 });
    const data = await p.evaluate(async () => { const { thumb } = await import('/static/ui/library/thumb.js'); return thumb(() => CreatureForge.viewer.picture({ width: 480, height: 480 })); }); writeFileSync(new URL(c.picture.split('/').pop(), gallery), Buffer.from(data.split(',')[1], 'base64')); console.log('page   ', c.name);
  }
}
async function plain() { for (const c of some) { const rgb = await drawing(design(c)), path = new URL(`${slug(c)}.webp`, kept); let was = null; try { was = apart(rgb, await (await import('../tools/test/frozen.mjs')).open(path)); } catch { /* the first time */ } await pack(rgb, path); console.log('plain  ', c.name, was ? `was ${was.mean.toFixed(2)} / ${was.worst.toFixed(1)} away` : 'new'); } }
try { if (!args.includes('--page')) await plain(); if (!args.includes('--plain')) await small(); } finally { await browser.close(); server.kill(); }
