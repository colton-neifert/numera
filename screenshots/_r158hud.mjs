// Run 158: HUD still in the normal game camera. node screenshots/_r158hud.mjs out.png [port] [pad]
import { chromium } from "playwright";
const [out, port = "8080", pad] = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const ctx = await browser.newContext(pad ? { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: false, userAgent: "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" } : { viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
page.setDefaultTimeout(180000);
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(4000);
await page.evaluate(() => window.__gameTest.set({ bombs: 8, arrows: 14 }));
for (let k = 0; k < 6; k++) {
  await page.evaluate(() => { window.__gameTest.live().warpTo = { x: 6, z: 44 }; });
  await page.waitForTimeout(2000);
  if (await page.evaluate(() => { const l = window.__gameTest.live(); return Math.hypot(l.x - 6, l.z - 44) < 3; })) break;
}
await page.evaluate(() => { window.__gameTest.live().yaw = Math.PI * 0.9; });
await page.waitForTimeout(7000);
await page.screenshot({ path: out });
await browser.close();
