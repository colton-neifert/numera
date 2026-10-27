// Run 158: generic still (camera/look y are metres above the hero after the warp). node screenshots/_r158shot.mjs out.png warpX warpZ camX camY camZ lookX lookY lookZ [port] [wait]
import { chromium } from "playwright";
const a = process.argv.slice(2);
const [out, wx, wz, cx, cy, cz, lx, ly, lz] = [a[0], ...a.slice(1, 9).map(Number)];
const port = a[9] ?? "8080", wait = +(a[10] ?? 6000);
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
page.setDefaultTimeout(180000);
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(4000);
for (let k = 0; k < 6; k++) {
  await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [wx, wz]);
  await page.waitForTimeout(2500);
  const ok = await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); return Math.hypot(l.x - x, l.z - z) < 3; }, [wx, wz]);
  if (ok) break;
}
if (!isNaN(cx)) await page.evaluate(async (c) => { const l = window.__gameTest.live(); const g = l.y; c.y += g; c.ly += g; setInterval(() => { l.shotCam = c; }, 16); }, { x: cx, y: cy, z: cz, lx, ly, lz });
await page.waitForTimeout(wait);
await page.screenshot({ path: out });
await browser.close();
