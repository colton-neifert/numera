import { boot } from "../run55/_lib.mjs";
import fs from "node:fs";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 }, true);
await L(async () => { const m = await import("/src/game/world3d/house.tsx"); window.__HOUSES = m.HOUSES.filter((h) => h.world === "meadow").map((h) => [h.id, h.x, h.z]); });
await L(() => { window.__gameTest.live().warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(12000);
const CAM = { x: 10, y: 10, z: -76, lx: -2, ly: 2.5, lz: -112 };
await L((c) => { window.__gameTest.live().shotCam = c; }, CAM);
await page.waitForTimeout(15000);
const one = () => page.evaluate(() => new Promise((res) => {
  const gl = window.__gl;
  requestAnimationFrame(() => { gl.info.autoReset = false; gl.info.reset(); requestAnimationFrame(() => { const r = { calls: gl.info.render.calls, tris: gl.info.render.triangles }; gl.info.autoReset = true; res(r); }); });
}));
const meas = async () => { const s = []; for (let i = 0; i < 5; i++) { s.push(await one()); await page.waitForTimeout(300); } const c = s.map((x) => x.calls).sort((a, b) => a - b); const t = s.map((x) => x.tris).sort((a, b) => a - b); return { calls: c[2], tris: t[2], samples: s.map((x) => x.calls) }; };
const out = {};
for (const on of [true, false, true]) {
  const n = await L((on) => window.__staticMerge(on), on);
  await page.waitForTimeout(800);
  out[on ? "merged" : "unmerged"] = await meas();
  console.log(on ? "merged" : "unmerged", "wrappers", n, JSON.stringify(out[on ? "merged" : "unmerged"]));
}
const shots = [["view", CAM]];
const hs = await L(() => window.__HOUSES);
const y0 = await L(() => window.__gameTest.live().y);
for (const id of ["inn", "oak4"]) { const h = hs.find((q) => q[0] === id); if (h) shots.push([`house-${id}`, { x: h[1] + 4, y: y0 + 3.2, z: h[2] + 11, lx: h[1], ly: y0 + 2, lz: h[2] }]); }
const npc = await L(() => { const V = window.__scene.position.constructor; const l = window.__gameTest.live(); let best = null, bd = 1e9; window.__scene.traverse((o) => { if (/^npc-/.test(o.name) && o.visible) { const p = o.getWorldPosition(new V()); const d = Math.hypot(p.x - (-2), p.z - (-108)); if (d < bd) { bd = d; best = o; } } }); if (!best) return null; const p = best.getWorldPosition(new V()); const dir = best.getWorldDirection(new V()); return { name: best.name, x: p.x + dir.x * 2.1, y: p.y + 1.25, z: p.z + dir.z * 2.1, lx: p.x, ly: p.y + 0.95, lz: p.z }; });
if (npc) shots.push([`npc-${npc.name}`, npc]);
for (const [n, cam] of shots) {
  await L((c) => { window.__gameTest.live().shotCam = c; }, cam);
  await page.waitForTimeout(4000);
  for (const on of [false, true]) {
    await L((on) => window.__staticMerge(on), on);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `screenshots/run69/${n}-${on ? "after" : "before"}.png` });
  }
}
fs.writeFileSync("screenshots/run69/ab.json", JSON.stringify(out, null, 1));
console.log("ERR", errors.slice(0, 3));
await browser.close();
