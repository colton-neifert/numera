// Run 175 CLIMB_ROOMS: crypt room 2 climbing corner: walk to the ladder, climb, step off onto the balcony.
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run175/climbroom"; fs.mkdirSync(OUT, { recursive: true });
const W = process.env.W || "grave";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(2000);
const L = (f, a) => p.evaluate(f, a);
await L((W) => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, holding: "sword", quests: { leftTown: 1, wayMet: 2, heard_crater: 1, heard_grave: 1 } }); g.enter(W); }, W);
await p.waitForFunction((W) => window.__gameTest.get().world === W, W, { timeout: 60000 });
await p.waitForTimeout(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(600); }
const Z = -112;
if (process.env.PILLARS) { console.log(JSON.stringify(await L(() => { const o = []; window.__scene.traverse((m) => { if (m.isMesh && m.geometry.type === "CylinderGeometry" && m.geometry.parameters.radiusTop > 0.4) { const v = new m.position.constructor(); m.getWorldPosition(v); if (v.z < -95 && v.z > -125 && v.x < -10) o.push([+v.x.toFixed(1), +v.z.toFixed(1), m.geometry.parameters.radiusTop]); } }); return o; }))); await b.close(); process.exit(0); }
for (let k = 0; k < 2; k++) { await L((Z) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: -22.6, z: Z + 5 }; l.yaw = Math.PI / 2; l.camYaw = Math.PI / 2; }, Z); await p.waitForTimeout(1500); }
await L((Z) => window.__controlsTest.setShot({ x: -18.4, y: 3.8, z: Z - 1.6, lx: -26.5, ly: 1.9, lz: Z + 5.8 }), Z);
await p.waitForTimeout(3000);
await p.screenshot({ path: `${OUT}/0-room.png` });
const c0 = await L(() => window.__gameTest.get().coins);
await L(() => window.__controlsTest.setKeys(["KeyW"]));
await p.waitForTimeout(450);
await p.screenshot({ path: `${OUT}/1-climbing.png` });
const tr = await L(async () => { const l = window.__gameTest.live(), o = []; for (let i = 0; i < 400; i++) { await new Promise((r) => requestAnimationFrame(r)); if (i % 10 === 0) o.push([+l.x.toFixed(2), +l.y.toFixed(2), l.climbing]); if (l.y > 3 && l.grounded && !l.climbing && l.x < -26.6) break; } window.__controlsTest.setKeys([]); return o; });
console.log("coins before", c0);
console.log("trace", JSON.stringify(tr));
await p.waitForTimeout(150);
console.log("end", JSON.stringify(await L(() => { const l = window.__gameTest.live(); return { x: l.x, y: l.y, z: l.z, coins: window.__gameTest.get().coins, hint: l.hint, grounded: l.grounded }; })));
await p.screenshot({ path: `${OUT}/2-top.png` });
console.log("done errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
