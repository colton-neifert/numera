// Run 177 v2 rebuilds: in-game close-up of one compendium foe (calm, hero far away) -> <out>.png
// node screenshots/_r177v2shot.mjs <sp> <out.png> [dist] [up] [h] [side]
import { boot } from "./_r23lib.mjs";
const [sp, OUT, dist = "3.2", up = "0.4", h = "1.0", side = "0.8"] = process.argv.slice(2);
const { browser, page, errors, L } = await boot("high", { width: 640, height: 640 });
await L(() => { const g = window.__gameTest; const l = g.live(); l.day = 0.45; l.god = true; });
await page.waitForFunction(() => Boolean(window.__compendium), null, { timeout: 120000 });
const f0 = await L((sp) => { const L = window.__compendium.list.find((L) => L.foe.sp === sp && L.foe.st !== "gone"); return L ? { id: L.foe.id, x: L.foe.homeX, z: L.foe.homeZ } : null; }, sp);
if (!f0) { console.log("NO FOE", sp); process.exit(1); }
await L((f) => { const l = window.__gameTest.live(); l.warpTo = { x: f.x + 30, z: f.z }; l.shotCam = null; }, f0);
await page.waitForTimeout(3000);
const cam = () => L(([id, dist, up, h, side]) => {
  const f = window.__compendium.list.find((L) => L.foe.id === id).foe; const l = window.__gameTest.live();
  const g = window.__three.scene.getObjectByName(`foe-${id}`); const gy = g ? g.position.y : 0;
  const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
  l.shotCam = { x: f.x + fx * dist + fz * side, y: gy + h + up, z: f.z + fz * dist - fx * side, lx: f.x, ly: gy + h, lz: f.z };
  return { st: f.st, gy };
}, [f0.id, +dist, +up, +h, +side]);
for (let i = 0; i < 6; i++) { await cam(); await page.waitForTimeout(250); }
const r = await cam();
await page.waitForTimeout(300);
await page.screenshot({ path: OUT });
console.log("ok", sp, OUT, JSON.stringify(r), errors.slice(0, 3).join(" | "));
await browser.close();
