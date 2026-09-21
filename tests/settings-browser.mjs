// Own an isolated server: never change credentials in a user's running studio.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, mkdir } from "node:fs/promises";
import { createServer } from "node:net";
import { chromium } from "playwright";

const probe = createServer();
probe.listen(0, "127.0.0.1");
await once(probe, "listening");
const port = probe.address().port;
await new Promise(resolve => probe.close(resolve));
await mkdir("artifacts", { recursive: true });
const data = await mkdtemp("artifacts/settings-test-");
const python = process.env.FORGE_PYTHON || (process.platform === "win32" ? ".venv/Scripts/python.exe" : ".venv/bin/python");
const server = spawn(python, ["-m", "uvicorn", "backend.app:app", "--host", "127.0.0.1", "--port", String(port)], {
  env: { ...process.env, TYPESAFE_API_KEY: "", FORGE_DATA_DIR: data }, stdio: "ignore",
});
const stopped = once(server, "exit");
const base = `http://127.0.0.1:${port}`;
let browser;
try {
  for (let attempt = 0; ; attempt++) {
    if (server.exitCode !== null || attempt > 80) throw new Error("Isolated backend did not start");
    if (await fetch(`${base}/api/info`).then(r => r.ok).catch(() => false)) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  // Never let a test trigger a real provider call, even after storing a dummy key.
  await page.route("**/api/generate", route => route.fulfill({
    contentType: "application/x-ndjson",
    body: JSON.stringify({ type: "error", code: "authentication", message: "TypeSafe rejected the API key. Open API settings to replace it." }) + "\n",
  }));
  await page.route("**/api/mutate", route => route.abort());
  await page.goto(base);
  const dialog = page.locator("#settings-dialog");
  const input = page.locator("#api-key");
  const open = async () => { await page.locator("#open-settings").click(); await page.waitForFunction(() => document.querySelector("#settings-dialog").open); };
  assert.equal(await input.isVisible(), false);
  assert.equal(await page.locator("#quick-api-key").count(), 0);
  await open();
  await page.locator("#save-api-key").click();
  assert.match(await page.locator("#settings-feedback").textContent(), /Paste/);
  await page.route("**/api/settings/api-key", route => route.fulfill({ status: 404, json: { detail: "Not Found" } }));
  await input.fill("offline-dummy");
  await page.locator("#save-api-key").click();
  await page.waitForFunction(() => document.querySelector("#settings-feedback").textContent.includes("restarting"));
  assert.equal(await dialog.isVisible(), true);
  assert.equal(await input.inputValue(), "");
  await page.unroute("**/api/settings/api-key");
  await input.fill(' "offline-session-key" ');
  await page.locator("#save-api-key").click();
  await page.waitForFunction(() => !document.querySelector("#settings-dialog").open);
  assert.equal(await input.inputValue(), "");
  await page.reload();
  assert.equal(await input.isVisible(), false);
  await open();
  await page.waitForFunction(() => document.querySelector("#key-status").textContent.includes("saved"));
  assert.equal(await input.inputValue(), "");
  assert.equal(await input.getAttribute("type"), "password");
  assert.equal(await page.evaluate(() => localStorage.length + sessionStorage.length), 0);
  await page.screenshot({ path: `${data}/desktop.png` });
  await input.fill("unsaved-key");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector("#api-key").value === "");
  await page.locator("#prompt").fill("a wolf");
  await page.locator("#generate").click();
  await page.waitForFunction(() => document.querySelector("#settings-dialog").open && document.querySelector("#settings-feedback").textContent.includes("rejected"));
  assert.equal(await input.isEnabled(), true);
  await page.setViewportSize({ width: 320, height: 640 });
  const box = await dialog.boundingBox();
  assert(box.x >= 0 && box.x + box.width <= 320 && box.height <= 640);
  assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth), "no horizontal overflow");
  await page.screenshot({ path: `${data}/mobile.png` });
  await page.locator("#clear-api-key").click();
  await page.waitForFunction(() => document.querySelector("#key-status").textContent.includes("No API"));
  assert.equal((await fetch(`${base}/api/info`).then(r => r.json())).key_source, "none");
  assert.deepEqual(errors, []);
  console.log(`Popup/save/reload/forget/auth failure/mobile checks passed; zero Jev calls. Evidence: ${data}`);
} finally {
  if (browser) await browser.close();
  server.kill();
  await stopped;
}
