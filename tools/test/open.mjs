import { chromium } from 'playwright';
const [,, port, out, w = 1366, h = 768] = process.argv, b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width: +w, height: +h } }), errs = [];
p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(1500); await p.screenshot({ path: out }); console.log('errors', errs.length, errs[0] || ''); await b.close();
