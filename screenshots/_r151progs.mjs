// Run 151: why so many shader programs? Teleport along ROUTE (settle WAIT ms each), log programs + visible lights per
// stop, then dump every program's cacheKey (screenshots/run151/progs_<TAG>.json) for offline grouping.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const ROUTE = JSON.parse(process.env.ROUTE || "[[14,-58],[0,-100],[0,-130],[30,-122],[60,-80],[80,-60],[100,-40],[60,0],[0,40],[0,56]]");
const TAG = process.env.TAG || "v", WAIT = +(process.env.WAIT || 6000);
const { browser, page, L } = await boot(process.env.GFX || "low", { width: 1024, height: 768 });
const stops = [];
for (const [x, z] of ROUTE) {
  await L(([x, z]) => { window.__hold = [x, z]; if (!window.__holdOn) { window.__holdOn = true; const f = () => { const l = window.__gameTest.live(); l.x = window.__hold[0]; l.z = window.__hold[1]; l.speed = 0; l.day = 0.42; requestAnimationFrame(f); }; f(); } }, [x, z]);
  await page.waitForTimeout(WAIT);
  const s = await L(() => { const { gl, scene } = window.__three; const lights = {}; scene.traverseVisible((o) => { if (o.isLight) lights[o.type] = (lights[o.type] || 0) + 1; });
    return { progs: gl.info.programs.length, lights, shadowCasters: (() => { let n = 0; scene.traverseVisible((o) => { if (o.isLight && o.castShadow) n++; }); return n; })() }; });
  stops.push({ at: [x, z], ...s }); console.log(x, z, JSON.stringify(s));
}
const keys = await L(() => window.__three.gl.info.programs.map((p) => ({ name: p.name, key: p.cacheKey, used: p.usedTimes })));
fs.writeFileSync(`screenshots/run151/progs_${TAG}.json`, JSON.stringify({ stops, keys }));
console.log("programs", keys.length);
await browser.close();
