// Run 112: oversized splash ring. Fire the jump-landing + running-step ripples with the old and new sizes at a
// stream wade spot and shoot each at its widest readable moment.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
const spot = await L(async () => { const f = await import("/src/game/world3d/field.ts"); const l = window.__gameTest.live(); l.god = true;
  for (let r = 0; r < 14; r += 0.5) for (let a = 0; a < 6.28; a += 0.3) { const x = 79 + Math.cos(a) * r, z = 47 + Math.sin(a) * r;
    if (f.standingInWater(x, z)) { l.x = x; l.z = z; l.yaw = 0; return [x.toFixed(1), z.toFixed(1)]; } } return null; });
console.log("wade spot", spot);
await page.waitForTimeout(5000);
const sets = { old: [[1.6 + 0.8, 1.1, 0.6], [2.6 + 1.2, 1.9, 0.38], [0.8, 0.8, 0.5], [1.2 + 1, 1.8, 0.28]],
  new: [[1.0 + 0.4, 1.1, 0.6], [1.5 + 0.6, 1.6, 0.38], [0.8, 0.8, 0.5], [0.8 + 0.5, 1.5, 0.28]] };
for (const [tag, rs] of Object.entries(sets)) {
  const inWater = await L(async (rs) => { const m = await import("/src/game/world3d/waterFx.tsx"); const f = await import("/src/game/world3d/field.ts");
    const l = window.__gameTest.live(); const W = l.y; rs.forEach(([r, life, a], i) => m.ripple(l.x, W + 0.01 + i * 0.001, l.z, r, life, a));
    return f.standingInWater(l.x, l.z); }, rs);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `screenshots/run112/ring-${tag}.jpg`, quality: 70 });
  console.log(tag, "inWater", inWater, "max radius", Math.max(...rs.map((r) => r[0])).toFixed(1));
  await page.waitForTimeout(4000);
}
await browser.close();
