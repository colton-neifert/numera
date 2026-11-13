import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const ws = process.argv[3].split(",");
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
for (const w of ws) {
  await page.evaluate((w) => { window.__gameTest.boot(); }, w);
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__gameTest?.live?.() && document.querySelector("canvas"), null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.evaluate((w) => window.__gameTest.enter(w), w);
  await page.waitForTimeout(9000);
  await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
  const d = await page.evaluate(() => window.__shot());
  writeFileSync(`${out}/ent-${w}.jpg`, Buffer.from(d.split(",")[1], "base64"));
  console.log(w, JSON.stringify(await page.evaluate(() => window.__gameTest.get().world)));
}
await browser.close();
