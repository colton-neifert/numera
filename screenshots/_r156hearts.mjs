// Run 156 HEART_HUNT: plain grass never drops hearts (only coins); the farm's dirt plot follows the ground.
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
await L(() => window.__gameTest.set({ hasSword: true, holding: "sword", hp: 12 }));
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 20, z: 40 }; }); await page.waitForTimeout(1800); }
let hearts = 0, coins = 0;
const seen = new Set();
for (let i = 0; i < 120; i++) {
  const r = await L((i) => { const l = window.__gameTest.live(); const x = 10 + (i % 12) * 2.2, z = 30 + Math.floor(i / 12) * 2.2; l.slash = { x, z, r: 1.2 }; return l.drops.map((d) => [d.id, d.kind]); }, i);
  await page.waitForTimeout(60);
  await L(() => { window.__gameTest.live().slash = null; });
  await page.waitForTimeout(40);
  for (const [id, k] of r) if (!seen.has(id)) { seen.add(id); if (k === "heart") hearts++; else coins++; }
  await L(() => { window.__gameTest.live().drops.length = 0; });
}
console.log("plain-grass slashes 120 -> heart drops", hearts, "coin drops", coins);
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 60, z: -104 }; }); await page.waitForTimeout(1800); }
await L(() => { const l = window.__gameTest.live(); l.x = 60; l.z = -105; l.shotCam = { x: 70, y: l.y + 5, z: -108, lx: 60, ly: l.y, lz: -97.5 }; });
await page.waitForTimeout(2500);
await page.screenshot({ path: "screenshots/run156/farm-plot.png" });
await browser.close();
