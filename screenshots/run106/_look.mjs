// Run 106 (brief 14 look): normal gameplay camera, iPad-sized viewport (1024x768), real input. Page screenshots
// (canvas only: page screenshots time out on the box's software renderer): idle, run, sword combo (3 hits), shield, and near the closest NPC.
import { boot } from "../_r26lib.mjs";
const { browser, page, L, errors } = await boot("high", { width: 1024, height: 768 });
import fs from "fs";
const shot = async (n) => { const u = await L(() => { const st = window.__three; st.gl.render(st.scene, st.camera); return st.gl.domElement.toDataURL("image/jpeg", 0.85); }); fs.writeFileSync(`screenshots/run106/look-${n}.jpg`, Buffer.from(u.split(",")[1], "base64")); };
const tap = async (k, ms = 120) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.hasSword = true; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(3500); await shot("idle");
await page.keyboard.down("KeyW"); await page.waitForTimeout(1500); await shot("run"); await page.keyboard.up("KeyW"); await page.waitForTimeout(800);
await tap("Digit1"); await page.waitForTimeout(900);
for (let i = 0; i < 3; i++) { await tap("KeyV", 80); await page.waitForTimeout(140); await shot(`swing${i}`); await page.waitForTimeout(120); }
await page.waitForTimeout(800); await tap("Digit2"); await page.waitForTimeout(900); await shot("shield"); await tap("Digit1");
const npc = await L(() => { const l = window.__gameTest.live(); let best = null; for (const [id, p] of Object.entries(l.npcPos || {})) { const d = Math.hypot(p.x - l.x, p.z - l.z); if (!best || d < best.d) best = { id, d, x: p.x, z: p.z }; } return best; });
console.log("npc", JSON.stringify(npc));
if (npc) { await L((n) => { const l = window.__gameTest.live(); l.warpTo = { x: n.x, z: n.z + 2.2 }; }, npc); await page.waitForTimeout(3000); await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; }); await page.waitForTimeout(1500); await shot("npc"); }
console.log("errors", errors.slice(0, 3));
await browser.close();
