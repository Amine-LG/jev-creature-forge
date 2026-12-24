// Visitors during an update of the hosted site: a page never works with files of two versions. A real browser that keeps its files between visits, the real
// server with a pretend Jev, and between them a stand-in for Cloudflare, which tells browsers to keep program files for four hours whatever the server says.
//   node tests/update-browser.mjs [--shots DIR]
import assert from 'node:assert/strict'; import { spawn, execFileSync } from 'node:child_process'; import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { createServer, request } from 'node:http'; import { join } from 'node:path'; import { fileURLToPath } from 'node:url'; import { chromium } from 'playwright';
const root = fileURLToPath(new URL('../', import.meta.url)), at = process.argv.indexOf('--shots'), shots = at > 0 && process.argv[at + 1], work = (mkdirSync(join(root, 'artifacts'), { recursive: true }), mkdtempSync(join(root, 'artifacts/update-'))), data = join(work, 'data'), wait = ms => new Promise(ok => setTimeout(ok, ms)); mkdirSync(data);
const port = 8500 + Math.floor(Math.random() * 400), env = { PATH: process.env.PATH, HOME: process.env.HOME, FORGE_KEY_FILE: '/dev/null', TYPESAFE_API_KEY: "the-site's-pretend-key", FORGE_HOSTED: '1', FORGE_DATA_DIR: data, FORGE_PORT: String(port), FORGE_COOKIE_SECRET: 'c'.repeat(40), PRETEND_BILLS: join(work, 'bills'), PRETEND_SLOW: '.05', FORGE_MINUTE_READ: '100000', FORGE_TURNSTILE_SITE_KEY: 'site', FORGE_TURNSTILE_SECRET_KEY: 'secret' }, py = join(root, '.venv/bin/python');
const calls = () => existsSync(env.PRETEND_BILLS) ? readFileSync(env.PRETEND_BILLS, 'utf8').trim().split('\n').length : 0;

// A version is a copy of the app in which these files say who they are.
const TOLD = ['app.js', 'ui/ask.js', 'ui/server.js', 'ui/hosted.js', 'ui/library/index.js', 'forge3d/viewer.js', 'forge3d/maker.js'];
function version(name) {
  const dir = join(work, name); mkdirSync(dir); execFileSync('cp', ['-al', ...['backend', 'jev_lab', 'library', 'static'].map(d => join(root, d)), dir]); cpSync(join(root, 'tests/pretend_site.py'), join(dir, 'tests/pretend_site.py'), { recursive: true });
  for (const f of TOLD) { const p = join(dir, 'static', f), text = readFileSync(p); rmSync(p); writeFileSync(p, text); appendFileSync(p, `\n;(globalThis.built ??= {})['${f}'] = '${name}';\n`); }
  const p = join(dir, 'static/ui/page.css'), text = readFileSync(p); rmSync(p); writeFileSync(p, text); appendFileSync(p, `\n:root { --built: ${name}; }\n`); return dir;
}
let server = null, up = false; const begin = async dir => { server = spawn(py, ['-m', 'tests.pretend_site'], { cwd: dir, env, stdio: 'ignore' }); for (let i = 0; i < 200; i++) { try { await fetch(`http://127.0.0.1:${port}/api/info`); up = true; return; } catch { await wait(100); } } throw new Error('no server'); };
const update = async (dir, away = 0) => { up = false; const gone = new Promise(ok => server.once('exit', ok)); server.kill(); await gone; await wait(away); await begin(dir); };

