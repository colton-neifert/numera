// Run 103: lowest leg point (cm vs standing sole) of the faint pose held at fixed progress f (wakeT pinned to
// f*0.55, joints left to settle), i.e. the dip each in-between pose has with no easing lag.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "static";
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(3000);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; });
await page.waitForTimeout(1500);
await L(() => {
  const s = window.__three.scene, l = window.__gameTest.live();
  window.__low = () => Math.min(...["heroLegL", "heroLegR"].map((nm) => { const o = s.getObjectByName(nm); o.updateWorldMatrix(true, true); let m = Infinity;
    o.traverse((q) => { if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, e = q.matrixWorld.elements;
      for (let i = 0; i < p.count; i++) { const wy = e[1] * p.getX(i) + e[5] * p.getY(i) + e[9] * p.getZ(i) + e[13]; if (wy < m) m = wy; } }); return m - l.y; }));
  window.__base = window.__low(); window.__W = 0;
  Object.defineProperty(l, "wakeT", { configurable: true, get: () => window.__W, set: () => {} });
  Object.defineProperty(l, "passedOut", { configurable: true, get: () => true, set: () => {} });
});
await L((t) => { globalThis.__fT = t; }, JSON.parse(process.env.FT || "{}"));
const out = [];
for (const f of (process.env.FS || "0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9,1").split(",").map(Number)) {
  await L((f) => { window.__W = f * 0.55; }, f);
  await L(async () => { for (let n = 0; n < 12; n++) await new Promise((r) => requestAnimationFrame(r)); });
  out.push([f, await L(() => +((window.__low() - window.__base) * 100).toFixed(1))]);
  console.log(f, out.at(-1)[1]);
}
fs.writeFileSync(`screenshots/run103/${TAG}-faintstatic.json`, JSON.stringify(out));
console.log(out.map(([f, c]) => `${f}:${c}`).join(" "));
await browser.close();
