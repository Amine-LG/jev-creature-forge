// The page in a real browser without a GPU, with stand-ins for Jev, the body and the 3D view (?mock=1). No Jev call.
// Run: npm run test:page     Screenshots: FORGE_SCREENSHOTS=/some/folder npm run test:page
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { existsSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }, shots = process.env.FORGE_SCREENSHOTS; if (shots) mkdirSync(shots, { recursive: true });
const server = createServer(async (q, r) => { const path = new URL(q.url, 'http://x').pathname; try { const body = await readFile(new URL('.' + (path === '/' ? '/static/index.html' : path), root)); r.writeHead(200, { 'content-type': types[extname(path)] || 'text/html' }); r.end(body); } catch { r.writeHead(404); r.end(); } });
await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${server.address().port}/`;
const chrome = process.env.FORGE_CHROME || ['/usr/bin/google-chrome'].find(existsSync), browser = await chromium.launch({ headless: true, executablePath: chrome, args: ['--disable-gpu'] }), errors = [], done = [];
const open = async (options = {}, query = '?mock=1') => { const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, ...options }), page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); }); await page.goto(base + query); await page.waitForFunction(() => window.CreatureForge?.viewer); return page; };
const log = p => p.evaluate(() => window.mockLog), now = p => p.evaluate(() => { const { busy, stage, error, note, timings, genome, model } = CreatureForge.state, c = document.querySelector('#creature'); return { busy, stage, error, note, timings, words: genome?.words, key: model?.key, seen: getComputedStyle(c).visibility === 'visible', line: document.querySelector('#progress-words').textContent }; });
const still = p => p.waitForFunction(() => !CreatureForge.state.busy, null, { timeout: 8000 }), ask = async (p, words) => { await p.locator('#words').fill(words); await p.keyboard.press('Enter'); }, shot = (p, name) => shots && p.screenshot({ path: `${shots}/${name}.png` }), check = name => done.push(name);

const fits = q => q.evaluate(() => { const out = []; if (document.documentElement.scrollWidth > innerWidth) out.push('sideways scroll'); for (const e of document.querySelectorAll('button, .choice label, textarea')) { if (!e.checkVisibility({ visibilityProperty: true })) continue; const r = e.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth + .5 || r.top < 0 || r.bottom > innerHeight + .5) out.push(`${e.id || e.textContent} outside`); if (r.height < 40 || r.width < 40) out.push(`${e.id || e.textContent} small ${r.width}x${r.height}`); } const f = document.querySelector('#words'); if (f.scrollHeight > f.clientHeight + 1) out.push('placeholder cut'); return out; });

try {
  const p = await open(); await shot(p, 'first');
  assert.equal(await p.locator('#send').textContent(), 'Create'); assert.equal(await p.locator('#download').isVisible(), false); assert.equal(await p.locator('#choice').isVisible(), false);
  assert.doesNotMatch(await p.locator('body').innerText(), /without jev|genome|gene|recipe/i); check('first visit shows one input and nothing to learn');

  // Every stage, in order, each tied to its work; one build, one reveal.
  await p.evaluate(() => { window.seen = []; new MutationObserver(() => { const t = document.querySelector('#progress-words').textContent; if (t && seen.at(-1) !== t) seen.push(t); }).observe(document.querySelector('#progress-words'), { childList: true, characterData: true, subtree: true }); });
  await ask(p, 'An owl crossed with an octopus, made of wet stone'); await p.waitForFunction(() => CreatureForge.state.stage === 'Growing the skin'); await p.waitForTimeout(200); await shot(p, 'forming'); await still(p);
  assert.deepEqual(await p.evaluate(() => seen), ['Understanding', 'Choosing the body', 'Growing the skin', 'Finishing']); assert.deepEqual((await log(p)).filter(x => /^(make|show)/.test(x)).map(x => x.split(' ')[0]), ['make', 'show']); await p.waitForTimeout(80); let s = await now(p); assert(s.seen); for (const k of ['left', 'answers', 'body', 'skin', 'shown', 'total']) assert(Number.isFinite(s.timings[k]), k); check('stages in order, built once, shown once');

  // With a creature, the input says what will happen.
  assert.equal(await p.locator('#send').textContent(), 'Change it'); assert(await p.locator('input[value="edit"]').isChecked()); assert.match(await p.locator('#words').getAttribute('placeholder'), /Change its head to a dinosaur/); assert.equal(await p.locator('#words').inputValue(), ''); await shot(p, 'ready');
  await p.locator('.choice label', { hasText: 'New creature' }).click(); assert.equal(await p.locator('#send').textContent(), 'Create new'); assert.match(await p.locator('#words').getAttribute('placeholder'), /owl/); await shot(p, 'ready-new'); await p.locator('.choice label', { hasText: 'Change this one' }).click();
  await p.locator('#examples button', { hasText: 'Give it wings' }).click(); assert.equal(await p.locator('#words').inputValue(), 'Give it wings'); check('change or new is obvious, examples fill the input');

  // The old creature is gone within 100 ms of the click.
  await p.evaluate(() => { const c = document.querySelector('#creature'); document.querySelector('#send').addEventListener('click', e => { const t = e.timeStamp; const look = () => getComputedStyle(c).visibility === 'hidden' ? window.gone = performance.now() - t : requestAnimationFrame(look); requestAnimationFrame(look); }, { once: true }); });
  await p.locator('#send').click(); await p.waitForFunction(() => window.gone !== undefined && CreatureForge.state.timings.left !== undefined); const gone = await p.evaluate(() => [gone, CreatureForge.state.timings.left]); assert(gone[0] < 100 && gone[1] < 100, `left after ${gone} ms`); await still(p); assert.equal((await now(p)).words, 'Give it wings'); check(`the old creature leaves at once (${gone.map(Math.round).join(' and ')} ms)`);

  // A second request cancels the first; its result never appears.
  await ask(p, 'slow make it red'); await p.waitForTimeout(700); await ask(p, 'make it a dinosaur'); await still(p); await p.waitForTimeout(1800); s = await now(p); assert.equal(s.words, 'make it a dinosaur'); let l = await log(p); assert(l.includes('stopped slow make it red')); assert(!l.some(x => /^(make|show) slow/.test(x)));
  await ask(p, 'make it blue'); await p.waitForFunction(() => CreatureForge.state.stage === 'Finishing'); await ask(p, 'make it red'); await still(p); await p.waitForTimeout(700); l = await log(p); assert(l.includes('make make it blue') && !l.includes('show make it blue')); assert.equal((await now(p)).words, 'make it red'); check('a new submission cancels the old one, while asking and while building');

  // Nothing done: one sentence, same creature back. Partly done: new creature and the sentence.
  await ask(p, 'nothing remove the tail'); await still(p); s = await now(p); assert.match(s.line, /It has no tail/); assert(s.seen); assert.equal(s.key, 'make it red'); assert.equal((await log(p)).at(-1), 'show make it red'); assert.equal(await p.locator('#words').inputValue(), 'nothing remove the tail'); await shot(p, 'note');
  await ask(p, 'partly older and made of light'); await still(p); s = await now(p); assert.match(s.line, /cannot be made of light/); assert.equal(s.words, 'partly older and made of light'); check('notes are shown and the creature is restored');

  // An error, in the same place, with a retry that works.
  await ask(p, 'fail give it eight legs'); await still(p); s = await now(p); assert.match(s.error, /did not answer/); assert(s.seen, 'the old creature is back'); assert.equal(s.words, 'partly older and made of light'); await shot(p, 'error'); await p.locator('#retry').click(); await still(p); s = await now(p); assert.equal(s.words, 'fail give it eight legs'); assert.equal(s.error, ''); assert.equal(await p.locator('#retry').isVisible(), false); await ask(p, 'broken make it blue'); await still(p); assert.equal((await now(p)).error, 'This one could not be built.'); assert((await now(p)).seen); assert.match(errors.pop(), /x is undefined/); await ask(p, 'pebble'); await still(p); assert.match((await now(p)).line, /Those words do not say/); check('errors keep the creature and can be tried again');

  // Stop, undo, why, a tapped part.
  await ask(p, 'slow make it tall'); await p.locator('#stop').click(); s = await now(p); assert(!s.busy && s.seen && s.words === 'fail give it eight legs'); await p.locator('#words').fill('');
  await p.locator('#menu-button').click(); await shot(p, 'menu'); await p.locator('#undo').click(); s = await now(p); assert.equal(s.words, 'partly older and made of light'); assert.equal(s.key, s.words);
  await p.locator('#creature').click({ position: { x: 900, y: 300 } }); assert.equal(await p.locator('#bubble').textContent(), 'A dinosaur head, as you asked.'); await shot(p, 'part'); await p.locator('#creature').click({ position: { x: 100, y: 300 } }); assert.equal(await p.locator('#bubble').isVisible(), false);
  await p.locator('#menu-button').click(); await p.locator('#why').click(); assert.equal(await p.locator('#why-list div').count(), 5); await shot(p, 'why'); await p.keyboard.press('Escape'); check('stop, undo, why and the tapped part');

  // Download, save, open again.
  await p.locator('#download').click(); await p.waitForFunction(() => mockLog.at(-1).startsWith('download')); await p.waitForFunction(() => !document.querySelector('#download').disabled); await p.locator('#menu-button').click(); const [file] = await Promise.all([p.waitForEvent('download'), p.locator('#save').click()]); assert.match(file.suggestedFilename(), /^an-owl-crossed.*\.recipe\.json$/); const path = await file.path(), text = await readFile(path, 'utf8'); assert.doesNotMatch(text, /api_key/);
  await p.locator('#file').setInputFiles({ name: 'x.recipe.json', mimeType: 'application/json', buffer: Buffer.from(text) }); await still(p); assert.equal((await now(p)).key, 'opened'); await p.locator('#file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') }); await still(p); assert.match((await now(p)).error, /not a saved creature/); assert((await now(p)).seen); check('download, save and open');

  // No key: say so, take it, never show it again, carry on.
  await ask(p, 'nokey make it red'); await still(p); assert.match((await now(p)).line, /Add your key/); await p.locator('#retry').click(); await p.locator('#api-key').fill('ts-secret-123'); await shot(p, 'settings'); await p.locator('#save-key').click(); await p.waitForFunction(() => /saved until/.test(document.querySelector('#key-status').textContent)); assert.equal(await p.locator('#api-key').inputValue(), ''); assert.doesNotMatch(await p.content(), /ts-secret-123/); await p.waitForFunction(() => CreatureForge.state.genome?.words === 'nokey make it red'); await still(p); assert.equal(await p.locator('#settings-dialog').isVisible(), false); check('settings take a key, never echo it, and carry on');
  await p.locator('#menu-button').click(); await p.locator('#credits').click(); await p.waitForFunction(() => document.querySelectorAll('#credits-list a').length > 5); await shot(p, 'credits'); await p.context().close();

  // Sizes: everything visible, nothing outside, big enough to tap.
  for (const [width, height, touch] of [[360, 640, true], [390, 844, true], [1366, 768], [1920, 1080]]) {
    const q = await open({ viewport: { width, height }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: touch ? 2 : 1 }); if (width === 390) await shot(q, 'phone-first'); assert.deepEqual(await fits(q), [], `first visit at ${width}`); await ask(q, 'An owl crossed with an octopus'); await q.waitForTimeout(700); if (width === 390) await shot(q, 'phone-forming'); await still(q); await q.waitForTimeout(100); await shot(q, `ready-${width}`);
    const bad = await fits(q); assert.deepEqual(bad, [], `${width}x${height}`);
    if (width === 390) { await q.locator('#menu-button').click(); await shot(q, 'phone-menu'); } await q.context().close();
  } check('360, 390, 1366 and 1920 wide');

  const d = await open({}, '?mock=1&dev=1'); await ask(d, 'a wolf'); await still(d); await d.locator('#dev button').click(); await still(d); assert.equal((await now(d)).key, 'plain'); assert.match(await d.locator('#dev pre').textContent(), /answers \d+ ms/); await shot(d, 'dev'); await d.context().close(); check('developer view');
  assert.deepEqual(errors, []); console.log(done.map(x => '✓ ' + x).join('\n') + `\n${done.length} page checks passed`);
} catch (e) { console.log(done.map(x => '✓ ' + x).join('\n')); console.error(e, errors); process.exitCode = 1; } finally { await browser.close(); server.close(); }
