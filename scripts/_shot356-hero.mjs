import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const out = "screenshots/run356";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/?quality=low", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(5000);
await page.evaluate(() => { const g = window.__gameTest; g.set?.({ hasSword: true, hasShield: true, quests: { ...(g.get().quests||{}), onyxFieldSwoop: 1 } }); const l = g.live(); l.day = 0.45; l.hasShield = true; l.holding = "sword"; l.noBlink = true; l.cine = null; });
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
await page.waitForTimeout(3000);
const shot = async (n) => { const cdp = await page.context().newCDPSession(page); const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true }); writeFileSync(`${out}/${n}.png`, Buffer.from(data, "base64")); await cdp.detach(); };
for (const [n, ht] of [["front",0],["q34",0]]) {
  await page.evaluate((ht) => { window.__ht = ht; window.__n = window.__n === undefined ? 0 : 1; const l = window.__gameTest.live();  l.shotCam = { x: l.x + (window.__n ? 0.9 : 0.05), y: l.y + 0.95, z: l.z + 1.2, lx: l.x, ly: l.y + 0.8, lz: l.z }; }, ht);
  await page.waitForTimeout(2500);
  await shot("crotch-"+n);
}

await page.waitForTimeout(1500);

await browser.close();
