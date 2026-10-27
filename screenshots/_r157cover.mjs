// Run 157: find tree/rock cover near the lookout and the sled gate (collision probe) for the Heartfruit.
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
for (const [cx, cz] of [[-70, 132], [140, 70]]) {
  await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [cx, cz]);
  await page.waitForTimeout(2500);
  const out = await page.evaluate(([cx, cz]) => {
    const res = {};
    for (let x = cx - 18; x <= cx + 18; x += 1) for (let z = cz - 18; z <= cz + 18; z += 1) {
      const r = window.__collide(x, z, x + 0.4, z);
      const moved = Math.hypot(r.x - (x + 0.4), r.z - z) > 0.05;
      if (moved) for (const t of r.tags) (res[t] ||= []).push([x, z]);
    }
    return res;
  }, [cx, cz]);
  for (const [t, a] of Object.entries(out)) console.log(cx, cz, t, a.length, JSON.stringify(a.slice(0, 40)));
}
await browser.close();
