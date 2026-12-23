// A body that cannot be built: the creature before it stays, the words say what happened, and trying again asks Jev nothing.
// The parts of the body are kept from arriving, as on a line that breaks down; then they come again. No Jev call.      Run: npm run test:build
import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import { createServer } from 'node:net'; import { existsSync } from 'node:fs'; import { mkdtemp } from 'node:fs/promises'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { chromium } from 'playwright'; import { replay, words } from './replay.mjs';
const root = new URL('../', import.meta.url), python = process.env.FORGE_PYTHON || new URL('.venv/bin/python', root).pathname;
const port = await new Promise(ok => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); }), { TYPESAFE_API_KEY, ...env } = process.env, base = `http://127.0.0.1:${port}`;
const server = spawn(existsSync(python) ? python : 'python3', ['-m', 'uvicorn', 'backend.app:app', '--host', '127.0.0.1', '--port', String(port)], { cwd: root, env: { ...env, TYPESAFE_API_KEY: 'build-test-no-call', FORGE_JEV_OFFLINE: '1', FORGE_KEY_FILE: '/nonexistent', FORGE_DATA_DIR: await mkdtemp(join(tmpdir(), 'forge-build-test-')) }, stdio: 'ignore' });
for (let i = 0; !await fetch(`${base}/api/info`).then(r => r.ok).catch(() => false); i++) { if (i > 150) throw new Error('The server did not start'); await new Promise(ok => setTimeout(ok, 100)); }
const browser = await chromium.launch({ headless: true, executablePath: process.env.FORGE_CHROME || ['/usr/bin/google-chrome'].find(existsSync) });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' }), p = await context.newPage(); p.setDefaultTimeout(30000); let broken = false, held = 0;
  await context.route('**/assets3d/**', r => { if (!broken) return r.continue(); held++; return r.abort(); });
  await replay(p, 'grimspike', { gap: 60, last: 60 }); await p.goto(base); await p.waitForFunction(() => window.CreatureForge?.viewer);
  const idle = () => p.waitForFunction(() => !CreatureForge.state.busy), stands = () => p.evaluate(() => ({ genome: JSON.stringify(CreatureForge.state.genome), shown: CreatureForge.viewer.model === CreatureForge.state.model, some: !!CreatureForge.state.model, asked: window.asked.length })), said = () => p.locator('#progress').innerText();
  const send = async t => { await p.locator('#words').fill(t); await p.locator('#send').click(); await p.waitForFunction(() => CreatureForge.state.busy); await idle(); await p.waitForTimeout(300); };
  // The first creature of all: nothing stood here before, and nothing is claimed to.
  broken = true; await send(words('grimspike')); assert.match(await said(), /could not be built/); assert.doesNotMatch(await said(), /still here/); assert((await stands()).asked === 1 && held > 0);
  broken = false; await p.locator('#retry').click(); await idle(); const first = await stands(); assert(first.some && first.shown && first.asked === 1, 'trying again asks nothing'); console.log('ok the first creature, and trying again');
  // Another one, with the creature before it kept.
  await p.locator('.choice label').nth(1).click(); broken = true; held = 0;
  await p.evaluate(() => { [...document.querySelectorAll('#shelf button')].find(b => /headless horse|Drizzle/i.test(b.innerText + b.title + (b.getAttribute('aria-label') || ''))).click(); }).catch(() => {}); await p.waitForTimeout(500); await idle(); await p.waitForTimeout(300);
  assert(held > 0, 'it was really kept from building'); assert.match(await said(), /could not be built\. The one before it is still here/); const kept = await stands(); assert.equal(kept.genome, first.genome); assert(kept.shown, 'the creature before it stands on the stage'); assert.equal(kept.asked, 1);
  broken = false; await p.locator('#retry').click(); await p.waitForFunction(g => !CreatureForge.state.busy && JSON.stringify(CreatureForge.state.genome) !== g, first.genome); const next = await stands(); assert(next.shown && next.asked === 1); console.log('ok a creature that is opened');
  console.log('all good');
} finally { await browser.close(); server.kill(); }
