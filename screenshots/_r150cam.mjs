// Run 150: follow-camera geometry probe. SPOTS=[[x,z],...]; for each spot and 4 facings, hold the hero there and print
// camera horizontal distance, height over the hero and pitch (deg, + = looking down), plus ground heights near by.
import { boot } from "./_r26lib.mjs";
const S = JSON.parse(process.env.SPOTS);
const { browser, page, L } = await boot(process.env.GFX || "high", { width: 1024, height: 700 });
for (const [x, z] of S) for (const yaw of [0, 1.57, 3.14, 4.71]) {
  await L(([x, z, yaw]) => { window.__hold = [x, z, yaw];
    if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.day = 0.42; l.speed = 0; requestAnimationFrame(f); }; f(); } }, [x, z, yaw]);
  await page.waitForTimeout(+(process.env.WAIT || 7000));
  const r = await L(async () => { const f = await import("/src/game/world3d/field.ts"); const l = window.__gameTest.live(); const c = window.__three.camera.position;
    const d = Math.hypot(c.x - l.x, c.z - l.z), h = c.y - l.y; const g = f.heightAt(l.x, l.z);
    return { hy: +(l.y - g).toFixed(2), d: +d.toFixed(2), h: +h.toFixed(2), pitch: +(Math.atan2(h - 1.32, d) * 57.3).toFixed(0), gCam: +(f.heightAt(c.x, c.z) - l.y).toFixed(2) }; });
  console.log(x, z, "yaw", yaw, JSON.stringify(r));
}
await browser.close();
