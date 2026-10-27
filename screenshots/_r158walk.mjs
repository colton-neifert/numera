// Walk/run probe: hold W (and Shift) and log speed + height jumps.
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(3000);
await page.mouse.click(400, 380);
for (const run of [false, true]) {
  if (run) await page.keyboard.down("ShiftLeft");
  await page.keyboard.down("KeyW");
  let last = null, maxV = 0, maxJump = 0;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(150);
    const s = await page.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, y: l.y, t: performance.now() }; });
    if (last) { const v = Math.hypot(s.x - last.x, s.z - last.z) / ((s.t - last.t) / 1000); if (i > 8) maxV = Math.max(maxV, v); maxJump = Math.max(maxJump, s.y - last.y); }
    last = s;
  }
  await page.keyboard.up("KeyW"); if (run) await page.keyboard.up("ShiftLeft");
  console.log(run ? "run" : "walk", "peak m/s", maxV.toFixed(2), "max y step/150ms", maxJump.toFixed(2));
}
await browser.close();
