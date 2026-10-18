// Run 104: pure knockback per sword hit (real V presses). An in-page sampler records the foe each frame; the slide is
// its displacement from the hit frame (foeHitT) to the end of the 0.42 s stun, when only the knockback moves it.
import { boot } from "./_r26lib.mjs";
import { press, place, faceYaw } from "./_r94lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "after";
const ID = process.env.ID || "meadow-e16";
const N = +(process.env.N || 5);
const { browser, page, L } = await boot("high", { width: 800, height: 500 });
await L(() => { const l = window.__gameTest.live(); l.god = true; });
await L((id) => {
  const l = window.__gameTest.live(); window.__kb = [];
  const loop = () => { const t = l.foeTrack[id]; if (t) window.__kb.push([l.playT, t.x, t.z, l.foeHitT[id] ?? -9]); if (window.__kb.length > 20000) window.__kb.splice(0, 10000); requestAnimationFrame(loop); };
  loop();
}, ID);
const home = { "meadow-e16": [78, 52], "meadow-e8": [-92, -130] }[ID];
await place(L, home[0], home[1] + 14, 0); await page.waitForTimeout(8000);
const res = [];
for (let k = 0; k < N; k++) {
  const s = await L((id) => window.__gameTest.live().foeTrack[id], ID);
  if (!s) break;
  await place(L, s.x, s.z + 1.25, faceYaw(s.x, s.z + 1.25, s.x, s.z));
  await press(page, "KeyV", 110);
  for (let w = 0; w < 120; w++) { await page.waitForTimeout(1000); const ok = await L((id) => { const l = window.__gameTest.live(); const h = l.foeHitT[id] ?? -9; return h > 0 && l.playT - h > 0.5; }, ID); if (ok && w > 1) break; }
  const r = await L(() => { const a = window.__kb; const ht = a.at(-1)[3]; const i0 = a.findIndex((e) => e[3] === ht); if (ht < 0 || i0 < 0) return null; const p0 = a[Math.max(0, i0 - 1)]; let end = null; for (const e of a.slice(i0)) { if (e[0] - ht <= 0.42) end = e; } return end ? { hitT: +ht.toFixed(2), slide: +Math.hypot(end[1] - p0[1], end[2] - p0[2]).toFixed(2), frames: a.slice(i0).filter((e) => e[0] - ht <= 0.42).length, path: a.slice(Math.max(0, i0 - 2)).filter((e) => e[0] - ht <= 0.45).map((e) => [+e[0].toFixed(2), +e[1].toFixed(1), +e[2].toFixed(1)]) } : null; });
  if (r && !res.some((q) => q.hitT === r.hitT)) res.push(r);
  console.log(k, JSON.stringify(r));
}
fs.writeFileSync(`screenshots/run104/${TAG}-kb-${ID}.json`, JSON.stringify(res, null, 1));
await browser.close();
