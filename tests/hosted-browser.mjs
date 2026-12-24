// The hosted page in a real browser, on a phone and a desktop. The server's answers and Cloudflare's widget are simulated; the 3D view is the stand-in (?mock=view). No Jev call.
// Run: node tests/hosted-browser.mjs     Screenshots: FORGE_SCREENSHOTS=/some/folder     FORGE_CHROME names another browser.
import assert from 'node:assert/strict'; import { execFileSync } from 'node:child_process'; import { createServer } from 'node:http'; import { existsSync, mkdirSync, readFileSync } from 'node:fs'; import { readFile } from 'node:fs/promises'; import { extname } from 'node:path'; import { chromium } from 'playwright';

const root = new URL('../', import.meta.url), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }, shots = process.env.FORGE_SCREENSHOTS; if (shots) mkdirSync(shots, { recursive: true });
const PAGE = execFileSync(new URL('.venv/bin/python', root).pathname, ['-c', "from backend import about; print(about.page('http://127.0.0.1', '', False))"], { cwd: root, encoding: 'utf8' });      // as the hosted server sends it
const server = createServer(async (q, r) => { const path = new URL(q.url, 'http://x').pathname; try { let body = await readFile(new URL('.' + (path === '/' ? '/static/index.html' : path), root)); if (path === '/') body = PAGE; r.writeHead(200, { 'content-type': types[extname(path)] || 'text/html' }); r.end(body); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${server.address().port}/?mock=view`;
const browser = await chromium.launch({ headless: true, executablePath: process.env.FORGE_CHROME || ['/usr/bin/google-chrome'].find(existsSync), args: ['--disable-gpu'] }), errors = [];
const kept = JSON.parse(readFileSync(new URL('static/gallery/pompomfang.json', root))), REPO = 'https://github.com/Amine-LG/jev-creature-forge';

// Cloudflare's script. window.cf: 'ok' answers by itself, 'click' wants a person first.
const CLOUDFLARE = `window.turnstile = { render(box, o) { window.rendered = (window.rendered || 0) + 1; const n = window.rendered, give = () => o.callback('token-' + n); window.options = o;
  if (window.cf === 'click') setTimeout(() => { o['before-interactive-callback'](); const b = document.createElement('button'); b.id = 'cf-box'; b.type = 'button'; b.textContent = 'Verify you are human'; b.style.cssText = 'width:100%;height:65px;border:1px solid #999;background:#fff;color:#000'; b.onclick = () => { b.remove(); o['after-interactive-callback'](); give(); }; box.append(b); }, 100); else setTimeout(give, 100); return n; }, remove() { document.querySelector('#cf-box')?.remove(); } };`;

// The server: /api/info, /api/check and the two creating routes. window.refuse = [code, 'http' | 'stream'] refuses the next ones.
function simulate({ kept, repo }) {
  const native = window.fetch.bind(window), json = (v, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } }), back = new Date(Date.now() + 3 * 3600e3 + 5 * 60e3).toISOString();
  window.sent = []; window.left = 15; window.checks = []; window.refuse = null;
  window.fetch = async (path, init = {}) => {
    if (!String(path).startsWith('/api/')) return native(path, init); const body = init.body ? JSON.parse(init.body) : {}; window.sent.push({ path, headers: init.headers || {}, body });
    if (path === '/api/info') return json({ model: 'jev-1', key_configured: false, key_source: 'none', public: true, hosted: { left: window.left, per_day: 15, why: window.why || null, back_at: back, site_key: '0xTEST', checked: false, repo } });
    if (path === '/api/check') { window.checks.push(body.token); return json({ checked: true, left: window.left }); }
    if (path === '/api/phenotype') return json({ genome: body.genome, phenotype: kept.phenotype, explain: kept.explain });
    const [code, how, times = 1] = window.refuse || []; if (code) { if (times > 1) window.refuse = [code, how, times - 1]; else window.refuse = null; const why = { code, back_at: back, ...(code === 'too_fast' ? { wait: 20 } : {}) }; return how === 'http' ? json({ detail: 'refused', ...why }, 429) : new Response(JSON.stringify({ type: 'start' }) + '\n' + JSON.stringify({ type: 'error', message: 'refused', ...why }) + '\n'); }
    window.left--; return new Response([{ type: 'start' }, { type: 'done', genome: { ...kept.genome, n: window.left }, phenotype: kept.phenotype, decisions: kept.decisions, tree: [], totals: { requests: 6, reported_cost_usd: .0006 }, left: window.left }].map(e => JSON.stringify(e)).join('\n') + '\n');
  };
}

async function open(size, { blocked = false, cf = 'ok', why = null } = {}) {
  const [width, height] = size.split('x').map(Number), touch = width < 900, context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch }), p = await context.newPage(), loads = [], state = { blocked }; p.setDefaultTimeout(30000); p.on('pageerror', e => errors.push(`${size} ${e.message}`));
  await p.route('https://challenges.cloudflare.com/**', r => { loads.push(r.request().url()); return state.blocked ? r.abort() : r.fulfill({ contentType: 'text/javascript', body: CLOUDFLARE }); });
  await p.addInitScript(simulate, { kept, repo: REPO }); await p.addInitScript(([c, w]) => { window.cf = c; window.why = w; localStorage.setItem('creature-forge-tapped', '1'); }, [cf, why]); await p.goto(base); await p.waitForSelector('.site-note'); await p.waitForSelector('#shelf button', { state: 'attached' }); await p.waitForTimeout(500);
  return Object.assign(p, { loads, blocked: v => { state.blocked = v; }, size, context_: context });
}
const shot = (p, name) => shots && p.screenshot({ path: `${shots}/${p.size}-${name}.png` }), ok = (p, what) => console.log('ok', p.size, what);
const idle = p => p.waitForFunction(() => !CreatureForge.state.busy), type = async (p, words) => { await p.locator('#words').click(); await p.locator('#words').fill(''); await p.keyboard.type(words); }, submit = async (p, words) => { await p.evaluate(w => CreatureForge.submit(w, 'new'), words); await idle(p); await p.waitForTimeout(150); };
// The notice is inside the window and nothing lies on it, and it lies on no control.
const clear = async (p, when) => assert.deepEqual(await p.evaluate(() => { const n = document.querySelector('.site-note'), r = n.getBoundingClientRect(), out = []; if (!n.checkVisibility()) out.push('not there'); if (r.left < 0 || r.right > innerWidth + .5 || r.top < 0 || r.bottom > innerHeight + .5) out.push('outside'); if (document.documentElement.scrollWidth > innerWidth) out.push('sideways scroll');
  for (const e of document.querySelectorAll('#ask button, #ask textarea, #ask .choice label')) { if (n.contains(e) || !e.checkVisibility({ visibilityProperty: true })) continue; const b = e.getBoundingClientRect(), row = e.closest('#examples')?.getBoundingClientRect(); if (row && b.top >= row.bottom) continue; /* a second idea that does not fit its one line is hidden */ if (b.width && b.left < r.right - 1 && b.right > r.left + 1 && b.top < r.bottom - 8 && b.bottom > r.top + 8) out.push('over ' + (e.id || e.textContent)); }
  const at = document.elementFromPoint(r.left + r.width / 2, r.top + 6); if (!n.contains(at)) out.push('covered by ' + at?.outerHTML.slice(0, 60)); return out; }), [], `${p.size} ${when}`);

async function walk(size) {
  let p = await open(size);
  // Nothing of Cloudflare on the first load, nothing about keys anywhere.
  assert.deepEqual(p.loads, []); await clear(p, 'first'); for (const id of ['#settings', '#settings-dialog', '#add-key']) assert.equal(await p.locator(id).count(), 0, id); assert.doesNotMatch(await p.evaluate(() => document.body.textContent), /Jev key|your key|API key|add it here/i); assert.equal(await p.locator('input[type=password]').count(), 0); assert.equal(await p.locator('.site-note strong').isVisible(), false); await shot(p, '1-first'); ok(p, 'first load: no key, no Cloudflare');
  await p.locator('.site-note button').click(); assert.match(await p.locator('#site-more').innerText(), /cookie[\s\S]*Turnstile[\s\S]*odd[\s\S]*Read the code/); await shot(p, '2-more'); await p.keyboard.press('Escape'); ok(p, 'More');
  // Typing loads the script; sending checks once, unseen, then makes it.
  await type(p, 'a small fox of glass'); await p.waitForFunction(() => window.turnstile); assert.equal(p.loads.length, 1); assert.match(p.loads[0], /render=explicit/); await clear(p, 'typing'); await shot(p, '3-typing'); await p.locator('#send').click(); await idle(p); await p.waitForFunction(() => CreatureForge.state.model);
  assert.deepEqual(await p.evaluate(() => window.sent.filter(s => /check|generate/.test(s.path)).map(s => s.path)), ['/api/check', '/api/generate']); assert.equal(await p.evaluate(() => window.options.action + window.options.appearance + window.options.sitekey), 'makeinteraction-only0xTEST'); assert.equal(await p.locator('.site-check[data-asking]').count(), 0);
  assert.equal((await p.locator('.site-note strong').innerText()).trim(), '14 left today.'); await p.waitForTimeout(600); await clear(p, 'ready'); await shot(p, '4-made');
  await submit(p, 'a heron made of moss'); assert.equal(await p.evaluate(() => window.checks.length), 1); assert.equal((await p.locator('.site-note strong').innerText()).trim(), '13 left today.'); ok(p, 'one quiet check, and what is left');
  // The cookie ran out: checked again quietly and asked once more. Twice refused: said, not repeated.
  const count = path => p.evaluate(x => window.sent.filter(s => s.path === x).length, path); let before = await count('/api/generate'); await p.evaluate(() => { window.refuse = ['check_needed', 'stream']; }); await submit(p, 'a toad in a crown'); assert.equal(await count('/api/generate'), before + 2); assert.deepEqual(await p.evaluate(() => window.checks), ['token-1', 'token-2']); assert.equal(await p.evaluate(() => CreatureForge.state.error), '');
  before += 2; await p.evaluate(() => { window.refuse = ['check_needed', 'http', 9]; }); await submit(p, 'a newt of brass'); assert.equal(await count('/api/generate'), before + 2); assert.match(await p.locator('#progress-words').innerText(), /did not work/); await p.evaluate(() => { window.refuse = null; }); ok(p, 'check_needed: once more, never in a loop');
  assert.equal(await p.evaluate(() => window.sent.filter(s => 'x-jev-key' in s.headers).length), 0);
  // Every limit: a calm panel over nothing that matters, the creature stays.
  const was = await p.evaluate(() => JSON.stringify(CreatureForge.state.genome)), panel = p.locator('#site-panel');
  for (const [code, how, words] of [['visitor_limit', 'http', /your 15 creatures[\s\S]*in 3 hours/], ['address_limit', 'http', /internet connection/], ['day_budget', 'stream', /used up\. It refills .*at \d.*in 3 hours/], ['total_budget', 'http', /on this site is used up/], ['jev_off', 'stream', /resting/], ['jev_down', 'stream', /cannot be reached/]]) {
    await p.evaluate(r => { window.refuse = r; }, [code, how]); await submit(p, `a bat for ${code.replace('_', ' ')}`); await panel.waitFor(); assert.match(await panel.innerText(), words, code); assert.equal(await p.evaluate(() => JSON.stringify(CreatureForge.state.genome)), was, `${code}: the creature stays`); assert.notEqual(await p.evaluate(() => document.activeElement.closest?.('#site-panel') !== null), true, 'focus is not taken');
    const link = panel.getByRole('link', { name: 'Run it yourself' }); assert.deepEqual([await link.getAttribute('href'), await link.getAttribute('target'), await link.getAttribute('rel')], [REPO, '_blank', 'noopener']);
    assert.deepEqual(await panel.evaluate(e => [...e.querySelectorAll('h2, p, a, button')].filter(x => { const r = x.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight || !x.contains(at); }).map(x => x.textContent)), [], `${code}: all of it can be seen`); await clear(p, code); await shot(p, `5-${code}`);
  }
  await panel.getByRole('button', { name: 'Look at the gallery' }).click(); await p.waitForFunction(() => document.querySelector('dialog.lib').open); assert.equal(await p.locator('#lib-tab-ready').getAttribute('aria-selected'), 'true'); await shot(p, '6-gallery'); await p.keyboard.press('Escape'); assert.equal(await panel.isVisible(), false); ok(p, 'six panels, gallery, the code');
  for (const [code, words] of [['too_fast', /Wait 20 seconds/], ['not_allowed', /not make that one/], ['own_key', /does not take keys/], ['not_here', /run Creature Forge yourself/], ['check_failed', /did not work/]]) { await p.evaluate(r => { window.refuse = r; }, [code, 'http']); await submit(p, `a mole for ${code.replace('_', ' ')}`); assert.match(await p.locator('#progress-words').innerText(), words, code); assert.equal(await panel.isVisible(), false); if (code === 'too_fast') await shot(p, '7-too-fast'); }
  ok(p, 'plain lines'); await p.context_.close();

  // No key yet: said before anything is asked, without a robot check. Once it is open, the next try works.
  p = await open(size, { why: 'opens_soon' }); assert.equal((await p.locator('.site-note strong').innerText()).trim(), 'Creating opens soon.'); await clear(p, 'opens soon'); await type(p, 'a finch of slate'); await p.locator('#send').click(); await p.locator('#site-panel').waitFor(); await idle(p);
  assert.match(await p.locator('#site-panel').innerText(), /Creating opens soon[\s\S]*let them dance[\s\S]*Look at the gallery[\s\S]*Run it yourself/); assert.deepEqual([p.loads.length, await p.evaluate(() => window.sent.filter(s => /check|generate/.test(s.path)).length)], [0, 0]); assert.equal(await p.locator('#words').inputValue(), 'a finch of slate'); await shot(p, '9-opens-soon');
  await p.evaluate(() => { window.why = null; }); await p.waitForTimeout(1600); await p.locator('#send').click();          /* a double press within a moment counts once (gate.js) */ await p.waitForFunction(() => CreatureForge.state.model && !CreatureForge.state.busy); assert.equal((await p.locator('.site-note strong').innerText()).trim(), '14 left today.'); assert.equal(await p.locator('#site-panel').isHidden(), true); ok(p, 'opens soon, then open'); await p.context_.close();

  // Cloudflare wants a click: the widget is on top, and can be pressed.
  p = await open(size, { cf: 'click' }); await type(p, 'a lynx of paper'); await p.locator('#send').click(); const box = p.locator('#cf-box'); await box.waitFor(); await p.waitForTimeout(200);
  assert.equal(await box.evaluate(b => { const r = b.getBoundingClientRect(); return b === document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.width >= 300; }), true, 'the widget is seen and not covered'); assert.match(await p.locator('.site-check p').innerText(), /One click/); await shot(p, '8-click'); await box.click(); await idle(p); await p.waitForFunction(() => CreatureForge.state.model); assert.equal(await p.locator('.site-check[data-asking]').count(), 0); ok(p, 'a click when Cloudflare needs one'); await p.context_.close();

  // Blocked: a clear sentence, the words stay, the gallery works, and trying again works once it can load.
  p = await open(size, { blocked: true }); await type(p, 'a crab of salt'); await p.locator('#send').click(); await idle(p); await p.waitForFunction(() => /could not load/.test(document.querySelector('#progress-words').textContent)); assert.equal(await p.locator('#words').inputValue(), 'a crab of salt'); assert.equal(await p.evaluate(() => window.sent.filter(s => /generate|check/.test(s.path)).length), 0); await shot(p, '9-blocked');
  p.blocked(false); await p.locator('#retry').click(); await idle(p); await p.waitForFunction(() => CreatureForge.state.model); ok(p, 'blocked, then tried again'); await p.context_.close();
}
try { for (const size of process.argv.length > 2 ? process.argv.slice(2) : ['390x844', '1366x768', '360x640']) await walk(size); assert.deepEqual(errors, []); console.log('all good'); } finally { await browser.close(); server.close(); }
