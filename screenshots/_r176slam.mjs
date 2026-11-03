// Run 176 SLAM_DOORS reopen: slam shut, beat foes, verify reopen + failsafe
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run176/doors"; fs.mkdirSync(OUT, { recursive: true });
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
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(400); }
const st = await L(async (W) => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  const Z = await import(pick("/src/game/world3d/puzzles.ts"));
  const F = await import(pick("/src/game/world3d/field.ts"));
  const DL = await import(pick("/src/game/world3d/dungeonLayout.ts"));
  window.__rt = Z.resumeRuntime(W); window.__rt.unlocked = true; window.__rt.trapDoor = null;
  const doors = Z.PUZZLES[W].doors.filter((d) => d.need === "trap" || d.id.endsWith("dT"));
  const door = doors[0];
  window.__door = door;
  const foes = F.fieldActors(W).enemies;
  const dz = door.z;
  const room = foes.filter((f) => f.z < dz - 2 && f.z > dz - DL.DUNGEON_ROOM + 4 && Math.abs(f.x) < DL.HALL_HALF);
  return { door, room };
}, W);
console.log("setup", JSON.stringify(st));
const D = st.door;
await L((D) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: D.x, z: D.z + 4 }; l.yaw = 0; l.camYaw = 0; }, D);
await p.waitForTimeout(2500);
await L((D) => window.__controlsTest.setShot({ x: D.x + 4.5, y: 3.4, z: D.z - 9, lx: D.x, ly: 1.8, lz: D.z }), D);
await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/0-open.png` });
await L(() => window.__controlsTest.setKeys(["KeyW"]));
const tr = [];
for (let i = 0; i < 20; i++) {
  await p.waitForTimeout(250);
  tr.push(await L(() => ({ z: +window.__gameTest.live().z.toFixed(1), trap: window.__rt.trapDoor })));
  if (tr[tr.length - 1].trap) break;
}
await L(() => window.__controlsTest.setKeys([]));
console.log("walk", JSON.stringify(tr));
await p.waitForTimeout(1800);
await p.screenshot({ path: `${OUT}/1-shut.png` });
const shut = await L(() => ({ trap: window.__rt.trapDoor, z: +window.__gameTest.live().z.toFixed(1), hint: window.__gameTest.live().hint }));
console.log("shut", JSON.stringify(shut));

const beat = await L((ids) => {
  const g = window.__gameTest;
  const w = g.get().world;
  for (const id of ids) g.store().markDefeated(w, id);
  return { defeated: g.store().defeated[w], trap: window.__rt.trapDoor };
}, st.room.map(f => f.id));
console.log("beat immediate", JSON.stringify(beat));
let reopen = null;
for (let i = 0; i < 40; i++) {
  await p.waitForTimeout(100);
  reopen = await L(() => ({ trap: window.__rt.trapDoor, hint: window.__gameTest.live().hint }));
  if (!reopen.trap) break;
}
console.log("reopen", JSON.stringify(reopen));
await p.waitForTimeout(2200);
await L((D) => window.__controlsTest.setShot({ x: D.x + 4.5, y: 3.4, z: D.z - 9, lx: D.x, ly: 1.8, lz: D.z }), D);
await p.waitForTimeout(800);
await p.screenshot({ path: `${OUT}/2-reopened.png` });

// Failsafe: force trap again with foes already beaten — should clear next frames
await L(() => { window.__rt.trapDoor = window.__door.id; });
let failCleared = "still";
for (let i = 0; i < 30; i++) {
  await p.waitForTimeout(100);
  failCleared = await L(() => window.__rt.trapDoor);
  if (!failCleared) break;
}
console.log("failsafe (no foes) cleared", failCleared);

// Leave-side failsafe: force trap with an unbeaten foe id, warp back past door (z > d.z+0.5)
await L((D) => {
  // re-add a fake "alive" by clearing defeated for a moment — instead put hero on near side
  window.__rt.trapDoor = D.id;
  const l = window.__gameTest.live();
  l.god = true;
  l.warpTo = { x: D.x, z: D.z + 3 }; // near side, z > d.z+0.5
}, D);
await p.waitForTimeout(500);
let leaveClear = "still";
for (let i = 0; i < 30; i++) {
  await p.waitForTimeout(100);
  leaveClear = await L(() => ({ trap: window.__rt.trapDoor, z: +window.__gameTest.live().z.toFixed(1) }));
  if (!leaveClear.trap) break;
}
console.log("leave failsafe", JSON.stringify(leaveClear));
await p.screenshot({ path: `${OUT}/3-back-through.png` });
console.log("done errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
