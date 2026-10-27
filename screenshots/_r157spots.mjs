// Run 157: look at probe clusters (x,z pairs on argv) from just behind, hero standing there.
import { chromium } from "playwright";
const pts = process.argv.slice(3).map((s) => s.split(",").map(Number));
const tag = process.argv[2];
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 560 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
let i = 0;
for (const [x, z] of pts) {
  for (let k = 0; k < 2; k++) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [x, z]); await page.waitForTimeout(1500); }
  await L(([x, z]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.shotCam = { x: x + 5, y: l.y + 5, z: z + 6, lx: x, ly: l.y + 0.8, lz: z }; }, [x, z]);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `screenshots/run157/village/${tag}-${i++}.png` });
}
await browser.close();
