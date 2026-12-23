// Nothing is cut off and nothing lies on top of something else: every view and panel, at the six sizes the page is made for.
// Against a real, isolated server with a ready-made creature. No Jev call. Run: node tests/layout-browser.mjs [WIDTHxHEIGHT ...]
// FORGE_URL=http://127.0.0.1:8061 uses a running server, FORGE_SCREENSHOTS=/some/folder keeps a picture of every view, FORGE_PYTHON names the python.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync } from 'node:fs';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { createServer } from 'node:net';
import { chromium } from 'playwright';

const SIZES = process.argv.slice(2).length ? process.argv.slice(2) : ['1366x768', '1920x1080', '390x844', '360x640', '844x390', '820x1180'];
const shots = process.env.FORGE_SCREENSHOTS; if (shots) mkdirSync(shots, { recursive: true });
let server = null, stopped = null, base = process.env.FORGE_URL;
if (!base) {
  const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening'); const port = probe.address().port; await new Promise(ok => probe.close(ok));
  await mkdir('artifacts', { recursive: true }); const data = await mkdtemp('artifacts/layout-test-'), python = process.env.FORGE_PYTHON || (process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python');
  server = spawn(python, ['-m', 'uvicorn', 'backend.app:app', '--host', '127.0.0.1', '--port', String(port)], { env: { ...process.env, TYPESAFE_API_KEY: 'layout-test-no-call', FORGE_KEY_FILE: `${data}/no-key`, FORGE_DATA_DIR: data }, stdio: 'ignore' }); stopped = once(server, 'exit'); base = `http://127.0.0.1:${port}`;
}

// In the page: what a person could read or press, and every way it can be cut off or covered.
function audit() {
  const W = innerWidth, H = innerHeight, name = e => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.classList.length ? '.' + [...e.classList].join('.') : ''} "${(e.getAttribute('aria-label') || e.textContent || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
  const style = e => getComputedStyle(e), seen = e => { if (e.closest('[hidden], .sr, svg')) return false; let o = 1; for (let a = e; a; a = a.parentElement) { const s = style(a); if (s.display === 'none' || s.visibility === 'hidden') return false; o *= +s.opacity; } return o > .05; };
  const modal = [...document.querySelectorAll('dialog[open]')].pop(), layer = e => e.closest('dialog, #menu, #how, #part-panel, .tl-ways, #tree') || document.body;
  const items = [];
  for (const e of (modal || document.body).querySelectorAll('*')) {
    const control = e.matches('button, a[href], input, textarea, select'), text = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
    if (!control && !text.length || e.matches('option, optgroup, script, style, .tw-win i') ||      // .tw-win i: the same words once more, fading out while an answer lights up
      !seen(e) || !control && e.closest('button, a[href], select')) continue;
    let rects;
    if (control) rects = [...e.getClientRects()];             // a link over two lines is two boxes, not the one around both
    // A line of text is as high as its line, not as the tallest letter the font could draw.
    else rects = text.flatMap(n => { const r = document.createRange(); r.selectNodeContents(n); const s = style(e), line = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.2; return [...r.getClientRects()].map(q => { const less = Math.max(0, q.height - line) / 2; return new DOMRect(q.x, q.y + less, q.width, q.height - 2 * less); }); });
    rects = rects.filter(r => r.width > 1 && r.height > 1); if (rects.length) items.push({ e, rects, layer: layer(e) });
  }
  const found = [];
  for (const { e, rects } of items) {
    // Cut off: by the window, or by a box that hides or scrolls sideways without saying so. What is hidden altogether is left out on purpose.
    let cut = null;
    for (const r of rects) {
      let box = { l: 0, t: 0, r: W, b: H }, how = 'the window', freeX = false, freeY = false, gone = false, ellipsis = false;
      for (let a = e; a && a !== document.documentElement; a = a.parentElement) {
        const s = style(a), x = s.overflowX, y = s.overflowY; if (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none') ellipsis = true;
        if (a === document.body || x === 'visible' && y === 'visible' && !/paint|strict|content/.test(s.contain)) continue; if (a === e && e.matches('input, textarea, select')) continue;
        const b = a.getBoundingClientRect(), scrollX = /auto|scroll/.test(x), scrollY = /auto|scroll/.test(y);
        const said = scrollX && a.scrollWidth > a.clientWidth + 1 && (a.dataset.more !== undefined || s.scrollbarWidth !== 'none');
        if (scrollY) freeY = true; if (said) freeX = true;
        const out = !freeX && (r.right <= b.left + 1 || r.left >= b.right - 1) || !freeY && (r.bottom <= b.top + 1 || r.top >= b.bottom - 1); if (out) { gone = true; break; }
        if (!freeX && !(scrollX && a.scrollWidth <= a.clientWidth + 1 && !/hidden|clip/.test(x))) { if (b.left > box.l) { box.l = b.left; how = name(a); } if (b.right < box.r) { box.r = b.right; how = name(a); } }
        if (!freeY && !scrollY) { if (b.top > box.t) { box.t = b.top; how = name(a); } if (b.bottom < box.b) { box.b = b.bottom; how = name(a); } }
      }
      if (gone || ellipsis) continue;
      const over = Math.max(freeX ? 0 : box.l - r.left, freeX ? 0 : r.right - box.r, freeY ? 0 : box.t - r.top, freeY ? 0 : r.bottom - box.b);
      if (over > 2.5) cut = { by: how, px: Math.round(over) };
    }
    if (cut) found.push(`cut ${cut.px}px by ${cut.by}: ${name(e)}`);
  }
  // On top of each other, within one layer. A panel that lies over the page is meant to; two things of the same layer are not.
  const inside = (r, a) => { for (; a && a !== document.body; a = a.parentElement) { const s = style(a); if (s.overflowX === 'visible' && s.overflowY === 'visible') continue; const b = a.getBoundingClientRect(); r = { left: Math.max(r.left, b.left), right: Math.min(r.right, b.right), top: Math.max(r.top, b.top), bottom: Math.min(r.bottom, b.bottom) }; } return r; };
  const shown = items.map(i => ({ ...i, rects: i.rects.map(r => inside(r, i.e)).filter(r => r.right - r.left > 1 && r.bottom - r.top > 1) }));
  for (let i = 0; i < shown.length; i++) for (let j = i + 1; j < shown.length; j++) {
    const a = shown[i], b = shown[j]; if (a.layer !== b.layer || a.e.contains(b.e) || b.e.contains(a.e) || a.e.matches('input, textarea') && b.e.closest('.bar, .secret') === a.e.closest('.bar, .secret') && false) continue;
    const hit = a.rects.some(p => b.rects.some(q => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3));
    if (hit) found.push(`overlap: ${name(a.e)}  ON  ${name(b.e)}`);
  }
  return found;
}

const wait = ms => new Promise(ok => setTimeout(ok, ms)), failures = [];
let browser;
try {
  for (let i = 0; server; i++) { if (server.exitCode !== null || i > 100) throw new Error('Isolated backend did not start'); if (await fetch(`${base}/api/info`).then(r => r.ok).catch(() => false)) break; await wait(100); }
  browser = await chromium.launch({ headless: true, executablePath: process.env.FORGE_CHROME || ['/usr/bin/google-chrome'].find(existsSync) });
  for (const size of SIZES) {
    const [width, height] = size.split('x').map(Number), phone = width < 900, context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone }), page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(8000);
    const look = async view => { await wait(450); if (shots) await page.screenshot({ path: `${shots}/${view}-${size}.png` }); for (const f of await page.evaluate(audit)) failures.push(`${size} ${view}: ${f}`); };
    const still = async () => { await wait(200); await page.waitForFunction(() => !CreatureForge.state.busy, null, { timeout: 40000 }); };
    const press = selector => page.evaluate(s => document.querySelector(s)?.click(), selector);
    const escape = async () => { await page.keyboard.press('Escape'); await wait(350); };
    await page.goto(base); await page.waitForFunction(() => window.CreatureForge?.viewer && document.querySelector('#shelf button'), null, { timeout: 100000 }); await look('empty');
    await page.evaluate(() => document.querySelector('#shelf button[data-id*="dragon"], #shelf button').click()); await still(); await page.waitForFunction(() => CreatureForge.state.model, null, { timeout: 100000 }); await wait(1500); await look('creature');
    if (await page.locator('#more').isVisible()) { await press('#more'); await look('card-open'); await press('#more'); }
    await press('[data-move="dance"]'); await look('dance'); await press('[data-move="rest"]');
    await press('#menu-button'); await look('settings'); await page.evaluate(() => { document.querySelector('#menu').scrollTop = 1e6; }); await look('settings-end'); await press('#menu-close');
    await press('#creatures'); await page.waitForSelector('dialog.lib[open]'); await look('library'); await press('#lib-tab-ready'); await look('library-ready'); await escape();
    await press('#why'); await wait(500); await look('tree'); await press('#tree-all'); await look('how'); await page.locator('.hw-foot button', { hasText: 'Watch it grow' }).click(); await wait(3500); if (await page.locator('#tree-close').isVisible()) await look('grew'); await press('#tree-close'); await escape();
    if (await page.locator('#versus').isVisible()) { await press('#versus'); await look('why-jev'); await press('#versus-dialog button'); }
    await page.evaluate(() => CreatureForge.viewer.onPart('head')); await wait(1200); await look('part'); await escape(); await escape();
    await press('#card'); await page.waitForSelector('#card-dialog[open]'); await look('card'); await escape();
    await press('#credits'); await wait(300); await look('credits'); await escape();
    await press('#settings'); await wait(300); await look('key'); await escape();
    // A long history: many versions of this creature, kept the way the page keeps them.
    await page.evaluate(async () => { const s = CreatureForge.state, picture = () => CreatureForge.viewer.picture({ width: 96, height: 96 }); let e = { id: s.id, prompt: s.prompt, name: 'Many versions', genome: s.genome, decisions: s.decisions, phenotype: s.phenotype, landed: [], picture }; for (let i = 0; i < 16; i++) CreatureForge.library.record({ ...e, kind: i ? 'edit' : 'new', words: i ? `make the tail a little longer, time ${i}` : '' }); });
    if (phone) { await page.waitForSelector('#versions', { state: 'visible', timeout: 20000 }).catch(() => {}); await press('#versions'); } await page.waitForSelector('#timeline .tl-stop >> nth=15', { timeout: 20000 }).catch(() => failures.push(`${size} versions: fewer than sixteen versions shown`)); await wait(1000); await look('versions');
    // Every version can be reached: the wheel goes to the first and back to the last.
    const inSight = i => page.evaluate(i => { const l = document.querySelector('.tl-list'), s = [...l.querySelectorAll('.tl-stop')].at(i).getBoundingClientRect(), b = l.getBoundingClientRect(); return s.left >= b.left - 2 && s.right <= b.right + 2; }, i);
    await page.locator('.tl-list').hover();
    for (const [way, at, which] of [[-1, 0, 'first'], [1, -1, 'last']]) { for (let i = 0; i < 12; i++) await page.mouse.wheel(0, way * 600); await wait(500); if (!await inSight(at)) failures.push(`${size} versions: the ${which} one cannot be reached`); }
    // Back, by the phone's gesture (the history) and by Escape, closes what is on top and only that.
    const open = s => page.evaluate(s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, s);
    await press('#menu-button'); await wait(250); await page.goBack(); await wait(400); if (await open('#menu')) failures.push(`${size} back did not close the settings`);
    await press('#menu-button'); await wait(250); await escape(); if (await open('#menu')) failures.push(`${size} Escape did not close the settings`);
    await press('#card'); await page.waitForSelector('#card-dialog[open]'); await page.goBack(); await wait(400); if (await open('#card-dialog')) failures.push(`${size} back did not close the card`);
    if (await page.locator('#more').isVisible()) { await press('#why'); await wait(600); await page.goBack(); await wait(500); if (await open('#tree-bar')) failures.push(`${size} back did not close How Jev made it`); }
    for (const e of errors) failures.push(`${size} page error: ${e}`); await context.close();
  }
} finally {
  await browser?.close(); if (server) { server.kill(); await stopped; }
}
if (failures.length) { console.log(failures.join('\n')); console.log(`${failures.length} things are cut off or overlap.`); process.exit(1); }
console.log(`Nothing is cut off or overlaps at ${SIZES.join(', ')}.`);
