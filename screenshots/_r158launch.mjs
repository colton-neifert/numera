// Launch test: run into rocks and logs from 4 m out and record how high above the terrain the hero gets.
import { chromium } from "playwright";
const N = +(process.argv[2] ?? 14);
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.mouse.click(320, 200).catch(() => {});
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const T = await page.evaluate(async (N) => {
  const f = await import("/src/game/world3d/field.ts");
  const rocks = f.ROCKS.filter((r) => r.s >= 1.1 && !f.rockGone?.(r.x, r.z) && Math.abs(r.x) < 200 && Math.abs(r.z) < 260).map((r) => ({ k: "rock", x: r.x, z: r.z, r: f.rockRadius(r.s) }));
  const logs = f.LOGS.map((l) => ({ k: "log", x: l.x, z: l.z, r: 1.5 }));
  const pick = (a, n) => a.filter((_, i) => i % Math.max(1, Math.floor(a.length / n)) === 0).slice(0, n);
  return [...pick(rocks, Math.ceil(N / 2)), ...pick(logs, Math.floor(N / 2))];
}, N);
console.log("targets", T.length);
let bad = 0;
for (const t of T) {
  const yaw0 = 0.7;
  const sx = t.x + Math.sin(yaw0) * (t.r + 4), sz = t.z + Math.cos(yaw0) * (t.r + 4);
  await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.speed = 0; }, [sx, sz]);
  await page.waitForTimeout(1800);
  await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(l.x - x, l.z - z); }, [t.x, t.z]);
  await page.keyboard.down("w");
  let maxAbove = 0, maxRise = 0, prev = null, at = null;
  const t0 = Date.now();
  while (Date.now() - t0 < 3500) {
    const s = await page.evaluate(async () => { const f = await import("/src/game/world3d/field.ts"); const l = window.__gameTest.live(); return { x: l.x, z: l.z, y: l.y, h: f.heightAt(l.x, l.z) + f.climbOnRocks(l.x, l.z), g: l.grounded }; });
    const above = s.y - s.h; if (above > maxAbove) { maxAbove = above; at = s; }
    if (prev) maxRise = Math.max(maxRise, s.y - prev.y);
    prev = s;
  }
  await page.keyboard.up("w");
  const flag = maxAbove > 2.2 || maxRise > 1.2;
  if (flag) { bad++; await page.screenshot({ path: `/tmp/launch-${t.k}-${t.x.toFixed(0)}_${t.z.toFixed(0)}.png` }); }
  console.log(flag ? "LAUNCH?" : "ok     ", t.k, t.x.toFixed(1), t.z.toFixed(1), "maxAboveTerrain", maxAbove.toFixed(2), "maxRise", maxRise.toFixed(2), at ? `at ${at.x.toFixed(1)},${at.z.toFixed(1)}` : "");
}
console.log("flagged", bad, "/", T.length);
await browser.close();
