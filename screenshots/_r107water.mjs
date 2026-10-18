// Run 107: does a land foe walk into water? Stand on the far bank of the water next to a foe's home, let it chase,
// sample every frame (in page) whether it stands in water. ENV TAG, ID (default meadow-e16 Gray Fang), GAME (game s).
import { boot } from "./_r26lib.mjs";
import { appModule, place, burst } from "./_r94lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "after";
const ID = process.env.ID || "meadow-e16";
const GAME = +(process.env.GAME || 5);
fs.mkdirSync("screenshots/run107", { recursive: true });
const { browser, page, L } = await boot("high", { width: 900, height: 560 });
const fu = await appModule(L, "/src/game/world3d/field.ts");
await L(async (u) => { window.__F = await import(u); }, fu);
await L(() => { window.__gameTest.live().god = true; });
const sp = await L((id) => window.__F.fieldActors("meadow").enemies.find((e) => e.id === id), ID);
// Nearest water to its home, then the far bank along the same line.
const plan = await L(([hx, hz]) => {
  const F = window.__F;
  const wet = (x, z) => !F.onStreamBridge(x, z) && ((F.moatRing(x, z) > 0.42) || F.standingInWater(x, z));
  let best = null;
  for (let a = 0; a < 64; a++) for (let r = 1; r < 18; r += 0.5) { const x = hx + Math.cos(a / 64 * Math.PI * 2) * r, z = hz + Math.sin(a / 64 * Math.PI * 2) * r; if (wet(x, z)) { if (!best || r < best.r) best = { a: a / 64 * Math.PI * 2, r }; break; } }
  if (!best) return null;
  const ux = Math.cos(best.a), uz = Math.sin(best.a);
  let r = best.r; while (r < 40 && wet(hx + ux * r, hz + uz * r)) r += 0.25;
  return { shore: [hx + ux * best.r, hz + uz * best.r], far: [hx + ux * (r + 1.2), hz + uz * (r + 1.2)], near: [hx + ux * (best.r - 2), hz + uz * (best.r - 2)], width: +(r - best.r).toFixed(2), ux, uz };
}, [sp.x, sp.z]);
console.log("home", sp.x, sp.z, "plan", JSON.stringify(plan));
await place(L, sp.x - plan.ux * 16, sp.z - plan.uz * 16, 0); await page.waitForTimeout(9000);
await L((id) => {
  const F = window.__F; const l = window.__gameTest.live();
  const wet = (x, z) => !F.onStreamBridge(x, z) && ((F.moatRing(x, z) > 0.42) || F.standingInWater(x, z));
  window.__wt = { n: 0, wet: 0, maxIn: 0, path: [] };
  const loop = () => { const t = l.foeTrack[id]; if (t) { const W = window.__wt; W.n++; if (wet(t.x, t.z)) W.wet++; if (W.n % 3 === 0) W.path.push([+l.playT.toFixed(2), +t.x.toFixed(2), +t.z.toFixed(2), wet(t.x, t.z) ? 1 : 0]); } requestAnimationFrame(loop); };
  loop();
}, ID);
// Wake it from the near bank first (it notices you), then step over to the far bank, facing it.
await place(L, plan.near[0], plan.near[1], 0);
{ const a = await L(() => window.__gameTest.live().playT); for (let w = 0; w < 120; w++) { await page.waitForTimeout(1000); if ((await L(() => window.__gameTest.live().playT)) - a > 0.6) break; } }
console.log("aggro", await L((id) => window.__gameTest.live().aggroIds.has(id), ID));
const far = plan.far;
const yaw = Math.atan2(-(sp.x - far[0]), -(sp.z - far[1]));
await place(L, far[0], far[1], yaw);
const t0 = await L(() => window.__gameTest.live().playT);
let shots = 0;
for (let w = 0; w < 400; w++) {
  await page.waitForTimeout(1500);
  await L(([x, z, y]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.yaw = y; }, [far[0], far[1], yaw]);
  const t = await L(() => window.__gameTest.live().playT);
  if (shots < 3 && t - t0 > (shots + 1) * GAME / 3) {
    const f = await L((id) => window.__gameTest.live().foeTrack[id], ID);
    const mx = (f.x + far[0]) / 2, mz = (f.z + far[1]) / 2;
    const gy = await L(([x, z]) => window.__F.heightAt(x, z), [mx, mz]);
    const [u] = await burst(L, [mx - plan.uz * 9, gy + 5, mz + plan.ux * 9], [mx, gy + 0.5, mz], 1, 10);
    fs.writeFileSync(`screenshots/run107/${TAG}-shore-${shots}.jpg`, Buffer.from(u.split(",")[1], "base64"));
    shots++;
  }
  if (t - t0 > GAME) break;
}
const W = await L(() => window.__wt);
const out = { tag: TAG, id: ID, home: [sp.x, sp.z], plan, frames: W.n, wetFrames: W.wet, wetShare: +(W.wet / Math.max(1, W.n)).toFixed(3), closestToHero: +Math.min(...W.path.map((p) => Math.hypot(p[1] - far[0], p[2] - far[1]))).toFixed(2), path: W.path };
console.log(JSON.stringify({ ...out, path: undefined }));
fs.writeFileSync(`screenshots/run107/${TAG}-water-${ID}.json`, JSON.stringify(out, null, 1));
await browser.close();
