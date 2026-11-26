import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const out = "screenshots/run316";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/?quality=high", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(5000);
await page.evaluate(() => { const g = window.__gameTest; g.set?.({ hasSword: true, hasShield: true }); const l = g.live(); l.day = 0.45; l.hasShield = true; l.holding = "sword"; l.noBlink = true; });
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
await page.waitForTimeout(3000);
const shot = async (n) => { const cdp = await page.context().newCDPSession(page); const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true }); writeFileSync(`${out}/${n}.png`, Buffer.from(data, "base64")); await cdp.detach(); };
const cams = { front: [0, 1.5, 2.6], back: [0, 1.5, -2.6], left: [-2.4, 1.4, 0.3], right: [2.4, 1.4, 0.3] };
for (const [n, [dx, dy, dz]] of Object.entries(cams)) {
  await page.evaluate(([dx, dy, dz]) => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + dx, y: l.y + dy, z: l.z + dz, lx: l.x, ly: l.y + 0.9, lz: l.z }; }, [dx, dy, dz]);
  await page.waitForTimeout(1500);
  await shot(n);
}
await page.evaluate(() => { const l = window.__gameTest.live(); l.shieldUp = true; l.shotCam = { x: l.x - 2.2, y: l.y + 1.3, z: l.z + 1.6, lx: l.x, ly: l.y + 0.9, lz: l.z }; });
await page.waitForTimeout(1500);
await shot("guard");
await browser.close();
