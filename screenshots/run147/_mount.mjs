// node screenshots/run147/_mount.mjs TAG — Run 147z: mount + dismount: hero's lowest sole vs ground, lift, shots.
import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "m";
const { browser, page, errors, L } = await boot("low", { width: 640, height: 480 }, false);
const X = -140, Z = 50;
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: -140, z: 50 }; });
await page.waitForTimeout(12000);
await L(() => { const g = window.__gameTest; const st = g.store?.getState?.() ?? null; if (st?.setHasHorse) st.setHasHorse(true); });
await L(({ X, Z }) => { const l = window.__gameTest.live(); l.horseX = X; l.horseZ = Z; l.horseYaw = 0; l.x = X + 1.6; l.z = Z + 0.4; l.yaw = 0; l.mounted = false; }, { X, Z });
await page.waitForTimeout(1500);
const probe = (label) => L(async (label) => {
  const F = await import("/src/game/world3d/field.ts"); const s = window.__scene, l = window.__gameTest.live(); const v = s.position.clone();
  let m = Infinity; const legs = ["heroLegL", "heroLegR"].map((n) => s.getObjectByName(n));
  for (const g of legs) { g.updateWorldMatrix(true, true); g.traverseVisible((o) => { if (!o.isMesh) return; const pa = o.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); m = Math.min(m, v.y); } }); }
  let sl = legs[0]; for (let i = 0; i < 3; i++) sl = sl.parent;
  return { label, mountT: +(l.mountT ?? 0).toFixed(2), pose: +(l.mountPose ?? 0).toFixed(2), dis: +(l.dismountT ?? 0).toFixed(2), mounted: l.mounted, lift: +sl.position.y.toFixed(3), sole: +(m - F.heightAt(l.x, l.z)).toFixed(3) };
}, label);
const rows = [];
await L(() => { const l = window.__gameTest.live(); l.mountT = 0.01; l.speed = 0; });
for (let i = 0; i < 10; i++) { rows.push(await probe("mount" + i)); if (i % 3 === 0) await page.screenshot({ path: `screenshots/run147/mount-${tag}-m${i}.jpg`, quality: 80 }); await page.waitForTimeout(160); }
await page.waitForTimeout(800); rows.push(await probe("seated"));
await L(() => { const l = window.__gameTest.live(); l.mounted = false; l.mountT = 0; });
for (let i = 0; i < 10; i++) { rows.push(await probe("dis" + i)); if (i % 3 === 0) await page.screenshot({ path: `screenshots/run147/mount-${tag}-d${i}.jpg`, quality: 80 }); await page.waitForTimeout(140); }
await page.waitForTimeout(800); rows.push(await probe("after"));
rows.forEach((r) => console.log(JSON.stringify(r)));
await browser.close();
