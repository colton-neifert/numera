// Run 116: water ambience by the stream, river and moat. Stops: east stream (in and 8 m off), river, moat bank,
// drawbridge, the pond (reference), open green, Oakstead square. Logs window.__amb.water (bed target).
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "after";
const { browser, page, L } = await boot("low", { width: 480, height: 360 });
const settle = async (s = 1.0) => { const p0 = await L(() => window.__gameTest.live().playT); for (let w = 0; w < 200; w++) { await page.waitForTimeout(400); if ((await L(() => window.__gameTest.live().playT)) - p0 > s) break; } };
const R = await L(async () => { const w = await import("/src/game/world3d/lush/waterRuns.ts"); const f = await import("/src/game/world3d/field.ts"); return { r: w.RIVER[4], pond: [f.POND.x, f.POND.z] }; });
const stops = [["stream", 84, 47], ["stream+8m", 96, 47], ["river", R.r[0], R.r[1]], ["moat-bank", 0, 96 - 37], ["drawbridge", 0, 96 - 26], ["pond", R.pond[0] + 6, R.pond[1]], ["green", 40, -20], ["oak-square", 2, -126]];
const out = [];
for (const [name, x, z] of stops) {
  await L(([x, z]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.x = x; l.z = z; l.speed = 0; }, [x, z]);
  await settle();
  const a = await L(() => ({ water: window.__amb?.water, bed: window.__amb?.bed, at: [window.__gameTest.live().x.toFixed(0), window.__gameTest.live().z.toFixed(0)] }));
  out.push({ name, ...a }); console.log(TAG, name.padEnd(11), JSON.stringify(a));
}
fs.writeFileSync(`screenshots/run116/water-${TAG}.json`, JSON.stringify(out, null, 1));
await browser.close();
