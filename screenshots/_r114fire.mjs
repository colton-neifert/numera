// Run 114: campfire crackle. Night, at the village fire pit: stand 2 m, 5 m, 12 m away, then 2 m by day.
// Logs window.__amb.fire (crackle bed target) and crackle one-shots (window.__ambShots) per stop. Then shoots the
// arena floor to judge its material by eye.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
const settle = async (s = 1.2) => { const p0 = await L(() => window.__gameTest.live().playT); for (let w = 0; w < 200; w++) { await page.waitForTimeout(500); if ((await L(() => window.__gameTest.live().playT)) - p0 > s) break; } };
const P = await L(async () => { const v = await import("/src/game/world3d/village.tsx"); return [v.FIRE_PIT.x, v.FIRE_PIT.z]; });
const out = [];
for (const [name, d, day] of [["night-2m", 2, 0.95], ["night-5m", 5, 0.95], ["night-12m", 12, 0.95], ["day-2m", 2, 0.4]]) {
  await L(([x, z, day]) => { const l = window.__gameTest.live(); l.god = true; l.day = day; l.x = x; l.z = z; l.speed = 0; window.__ambShots = []; }, [P[0] + d, P[1], day]);
  await settle();
  const r = await L(() => ({ night: window.__gameTest.live().night, fire: window.__amb?.fire, crackles: (window.__ambShots || []).filter((s) => s.startsWith("crackle")).length, bed: window.__amb?.bed, shots: (window.__ambShots || []).length }));
  out.push({ name, ...r }); console.log(name, JSON.stringify(r));
}
fs.writeFileSync(`screenshots/run114/fire-${process.env.TAG || "after"}.json`, JSON.stringify(out, null, 1));
if (process.env.ARENA) {
  await L(() => window.__gameTest.enter("arena"));
  await page.waitForFunction(() => window.__gameTest.get().world === "arena" && !window.__gameTest.live().roomWarp, null, { timeout: 90000 }).catch(() => {});
  await page.waitForTimeout(6000);
  await page.screenshot({ path: "screenshots/run114/arena-floor.jpg", quality: 70 });
}
await browser.close();
