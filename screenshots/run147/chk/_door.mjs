import { boot } from "../../run55/_lib.mjs";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 700 });
const door = await L(async () => { const m = await import("/src/game/world3d/house.tsx"); const h = m.HOUSES.find((h) => h.id === "home"); return { x: h.x, z: h.z + m.houseSize(h).d * 0.5 + 1.0 }; });
await L((d) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = d; }, door);
await page.waitForTimeout(3500);
const out = { door };
for (let k = 0; k < 4; k++) {
  await L((d) => { const l = window.__gameTest.live(); l.x = d.x; l.z = d.z; l.yaw = 0; l.speed = 0; }, door);
  await page.waitForTimeout(900);
  out.near = await L(() => window.__gameTest.live().nearHouse);
  await page.keyboard.press("KeyF");
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(700); if (await L(() => window.__gameTest.get().quiz || window.__gameTest.live().doorUse)) break; }
  if (await L(() => window.__gameTest.get().quiz)) {
    // Pass the door's math, then hold the real door entry's clock (probe-only) so the 0.25 s reach can be seen headless.
    await L(() => {
      window.__gameTest.quiz(true);
      const l = window.__gameTest.live(); const du = l.doorUse;
      if (du) { const real = { ...du }; let t = 0.06; Object.defineProperty(du, "t", { get: () => t, set: () => {}, configurable: true }); window.__doorHold = (v) => { t = v; }; window.__doorReal = real; }
    });
  }
  out.doorUse = await L(() => { const d = window.__gameTest.live().doorUse; return d ? { id: d.id, dir: d.dir, t: d.t } : null; });
  if (out.doorUse) break;
}
for (const t of [0.15, 0.3]) {
  await L((t) => { window.__doorHold?.(t); const l = window.__gameTest.live(); const sx = Math.cos(l.yaw), sz = -Math.sin(l.yaw); l.shotCam = { x: l.x + sx * 2.4, y: l.y + 1.1, z: l.z + sz * 2.4 + 0.6, lx: l.x, ly: l.y + 0.8, lz: l.z - 0.3 }; }, t);
  await page.waitForTimeout(2600);
  out["arm" + t] = await L(() => { const o = window.__scene.getObjectByName("heroHandL"); const V = window.__scene.position.constructor; const v = new V(); o?.getWorldPosition(v); const l = window.__gameTest.live(); return { handY: +(v.y - l.y).toFixed(2), handFwd: +(-(v.z - l.z)).toFixed(2), du: Boolean(l.doorUse), house: l.house }; });
  await page.screenshot({ path: `screenshots/run147/chk/door-real-${t}.png` });
}
// Let the entry finish: give doorUse a normal t again.
await L(() => { const l = window.__gameTest.live(); const du = l.doorUse; if (du) Object.defineProperty(du, "t", { value: 0.3, writable: true, configurable: true }); l.shotCam = null; });
for (let i = 0; i < 10; i++) { await page.waitForTimeout(1000); if (await L(() => window.__gameTest.live().house)) break; }
out.after = await L(() => ({ house: window.__gameTest.live().house, doorUse: Boolean(window.__gameTest.live().doorUse) }));
await page.screenshot({ path: "screenshots/run147/chk/door-real-inside.png" });
console.log(JSON.stringify(out), errors.slice(0, 3));
await browser.close();
