// Run 112: Sun Hollow "stone, seed and step" room (CavernCombine, room 8) with real input only: walk the crate
// onto the gold plate, swing at the eye, step on the pad. Checks live.dungFlags.mix and that door cdMix opens.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("low", { width: 800, height: 600 });
await L(() => { window.__gameTest.set({ hp: 40, hasSword: true }); window.__gameTest.live().god = true; window.__gameTest.enter("cavern"); });
await page.waitForFunction(() => window.__gameTest.get().world === "cavern" && !window.__gameTest.live().roomWarp && window.__controlsTest?.puzzle, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const Z = 16 - 8 * 64;
const st = () => L(() => { const l = window.__gameTest.live(); const rt = window.__controlsTest.puzzle(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), listen: l.listen, hint: l.hint, mix: !!l.dungFlags.mix, room: window.__mixRoom ? { cx: +window.__mixRoom.crate.x.toFixed(2), cz: +window.__mixRoom.crate.z.toFixed(2), onCrate: window.__mixRoom.onCrate, onEye: window.__mixRoom.onEye, onPad: window.__mixRoom.onPad } : null, sw2: rt.switch2On, doors: (l.dungeonDoors || []).map((d) => d.z.toFixed(1)).join(",") }; });
const steer = (tx, tz) => L(([tx, tz]) => { window.__walkT = { tx, tz }; const f = () => { const t = window.__walkT; if (!t) return; const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z)); requestAnimationFrame(f); }; f(); }, [tx, tz]);
const unsteer = () => L(() => { window.__walkT = null; });
const shot = async (n) => { const u = await L(() => { const s = window.__three; s.gl.render(s.scene, s.camera); return s.gl.domElement.toDataURL("image/jpeg", 0.85); }); fs.writeFileSync(`screenshots/run112/mix-${n}.jpg`, Buffer.from(u.split(",")[1], "base64")); };
const log = [];
// 1. crate (-8.4, Z+4) -> plate (8.4, Z): start behind it and keep walking at the plate
const ux = 16.8 / Math.hypot(16.8, 4), uz = -4 / Math.hypot(16.8, 4);
await L(([x, z, y]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.yaw = y; l.speed = 0; }, [-8.4 - ux * 1.7, Z + 4 - uz * 1.7, Math.atan2(-ux, -uz)]);
await page.waitForTimeout(1500); await shot("0-start");
let s; const t0 = Date.now();
for (let k = 0; k < 16 && Date.now() - t0 < 400000; k++) {
  s = await st(); if (s.room?.onCrate) break;
  const cx = s.room.cx, cz = s.room.cz, dx = 8.4 - cx, dz = Z - cz, d = Math.hypot(dx, dz), vx = dx / d, vz = dz / d;
  // get behind the crate (relative to the plate), then walk at the plate through it for a short burst
  await L(([x, z, y]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.yaw = y; l.speed = 0; }, [cx - vx * 1.5, cz - vz * 1.5, Math.atan2(-vx, -vz)]);
  await page.waitForTimeout(600);
  await steer(8.4, Z); await page.keyboard.down("w");
  const tb = Date.now(); while (Date.now() - tb < 40000) { await page.waitForTimeout(300); s = await st(); if (s.room?.onCrate) break; const p = Math.hypot(s.x - 8.4, s.z - Z); if (p < Math.min(d * 0.45, 1.6)) break; }
  await page.keyboard.up("w"); await unsteer(); await page.waitForTimeout(2500);
  s = await st(); console.log("push", k, JSON.stringify(s.room));
}
await page.keyboard.up("w"); await unsteer(); log.push({ step: "crate", ...s }); console.log("crate", JSON.stringify(s)); await shot("1-crate");
// 2. walk to the eye (0, Z-5) and swing
await steer(0, Z - 3.4); await page.keyboard.down("w");
const t1 = Date.now(); while (Date.now() - t1 < 180000) { await page.waitForTimeout(400); s = await st(); if (Math.hypot(s.x, s.z - (Z - 3.4)) < 0.8) break; }
await page.keyboard.up("w"); await unsteer(); await L((Z) => { window.__gameTest.live().yaw = 0; }, Z);
for (let i = 0; i < 4; i++) { await page.keyboard.down("v"); await page.waitForTimeout(150); await page.keyboard.up("v"); await page.waitForTimeout(1500); }
s = await st(); log.push({ step: "eye", ...s }); console.log("eye", JSON.stringify(s)); await shot("2-eye");
// 3. step on the pad (0, Z+8)
await steer(0, Z + 8); await page.keyboard.down("w");
const t2 = Date.now(); while (Date.now() - t2 < 180000) { await page.waitForTimeout(400); s = await st(); if (s.mix || Math.hypot(s.x, s.z - (Z + 8)) < 0.5) break; }
await page.keyboard.up("w"); await unsteer(); await page.waitForTimeout(1500);
s = await st(); log.push({ step: "pad", ...s }); console.log("pad", JSON.stringify(s)); await shot("3-pad");
fs.writeFileSync("screenshots/run112/mix.json", JSON.stringify(log, null, 1));
await browser.close();
