// Run 252: Far Tower inside - enter by the high door (all 8 marks), then tour the floors.
import { chromium } from "playwright";
const out = "screenshots/run252";
const ALL = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"];
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE", m.text().slice(0, 200)); });
await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
await page.evaluate((cleared) => {
  const T = window.__gameTest;
  const g = T.store();
  for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "hook"]) g.setQuest(k, 1);
  T.set({ hasSword: true, hasShield: true, worldsCleared: cleared });
  const l = T.live();
  const a = 0.4, p = { x: -40 + Math.cos(a) * 19, z: -24 + Math.sin(a) * 19 };
  l.warpTo = { x: p.x, z: p.z }; l.cine = null; l.shotCam = null; l.house = null; l.day = 0.33;
}, ALL);
await page.waitForTimeout(3000);
const mode = process.argv[2] || "all";
if (mode === "all" || mode === "enter") {
  // Same as hooking the gold ring (debug hook calls startFarDoorCine).
  await page.evaluate(async () => { const M = await import("/src/game/world3d/farDoorArt.tsx"); M.debugFarDoorHook(); });
  await page.waitForTimeout(3600);
  await page.screenshot({ path: `${out}/enter-door-open.jpg`, type: "jpeg", quality: 86 });
  await page.waitForTimeout(4500);
  console.log("after enter", JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return { world: window.__gameTest.get().world, x: l.x, z: l.z, hint: l.hint }; })));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/floor1-push-blocks.jpg`, type: "jpeg", quality: 86 });
} else {
  await page.evaluate(() => window.__gameTest.enter("tower"));
  await page.waitForTimeout(7000);
}
// Hide UI for scenery shots.
const shot = async (name, hx, hz, cam, look) => {
  await page.evaluate(([hx, hz, cam, look]) => {
    const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: hx, z: hz };
    l.shotCam = cam ? { x: cam[0], y: cam[1], z: cam[2], lx: look[0], ly: look[1], lz: look[2] } : null;
    l.yaw = 0;
  }, [hx, hz, cam, look]);
  await page.waitForTimeout(2600);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 86 });
};
const rz = (i) => 16 - i * 64;
await shot("floor1-wide", 0, rz(0) + 8, [0, 7, rz(0) + 12], [0, 0.5, rz(0) - 6]);
await shot("floor2-mirrors", 0, rz(1) + 14, [0, 4.5, rz(1) + 20], [0, 1, rz(1) + 2]);
await shot("floor3-mathlock", 0, rz(2) + 14, [0, 5, rz(2) + 20], [0, 0.5, rz(2) + 0]);
await shot("floor4-lever", 8, rz(3) + 34, [2, 4.5, rz(3) + 42], [12, 1, rz(3) + 26]);
await shot("floor5-shadows", 0, rz(4) + 30, [0, 5, rz(4) + 36], [0, 1, rz(4) + 6]);
await shot("floor6-knights", 0, rz(5) + 30, [0, 5, rz(5) + 36], [0, 1, rz(5) + 2]);
await shot("floor6-big-door", 0, rz(5) + 6, [4, 3.4, rz(5) + 6], [0, 2, rz(5) - 8]);
console.log("doors", JSON.stringify(await page.evaluate(() => window.__gameTest.live().dungeonDoors)));
// Timed switch logic, straight on the game's own puzzle module.
const timed = await page.evaluate(async () => {
  const P = await import("/src/game/world3d/puzzles.ts");
  const spec = P.PUZZLES.tower;
  const rt = P.makeRuntime("tower");
  const lever = spec.switches[0];
  const door = spec.doors.find((d) => d.need === "switch");
  const log = [];
  let r = P.stepPuzzle("tower", rt, spec, lever.x, lever.z, 0.05, [{ x: lever.x, z: lever.z, r: 1 }], 1000, true);
  log.push(["hit", rt.switchOn, rt.timedT, r.hint]);
  for (let i = 0; i < 260; i++) P.stepPuzzle("tower", rt, spec, lever.x, lever.z + 3, 0.05, [], 2000 + i * 50, true);
  log.push(["after13s", rt.switchOn, P.doorOpen(rt, door)]);
  P.stepPuzzle("tower", rt, spec, lever.x, lever.z, 0.05, [{ x: lever.x, z: lever.z, r: 1 }], 99000, true);
  log.push(["rehit", rt.switchOn]);
  for (let i = 0; i < 60; i++) P.stepPuzzle("tower", rt, spec, 0, door.z + 2, 0.05, [], 100000 + i * 50, true);
  P.stepPuzzle("tower", rt, spec, 0, door.z - 2, 0.05, [], 104000, true);
  for (let i = 0; i < 400; i++) P.stepPuzzle("tower", rt, spec, 0, door.z - 6, 0.05, [], 105000 + i * 50, true);
  log.push(["passed+20s", rt.switchOn, P.doorOpen(rt, door), rt.opened.has("timed")]);
  // pads 3,4,12
  const rt2 = P.makeRuntime("tower");
  for (const n of [3, 4, 12]) { const p = spec.pads.find((q) => q.n === n); P.stepPuzzle("tower", rt2, spec, p.x, p.z, 0.05, [], 1000 * n, true); P.stepPuzzle("tower", rt2, spec, 0, 0, 0.05, [], 1000 * n + 500, true); }
  log.push(["pads", rt2.padOn]);
  const rt3 = P.makeRuntime("tower");
  for (const i of spec.eyeOrder) { const e = spec.eyes[i]; P.stepPuzzle("tower", rt3, spec, 0, e.z + 5, 0.05, [{ x: e.x, z: e.z, r: 0.5 }], 1, true); P.stepPuzzle("tower", rt3, spec, 0, e.z + 5, 0.05, [], 2, true); }
  log.push(["mirrors", rt3.eyeOn]);
  return log;
});
console.log("timed", JSON.stringify(timed));
await browser.close();
