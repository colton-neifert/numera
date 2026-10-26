// Run 154: Oakstead Field gate QA. Walks and rides (mounted) through the south and east gates both ways and checks
// each crossing lands on the far side, still mounted when riding. Headless frames are slow: give each leg 16-18 s.
// Usage: node scripts/qa-field-gates.mjs   (dev server on 127.0.0.1:8080, or QA_URL)
import { chromium } from "playwright";
const URL = process.env.QA_URL || "http://127.0.0.1:8080/";
const R = 62, C = { x: 0, z: 100 };
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
await page.goto(URL, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const legs = [
  ["south in", { x: 0, z: 10 }, Math.PI, true], ["south out", { x: 0, z: 60 }, 0, false],
  ["east in", { x: 95, z: 100 }, Math.PI / 2, true], ["east out", { x: 40, z: 100 }, -Math.PI / 2, false],
];
let fails = 0;
for (const ride of [false, true]) for (const [name, at, yaw, wantIn] of legs) {
  for (let k = 0; k < 2; k++) { await page.evaluate((s) => { window.__gameTest.live().warpTo = s; }, at); await page.waitForTimeout(1500); }
  await page.evaluate(([y, ride]) => { const l = window.__gameTest.live(); l.yaw = y; if (ride) { window.__gameTest.set({ hasHorse: true }); l.horseX = l.x; l.horseZ = l.z; l.mounted = true; } else l.mounted = false; }, [yaw, ride]);
  await page.waitForTimeout(2500);
  await page.keyboard.down("w");
  const t0 = Date.now(); let ok = false, s;
  while (Date.now() - t0 < 18000) {
    await page.waitForTimeout(300);
    s = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, m: l.mounted, warp: !!l.realmWarp }; });
    const d = Math.hypot(s.x - C.x, s.z - C.z);
    if (!s.warp && (wantIn ? d < R - 4 : d > R + 14)) { ok = true; break; }
  }
  await page.keyboard.up("w");
  if (ride && ok && !s.m) ok = false;
  if (!ok) fails++;
  console.log(`${ok ? "ok  " : "FAIL"} ${ride ? "ride" : "walk"} ${name} -> (${s.x.toFixed(1)}, ${s.z.toFixed(1)}) mounted=${s.m}`);
}
console.log(fails ? `RESULT ${fails} failed` : "RESULT ok");
await browser.close();
process.exit(fails ? 1 : 0);
