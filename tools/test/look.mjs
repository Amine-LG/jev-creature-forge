// look.mjs PORT OUT [WIDTH HEIGHT] : opens a ready-made creature and takes pictures at rest, walking and dancing
import { chromium } from 'playwright';
const [,, port, out, w = 1366, h = 768, nth = 0] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width: +w, height: +h } }), errs = [];
p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
p.setDefaultTimeout(5000); const cards = p.locator('#shelf button, #library .lib-open'); console.log('ready-made', await cards.count()); await cards.nth(+nth).click(); await p.waitForTimeout(6500); await p.screenshot({ path: `${out}-rest.png` });
for (const [name, wait] of [['Walk', 2500], ['Dance', 5000]]) { const k = p.getByRole('button', { name, exact: true }); if (await k.count()) { await k.first().click(); await p.waitForTimeout(wait); await p.screenshot({ path: `${out}-${name.toLowerCase()}.png` }); } else console.log('no button', name); }
console.log('errors', errs.length, errs[0] || ''); await b.close();