// Cloudflare and nginx: files are kept when the server allows it, browsers are told four hours at least, and while the app is away a small page says so.
const edge = new Map(); let hold = null;
const proxy = createServer(async (q, r) => {
  const file = /\.(js|css|glb|webp|jpg|png|svg|woff2)$/.test(q.url.split('?')[0]); if (hold && file) await hold(q.url); if (file && edge.has(q.url)) { const [heads, body] = edge.get(q.url); r.writeHead(200, heads); return r.end(body); }
  if (!up) { r.writeHead(503, { 'content-type': 'text/html', 'cache-control': 'no-store' }); return r.end('<p>Creature Forge is being updated.'); }
  const up_ = request({ host: '127.0.0.1', port, path: q.url, method: q.method, headers: { ...q.headers, 'accept-encoding': 'identity' } }, a => { const parts = [], heads = { ...a.headers }, keep = heads['cache-control'] || '', long = +(/max-age=(\d+)/.exec(keep)?.[1] || 0), store = !/no-store/.test(keep); if (file && store && long < 14400) heads['cache-control'] = 'max-age=14400';
    r.writeHead(a.statusCode, heads); a.on('data', d => { parts.push(d); r.write(d); }); a.on('end', () => { r.end(); if (file && a.statusCode === 200 && long > 14400) edge.set(q.url, [heads, Buffer.concat(parts)]); }); });
  up_.on('error', () => { r.writeHead(503, { 'content-type': 'text/html', 'cache-control': 'no-store' }); r.end(); }); q.pipe(up_);
});
await new Promise(ok => proxy.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${proxy.address().port}/`;
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch()), context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
await context.route('https://challenges.cloudflare.com/**', r => r.fulfill({ contentType: 'text/javascript', body: 'window.turnstile = { render: (b, o) => { setTimeout(() => o.callback("person"), 50); return "1"; }, remove() {} };' }));
for (const end of ['SIGTERM', 'SIGINT']) process.once(end, () => { server?.kill(); process.exit(1); });

const open = async () => { const p = await context.newPage(); p.setDefaultTimeout(20000); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.goto(base, { waitUntil: 'commit' }); return p; }, ready = p => p.waitForFunction(() => window.CreatureForge && document.querySelector('.site-note') && document.querySelector('#shelf button'));
const built = p => p.evaluate(() => ({ ...window.built, 'page.css': getComputedStyle(document.documentElement).getPropertyValue('--built').trim() })), only = async (p, name, when) => { const b = await built(p); assert.deepEqual([...new Set(Object.values(b))], [name], `${when}: ${JSON.stringify(b)}`); return Object.keys(b).length; };
const creature = async p => { await p.locator('#shelf button').first().click(); await p.waitForFunction(() => CreatureForge.state.model && !CreatureForge.state.busy, null, { timeout: 60000 }); }, shot = (p, n) => shots && p.screenshot({ path: join(shots, `update-${n}.png`) }), told = p => p.waitForFunction(() => { const e = document.querySelector('#site-panel'); return e && !e.hidden && /updated/i.test(e.innerText); }).catch(async e => { await shot(p, 'fail'); throw new Error(`not told: ${await p.evaluate(() => JSON.stringify([document.body.dataset.view, CreatureForge.state.busy, document.querySelector('#progress').innerText, document.querySelector('#site-panel')?.innerText, performance.getEntriesByType('resource').filter(e => e.responseStatus >= 400).map(e => e.name + e.responseStatus)]))} ${e.message}`); });
try {
  const [A, B, C, D, E, F, G] = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(version); for (const what of ['start', 'public']) execFileSync(py, ['-m', 'backend.money', what], { cwd: A, env }); await begin(A);
  let p = await open(); await ready(p); await creature(p); assert(await only(p, 'A', 'the first visit') === 8); await p.close();

  await update(B); p = await open(); await ready(p); await creature(p); const n = await only(p, 'B', 'the next visit, right after an update'); console.log(`ok a new visit after an update: ${n} files, all new`); assert.deepEqual(p.errors, []); await p.close();

  // A page that was open all the time, with a sentence half written.
  p = await open(); await ready(p); await p.locator('#words').click(); await p.keyboard.type('a heron made of rain'); await update(C); await p.locator('#shelf button').first().click(); await told(p); await only(p, 'B', 'the open page'); await shot(p, 'told');
  await p.getByRole('button', { name: 'Reload' }).click(); await p.waitForFunction(() => window.built?.['app.js'] === 'C'); await ready(p); assert.equal(await p.inputValue('#words'), 'a heron made of rain'); await creature(p); await only(p, 'C', 'after Reload'); console.log('ok an open page says so, and Reload keeps the words'); await p.close();

  // One with a creature on it: tapping a part and asking for something new are both refused, and nothing is paid.
  p = await open(); await ready(p); await creature(p); await update(D); const paid = calls(); await p.evaluate(() => CreatureForge.submit('a kettle that sings', 'new')); await told(p); assert.equal(calls(), paid); assert(await p.evaluate(() => !!CreatureForge.state.model), 'the creature stays'); await only(p, 'C', 'a page with a creature'); console.log('ok a page with a creature: told, nothing paid, the creature stays'); await p.close();

  // The page came from one version and its files are asked for while the next one takes over: it finds its way by itself.
  let first = true; hold = async url => { if (/app\.js/.test(url) && first) { first = false; hold = null; await update(E, 1500); } }; p = await open(); await p.waitForFunction(() => window.built?.['app.js'], null, { timeout: 40000 }); await ready(p); await creature(p); await only(p, 'E', 'a page loaded during the update'); console.log('ok a page loaded in the middle of an update comes right by itself'); await p.close();
  // The same, a moment later: the page runs already, and the part of it for this site is what comes too late.
  await update(F); first = true; hold = async url => { if (/ui\/hosted\.js/.test(url) && first) { first = false; hold = null; await update(G, 500); } }; p = await open(); await p.waitForFunction(() => window.built?.['app.js'] === 'G', null, { timeout: 40000 }); await ready(p); await creature(p); await only(p, 'G', 'a page updated while it starts'); console.log('ok a page updated while it starts comes right too'); await p.close();
  console.log('all good');
} finally { await browser.close(); proxy.close(); server?.kill(); rmSync(work, { recursive: true, force: true }); }
