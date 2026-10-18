// Run 111: geometry-count leak. Walk the same five meadow spots three laps (warpTo, 5 s each) and log
// renderer.info.memory.geometries/textures per stop. A leak climbs every lap; a cache stops after lap 1.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "before";
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
await L(() => { const l = window.__gameTest.live(); l.god = true; });
const spots = process.env.SPOTS ? JSON.parse(process.env.SPOTS) : [[2, -126], [2, 30], [70, -44], [140, -34], [-60, -20]];
const log = [];
for (let lap = 0; lap < (+process.env.LAPS || 3); lap++) for (const [x, z] of spots) {
  await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [x, z]);
  await page.waitForTimeout(5000);
  const m = await L(() => { const i = window.__three.gl.info; return { g: i.memory.geometries, t: i.memory.textures, p: i.programs?.length ?? 0 }; });
  if (process.env.SHOT) { const u = await L(() => { const st = window.__three; st.gl.render(st.scene, st.camera); return st.gl.domElement.toDataURL("image/jpeg", 0.85); }); fs.writeFileSync(`screenshots/run111/${TAG}-lap${lap}-${x}_${z}.jpg`, Buffer.from(u.split(",")[1], "base64")); }
  log.push({ lap, x, z, ...m }); console.log(lap, x, z, JSON.stringify(m));
}
fs.writeFileSync(`screenshots/run111/geo-${TAG}.json`, JSON.stringify(log, null, 1));
await browser.close();
