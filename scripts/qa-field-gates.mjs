// Run 154: Oakstead Field gate QA. Walks and rides (mounted) through every gate both ways and checks
// each crossing lands on the far side, still mounted when riding. Headless frames are slow: give each leg 16-18 s.
// Usage: node scripts/qa-field-gates.mjs   (dev server on 127.0.0.1:8080, or QA_URL)
import { chromium } from "playwright";
const URL = process.env.QA_URL || "http://127.0.0.1:8080/";
const R = 150;
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
await page.goto(URL, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
// Run 154 FIELD2: every gate of the bigger (elliptical) field, both ways; positions come from the game's own module.
const legs = await page.evaluate(async () => {
  const m = await import("/src/game/world3d/castleField.ts");
  const out = [];
  for (const g of m.FIELD_GATES) {
    const o = m.gatePoint(g, 10), n = m.gatePoint(g, -9);
    const nx = Math.cos(g.a), nz = Math.sin(g.a);
    out.push([g.id + " in", o, Math.atan2(nx, nz), true], [g.id + " out", n, Math.atan2(-nx, -nz), false]);
  }
  return out;
});
const fieldD = (x, z) => page.evaluate(async ([x, z]) => (await import("/src/game/world3d/field.ts")).castleFieldD(x, z), [x, z]);
let fails = 0;
for (const ride of [false, true]) for (const [name, at, yaw, wantIn] of legs) {
  await page.evaluate(async (s) => { const l = window.__gameTest.live(); const f = await import("/src/game/world3d/field.ts"); l.x = s.x; l.z = s.z; l.y = f.heightAt(s.x, s.z); l.speed = 0; l.realmWarp = null; }, at);
  await page.waitForTimeout(1200);
  const st0 = await page.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.z]; });
  if (Math.hypot(st0[0] - at.x, st0[1] - at.z) > 3) console.log("  (start moved to", st0.map((v) => v.toFixed(1)).join(","), ")");
  await page.evaluate(([y, ride]) => { const l = window.__gameTest.live(); l.yaw = y; if (ride) { window.__gameTest.set({ hasHorse: true }); l.horseX = l.x; l.horseZ = l.z; l.mounted = true; } else l.mounted = false; }, [yaw, ride]);
  await page.waitForTimeout(2500);
  await page.keyboard.down("w");
  const t0 = Date.now(); let ok = false, s;
  while (Date.now() - t0 < 18000) {
    await page.waitForTimeout(300);
    s = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, m: l.mounted, warp: !!l.realmWarp }; });
    const d = await fieldD(s.x, s.z);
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
