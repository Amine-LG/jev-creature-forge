// Downloads both files in a real browser and rereads them. No server code, no model call.
//   node tests/export-browser.mjs [wolf,glass,...] [folder for the files]
// Then, to reopen them in Blender: blender -b -P scripts/check_export.py -- FILE REPORT.json
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import validator from 'gltf-validator';
import { footSlide, openGlb, playClip, readStl } from './export-tools.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)), names = (process.argv[2] || 'wolf,shark').split(','), folder = process.argv[3], TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
const server = createServer(async (q, r) => { const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); try { if (!/^\/(static|tests)\//.test(path)) throw 0; const data = await readFile(join(root, path)); r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' }).end(data); } catch { r.writeHead(404).end(); } });
await new Promise(ok => server.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${server.address().port}`; if (folder) await mkdir(folder, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  for (const name of names) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, acceptDownloads: true }), errors = []; page.setDefaultTimeout(400000); page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
    await page.goto(`${base}/tests/export-lab.html?tier=high&title=${name}&ph=/tests/fixtures/export/${name}.json`); await page.waitForFunction(() => window.ready || window.failed); assert.deepEqual(errors, []);
    const memory = () => page.evaluate(() => { still(); const m = studio.renderer.info.memory; return { ...m }; }), before = await memory(); await page.evaluate(() => { window.gap = 0; let last = performance.now(); const beat = () => { const t = performance.now(); gap = Math.max(gap, t - last); last = t; setTimeout(beat, 16); }; beat(); });
    const got = {}; for (const kind of ['glb', 'stl']) { const r = await page.evaluate(k => make(k), kind); got[kind] = { bytes: Buffer.from(r.data, 'base64'), stats: r.stats }; assert.ok(r.notes.length > 2, 'progress is reported'); if (folder) await writeFile(join(folder, `${name}.${kind}`), got[kind].bytes); }
    const after = await memory(); assert.deepEqual(after, before, 'graphics memory is given back');
    const glb = openGlb(got.glb.bytes), report = await validator.validateBytes(new Uint8Array(got.glb.bytes), { maxIssues: 20 }); assert.equal(report.issues.numErrors, 0, JSON.stringify(report.issues.messages)); assert.equal(glb.doc.skins.length, 1); assert.match(glb.doc.asset.copyright || 'none', /CC BY|none/);
    const J = glb.doc.skins[0].joints.length; for (const m of glb.doc.meshes) for (const q of m.primitives) { const j = glb.read(q.attributes.JOINTS_0), w = glb.read(q.attributes.WEIGHTS_0); for (let i = 0; i < w.length; i += 4) { const s = w[i] + w[i + 1] + w[i + 2] + w[i + 3]; if (Math.abs(s - 1) > .01 || Math.max(j[i], j[i + 1], j[i + 2], j[i + 3]) >= J) assert.fail(`${m.name}: vertex ${i / 4} is not bound`); } }
    const clips = {}; for (const { name: c } of glb.doc.animations) { const k = playClip(glb, c); for (const [j, v] of k.frames[0]) assert.ok(Math.hypot(...v.p.map((x, i) => x - k.frames.at(-1).get(j).p[i])) < 1e-4, `${c} closes at ${j}`); clips[c] = k; } assert.ok(clips.Idle && clips.Look); let slide = null; if (clips.Walk) { const feet = Object.values(footSlide(clips.Walk)); assert.ok(feet.length); slide = Math.max(...feet.map(f => f.slide)); assert.ok(slide < .004, `a foot slides ${slide} m`); }
    const solid = readStl(got.stl.bytes); for (const k of ['boundary', 'crowded', 'twisted', 'degenerate']) assert.equal(solid[k], 0, `${name}.stl: ${k}`); assert.ok(solid.volume > 0); assert.equal(solid.shells, 1, 'nothing prints loose');
    // The button itself, as a person uses it.
    await page.click('#download'); assert.equal(await page.locator('.download-menu button').count(), 2); if (folder) await page.screenshot({ path: join(folder, `${name}-menu.png`) }); const saved = page.waitForEvent('download'); await page.click('[data-download="stl"]'); const file = await saved; assert.equal(file.suggestedFilename(), `${name}-stl.zip`); const zip = (await readFile(await file.path())).toString('latin1'); assert.ok(zip.includes(`${name}.stl`) && zip.includes('CREDITS.txt')); await page.waitForFunction(() => /Saved/.test(document.querySelector('.download-menu p').textContent)); await page.keyboard.press('Escape'); assert.equal(await page.locator('.download-menu').count(), 0);
    assert.deepEqual(errors, []); const { triangles, joints, seconds, bytes } = got.glb.stats; console.log(name, JSON.stringify({ glb: { triangles, joints, MB: +(bytes / 1e6).toFixed(1), seconds: +seconds.toFixed(1), warnings: report.issues.numWarnings, slide_mm: slide === null ? null : +(slide * 1000).toFixed(2) }, stl: { triangles: solid.triangles, MB: +(got.stl.bytes.length / 1e6).toFixed(1), seconds: +got.stl.stats.seconds.toFixed(1), shells: solid.shells, cm3: +(solid.volume / 1000).toFixed(1) }, longest_pause_ms: Math.round(await page.evaluate(() => gap)), memory: after })); await page.close();
  }
} finally { await browser.close(); server.close(); }
