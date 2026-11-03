// Run 176: door-only face shots (hero off to the side)
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run176/doors"; fs.mkdirSync(OUT, { recursive: true });
const W = "grave";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(1500);
const L = (f, a) => p.evaluate(f, a);
await L((W) => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, holding: "sword", quests: { leftTown: 1, wayMet: 2, heard_crater: 1, heard_grave: 1 } }); g.enter(W); }, W);
await p.waitForFunction((W) => window.__gameTest.get().world === W, W, { timeout: 60000 });
await p.waitForTimeout(4500);
for (let i = 0; i < 10 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(300); }
const st = await L(async (W) => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  const Z = await import(pick("/src/game/world3d/puzzles.ts"));
  const F = await import(pick("/src/game/world3d/field.ts"));
  const DL = await import(pick("/src/game/world3d/dungeonLayout.ts"));
  window.__rt = Z.resumeRuntime(W); window.__rt.unlocked = true; window.__rt.trapDoor = null;
  const door = Z.PUZZLES[W].doors.find((d) => d.need === "trap");
  window.__door = door;
  const dz = door.z;
  const room = F.fieldActors(W).enemies.filter((f) => f.z < dz - 2 && f.z > dz - DL.DUNGEON_ROOM + 4 && Math.abs(f.x) < DL.HALL_HALF);
  return { door, roomIds: room.map((f) => f.id) };
}, W);
const D = st.door;
const shotDoor = async (name) => {
  await L((D) => {
    const l = window.__gameTest.live();
    l.god = true;
    // park hero to the side so the door face is clear
    l.warpTo = { x: D.x + 10, z: D.z - 4 };
    window.__controlsTest.setShot({ x: D.x - 0.2, y: 2.4, z: D.z - 8.5, lx: D.x, ly: 1.7, lz: D.z + 0.2 });
  }, D);
  await p.waitForTimeout(900);
  await p.screenshot({ path: `${OUT}/${name}` });
};
await L((D) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: D.x, z: D.z + 4 }; }, D);
await p.waitForTimeout(1500);
await shotDoor("A-open-face.png");
// walk slam
await L((D) => { const l = window.__gameTest.live(); l.warpTo = { x: D.x, z: D.z + 3.2 }; l.yaw = 0; }, D);
await p.waitForTimeout(600);
await L(() => window.__controlsTest.setKeys(["KeyW"]));
for (let i = 0; i < 16; i++) { await p.waitForTimeout(200); if (await L(() => window.__rt.trapDoor)) break; }
await L(() => window.__controlsTest.setKeys([]));
await p.waitForTimeout(1800);
console.log("shut", await L(() => window.__rt.trapDoor));
await shotDoor("B-shut-face.png");
await L((ids) => { const g = window.__gameTest; const w = g.get().world; for (const id of ids) g.store().markDefeated(w, id); }, st.roomIds);
for (let i = 0; i < 40; i++) { await p.waitForTimeout(80); if (!(await L(() => window.__rt.trapDoor))) break; }
await p.waitForTimeout(2800);
console.log("reopen", await L(() => window.__rt.trapDoor));
await shotDoor("C-reopened-face.png");
await b.close();
