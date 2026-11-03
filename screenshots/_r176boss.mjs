// Run 176 BOSS_BARS: Fire Temple boss door slams until Ashmaw beaten.
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run176/boss"; fs.mkdirSync(OUT, { recursive: true });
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
await L(() => {
  const g = window.__gameTest;
  g.set({ hasSword: true, hasShield: true, hasBombs: true, bombs: 10, hasHeatSuit: true, wearSuit: "heat", holding: "sword", quests: { leftTown: 1, wayMet: 2, heard_crater: 1 } });
  g.enter("crater");
});
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 60000 });
await p.waitForTimeout(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(300); }
const door = await L(async () => {
  const Z = await import("/src/game/world3d/puzzles.ts");
  const rt = window.__controlsTest.puzzle();
  rt.unlocked = true;
  rt.hasBoss = true;
  rt.trapDoor = null;
  return Z.PUZZLES.crater.doors.find((q) => q.need === "boss");
});
console.log("door", JSON.stringify(door));
await L((D) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: D.x, z: D.z + 4.5 }; l.yaw = 0; }, door);
await p.waitForTimeout(2500); // settle prevZ after warp
await L(() => { window.__controlsTest.puzzle().trapDoor = null; });
await L((D) => window.__controlsTest.setShot({ x: D.x + 5, y: 3.2, z: D.z - 8, lx: D.x, ly: 1.8, lz: D.z }), door);
await p.waitForTimeout(900);
await p.screenshot({ path: `${OUT}/0-boss-door-open.png` });
await L((D) => { const l = window.__gameTest.live(); l.warpTo = { x: D.x, z: D.z + 3.2 }; l.yaw = 0; l.shotCam = null; }, door);
await p.waitForTimeout(800);
await L(() => window.__controlsTest.setKeys(["KeyW"]));
const tr = [];
for (let i = 0; i < 20; i++) {
  await p.waitForTimeout(200);
  tr.push(await L(() => ({ z: +window.__gameTest.live().z.toFixed(1), trap: window.__controlsTest.puzzle().trapDoor })));
  if (tr[tr.length - 1].trap === "fdBoss") break;
}
await L(() => window.__controlsTest.setKeys([]));
console.log("walk", JSON.stringify(tr));
await p.waitForTimeout(2000);
await L((D) => window.__controlsTest.setShot({ x: D.x, y: 2.4, z: D.z - 7, lx: D.x, ly: 1.7, lz: D.z }), door);
await p.waitForTimeout(900);
await p.screenshot({ path: `${OUT}/1-bars-shut.png` });
console.log("shut", await L(() => ({ trap: window.__controlsTest.puzzle().trapDoor, hint: window.__gameTest.live().hint })));
await L(() => window.__gameTest.store().setQuest("ashmaw", 1));
for (let i = 0; i < 40; i++) { await p.waitForTimeout(80); if (!(await L(() => window.__controlsTest.puzzle().trapDoor))) break; }
console.log("reopen", await L(() => ({ trap: window.__controlsTest.puzzle().trapDoor, hint: window.__gameTest.live().hint })));
await p.waitForTimeout(2200);
await L((D) => window.__controlsTest.setShot({ x: D.x, y: 2.4, z: D.z - 7, lx: D.x, ly: 1.7, lz: D.z }), door);
await p.waitForTimeout(800);
await p.screenshot({ path: `${OUT}/2-bars-open.png` });
const A = await L(async () => (await import("/src/game/world3d/ashmawRules.ts")).ARENA);
await L((A) => {
  window.__controlsTest.setShot({ x: A.x + 12, y: 9, z: A.z + 16, lx: A.x, ly: 1.2, lz: A.z });
}, A);
await p.waitForTimeout(1400);
await p.screenshot({ path: `${OUT}/3-arena-round.png` });
await b.close();
