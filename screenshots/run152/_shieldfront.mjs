import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L } = await boot("low", { width: 1024, height: 768 }, false);
const W = (ms) => page.waitForTimeout(ms);
await L(() => { window.__gameTest.set({ hasShield: true }); window.__gameTest.live().warpTo = { x: 60, z: 20 }; }); await W(4000);
for (const [name, ang] of [["front", 0], ["front-left 60", 60], ["side 90", 90], ["back", 180]]) {
  const r = await L((ang) => { const l = window.__gameTest.live(); window.__gameTest.set({ hp: 40 }); l.shieldUp = true; l.yaw = 0; l.heroFlash = 0; const a = (ang * Math.PI) / 180; const fx = -Math.sin(l.yaw + a), fz = -Math.cos(l.yaw + a); window.__gameTest.hurt(4, { x: l.x + fx * 2, z: l.z + fz * 2 }); return window.__gameTest.store().hp; }, ang);
  console.log(name, "hp 40 ->", r);
  await W(300);
}
await browser.close();
