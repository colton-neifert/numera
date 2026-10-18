// Run 114: per-region light and fog. Day, three spots: Oakstead square, the hush wood, the castle approach
// (looking at the keep). TAG=before|after; also logs fog colour/near/far and the region weights.
import { boot } from "./_r26lib.mjs";
const TAG = process.env.TAG || "after";
const { browser, page, L } = await boot(process.env.GFX || "high", { width: 640, height: 480 });
const spots = [["village", 6, -96, 0], ["forest", -206, -242, Math.PI], ["castle", 4, 48, Math.PI]];
for (const [name, x, z, yaw] of spots.filter((s) => !process.env.ONLY || s[0] === process.env.ONLY)) {
  // Hold the spot every frame (the hush wood bowl pushes a teleported hero back out to its mouth).
  await L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; window.__hold = [x, z, yaw];
    if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; if (h) { const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.speed = 0; } requestAnimationFrame(f); }; f(); } }, [x, z, yaw]);
  await page.waitForTimeout(9000);
  const info = await L(async ([x, z]) => { const f = window.__scene.fog; let w = null; try { w = (await import("/src/game/world3d/regionGrade.ts")).regionAt(x, z); } catch {} const l = window.__gameTest.live(); return { at: [l.x.toFixed(0), l.z.toFixed(0), l.house || "", l.dungeon || ""], fog: "#" + f.color.getHexString(), near: Math.round(f.near), far: Math.round(f.far), w }; }, [x, z]);
  console.log(TAG, name, JSON.stringify(info));
  await page.screenshot({ path: `screenshots/run114/grade-${name}-${TAG}.jpg`, quality: 72 });
}
await browser.close();
