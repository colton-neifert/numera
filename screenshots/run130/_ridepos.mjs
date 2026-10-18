// Run 130: ridden stand: saddle world position vs the hero (live x/z) and the hero's head, to check the rider sits on the horse.
import { boot } from "../_r26lib.mjs";
const { browser, page, L } = await boot("high", { width: 420, height: 420 });
await L(() => { window.__gameTest.set({ hasHorse: true }); const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: -140, z: 50 }; });
await page.waitForTimeout(8000);
console.log(JSON.stringify(await L(async () => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live(); const raf = () => new Promise((r) => requestAnimationFrame(r));
  l.horseX = l.x; l.horseZ = l.z; l.yaw = 0; l.horseYaw = 0; l.mounted = true; l.mountT = 1; l.speed = 0;
  for (let i = 0; i < 8; i++) await raf(); s.updateMatrixWorld(true);
  const r3 = (v) => v.toArray().map((x) => +x.toFixed(2)); const out = { hero: [+l.x.toFixed(2), +l.y.toFixed(2), +l.z.toFixed(2)], horse: [l.horseX, l.horseZ], saddles: [], legs: [] };
  s.traverse((o) => { const p = o.geometry?.parameters; if (o.isMesh && o.geometry.type === "BoxGeometry" && p.width === 0.34 && p.height === 0.1 && p.depth === 0.42) out.saddles.push(r3(o.getWorldPosition(o.position.clone()))); });
  for (const n of ["heroLegL", "heroLegR"]) { const o = s.getObjectByName(n); if (o) out.legs.push(r3(o.getWorldPosition(o.position.clone()))); }
  return out;
})));
await browser.close();
