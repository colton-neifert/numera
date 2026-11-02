// Run 175 SLAM_DOORS: walk through the open first door of the crypt into a room with foes; it slams shut behind.
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run175/doors"; fs.mkdirSync(OUT, { recursive: true });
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
const st = await L(async (W) => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  const Z = await import(pick("/src/game/world3d/puzzles.ts"));
  window.__rt = Z.resumeRuntime(W); window.__rt.unlocked = true; window.__door = Z.PUZZLES[W].doors.filter((d) => d.axis !== "x" && d.need !== "boss" && d.need !== "shortcut").sort((a, b) => Math.abs(a.z + 247.6) - Math.abs(b.z + 247.6))[0];
  return { door: window.__door, foes: Object.values(window.__gameTest.live().foeTrack).map((f) => [+f.x.toFixed(1), +f.z.toFixed(1)]) };
}, W);
console.log(JSON.stringify(st));
const D = st.door; await L((D) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: D.x, z: D.z + 4 }; }, D); await p.waitForTimeout(3000); console.log("foes near", JSON.stringify(await L(() => Object.values(window.__gameTest.live().foeTrack).map((f) => [+f.x.toFixed(1), +f.z.toFixed(1)]))));
for (let k = 0; k < 2; k++) { await L((D) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: D.x, z: D.z + 4 }; l.yaw = 0; l.camYaw = 0; }, D); await p.waitForTimeout(1500); }
await L((D) => window.__controlsTest.setShot({ x: D.x + 4.5, y: 3.4, z: D.z - 9, lx: D.x, ly: 1.8, lz: D.z }), D);
await p.waitForTimeout(2500);
await p.screenshot({ path: `${OUT}/0-open.png` });
await L(() => window.__controlsTest.setKeys(["KeyW"]));
const tr = [];
for (let i = 0; i < 14; i++) { await p.waitForTimeout(250); tr.push(await L(() => [+window.__gameTest.live().z.toFixed(1), window.__rt.trapDoor])); if (tr[tr.length - 1][1]) break; }
await L(() => window.__controlsTest.setKeys([]));
console.log("walk", JSON.stringify(tr));
await p.waitForTimeout(120);
await p.screenshot({ path: `${OUT}/1-slamming.png` });
await p.waitForTimeout(1500);
console.log("after", JSON.stringify(await L(() => ({ trap: window.__rt.trapDoor, z: window.__gameTest.live().z, hint: window.__gameTest.live().hint }))));
await p.screenshot({ path: `${OUT}/2-shut.png` });
console.log("done errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
