// The page against a real, isolated server without a key: never change credentials in a user's running studio. No Jev call.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { createServer } from 'node:net';
import { chromium } from 'playwright';

const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening'); const port = probe.address().port; await new Promise(ok => probe.close(ok));
await mkdir('artifacts', { recursive: true }); const data = await mkdtemp('artifacts/settings-test-'), python = process.env.FORGE_PYTHON || (process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python');
const server = spawn(python, ['-m', 'uvicorn', 'backend.app:app', '--host', '127.0.0.1', '--port', String(port)], { env: { ...process.env, TYPESAFE_API_KEY: '', FORGE_KEY_FILE: `${data}/no-key`, FORGE_DATA_DIR: data }, stdio: 'ignore' }), stopped = once(server, 'exit'), base = `http://127.0.0.1:${port}`;
let browser;
try {
  for (let i = 0; ; i++) { if (server.exitCode !== null || i > 80) throw new Error('Isolated backend did not start'); if (await fetch(`${base}/api/info`).then(r => r.ok).catch(() => false)) break; await new Promise(ok => setTimeout(ok, 100)); }
  browser = await chromium.launch({ headless: true, executablePath: process.env.FORGE_CHROME || ['/usr/bin/google-chrome'].find(existsSync), args: ['--disable-gpu'] }); const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = []; page.on('pageerror', e => errors.push(e.message));
  let asked = 0; const dialog = page.locator('#settings-dialog'), key = page.locator('#api-key'), said = page.locator('#key-feedback'), open = async () => { await page.locator('#menu-button').click(); await page.locator('#settings').click(); };
  const load = async () => { await page.goto(`${base}/?mock=view`); await page.waitForFunction(() => window.CreatureForge?.viewer); }; await load();

  // Without a key: one sentence from the real server's refusal, and the way to fix it.
  await page.locator('#words').fill('a wolf'); await page.keyboard.press('Enter'); await page.waitForFunction(() => CreatureForge.state.error); assert.match(await page.locator('#progress-words').textContent(), /Add your key/); await page.locator('#retry').click(); assert(await dialog.isVisible());
  // From here nothing may reach a provider: a stored dummy key must never be sent.
  await page.route('**/api/{generate,edit}', r => { asked++; return r.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify({ type: 'error', code: 'authentication', message: 'TypeSafe rejected the API key.' }) + '\n' }); });
  await page.locator('#save-key').click(); assert.match(await said.textContent(), /Paste/);
  await key.fill(' "offline-session-key" '); await page.locator('#save-key').click(); await page.waitForFunction(() => !document.querySelector('#settings-dialog').open); await page.waitForFunction(() => /not accepted/.test(CreatureForge.state.error)); assert.equal(asked, 1, 'saving a key carries on with your words'); assert.equal(await key.inputValue(), '');
  assert.equal((await (await fetch(`${base}/api/info`)).json()).key_source, 'session');

  // A reload keeps nothing in the page; the server remembers until it is told to forget.
  await load(); assert.doesNotMatch(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }])), /offline-session-key|api_key/i); await open(); await page.waitForFunction(() => /until the app stops/.test(document.querySelector('#key-status').textContent)); assert.doesNotMatch(await page.content(), /offline-session-key/);
  await key.fill('peek'); await page.locator('#reveal').click(); assert.equal(await key.getAttribute('type'), 'text'); await page.keyboard.press('Escape'); await page.waitForFunction(() => document.querySelector('#api-key').value === ''); assert.equal(await key.getAttribute('type'), 'password');
  await open(); await page.locator('#forget-key').click(); await page.waitForFunction(() => /No key/.test(document.querySelector('#key-status').textContent)); assert.equal((await (await fetch(`${base}/api/info`)).json()).key_configured, false); await page.keyboard.press('Escape');

  // A saved creature goes through the real server, which checks it; a broken one is refused in words.
  const file = genome => ({ name: 'x.recipe.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'jev-creature-forge', export_schema_version: 1, genome_schema_version: 4, prompt: 'an old wolf', genome, decisions: [] })) });
  const bring = async genome => { await page.locator('#creatures').click(); await page.locator('.lib input[type=file]').setInputFiles(file(genome)); await page.waitForFunction(() => /came in/.test(document.querySelector('.lib-line').textContent)); await page.locator('.lib-open').first().click(); await page.waitForFunction(() => !document.querySelector('dialog.lib').open); await page.waitForTimeout(200); await page.waitForFunction(() => !CreatureForge.state.busy); };
  await bring({ body_plan: 'quadruped', species_like: 'grey_wolf' }); let s = await page.evaluate(() => ({ error: CreatureForge.state.error, plan: !!CreatureForge.state.phenotype?.plan })); assert.deepEqual(s, { error: '', plan: true });
  await bring({ body_plan: 'nonsense' }); await page.waitForFunction(() => CreatureForge.state.error); assert(await page.evaluate(() => document.body.dataset.view === 'ready')); assert.doesNotMatch(await page.locator('#progress-words').textContent(), /genome|choice/i);
  assert.deepEqual(errors, []); console.log('Settings, a missing key and saved creatures work against the real server; no Jev call.');
} finally { await browser?.close(); server.kill(); await stopped; }
