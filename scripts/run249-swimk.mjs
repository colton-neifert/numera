import { chromium } from "playwright";
const ks = JSON.parse(process.argv[2] || "[0.12,-0.6,-1.0]");
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 900, height: 560 } });
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(3000);
await page.evaluate(() => { const g = window.__gameTest; g.set({ quests: { ...g.get().quests, flippers: 1 }, hasSword: true, hasShield: true }); const l = g.live(); l.god = true; l.warpTo = { x: -99.4, z: -172.6 }; l.yaw = Math.PI * 0.75; });
await page.waitForTimeout(12000);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
for (const k of ks) {
  await page.evaluate((k) => { globalThis.__swimK = k; }, k);
  await page.waitForTimeout(4000);
  const y = await page.evaluate(() => { const l = window.__gameTest.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); l.shotCam = { x: l.x + fz * 3.2, y: 4.48 + 0.35, z: l.z - fx * 3.2, lx: l.x, ly: 4.6, lz: l.z }; return l.y; });
  await page.waitForTimeout(1800);
  console.log(k, y);
  await page.screenshot({ path: `screenshots/run249/probe/swimk-${k}.jpg`, type: "jpeg", quality: 75 });
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
}
await browser.close();
