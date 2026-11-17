import { chromium } from "playwright";
const out = process.argv[2];
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2000);
await page.evaluate((w) => window.__gameTest.enter(w), process.argv[3] || "grove");
await page.waitForTimeout(8000);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
const z0 = await page.evaluate(() => window.__gameTest.live().z);
console.log("z0", z0);
let i = 0;
for (const dz of [0, -192, -384]) {
  await page.evaluate((z) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: 0, z }; l.yaw = 0; }, z0 + dz);
  await page.waitForTimeout(3000);
  await page.evaluate(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x, y: l.y + 3.2, z: l.z + 7, lx: l.x, ly: l.y + 1.2, lz: l.z - 8 }; });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/green-forest-room-${++i}.jpg`, type: "jpeg", quality: 85 });
}
await browser.close();
