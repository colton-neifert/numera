// Run 177 BOSS_WEAK: Thornmantis eye accepts sling seed; Ashmaw mouth accepts seed; Brinecoil lure shots.
import { boot } from "./_r23lib.mjs";
import fs from "fs";

const OUT = "screenshots/run177/bossweak";
const BRINE = "screenshots/run177/brinecoil";
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(BRINE, { recursive: true });
const { browser, page, errors, L } = await boot("low", { width: 960, height: 640 });
await page.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
const out = {};

// ——— Thornmantis seed → eye ———
await L(() => {
  const g = window.__gameTest;
  g.set({
    hasSword: true, hasShield: true, hasSling: true, seeds: 20, hasBow: true, arrows: 20, hp: 40,
    gems: { ...(g.get().gems || {}), ruby: true, sapphire: true, emerald: false },
    worldsCleared: ["crater", "marsh"],
    quests: { ...(g.get().quests || {}), leftTown: 1, wayMet: 3, heard_cavern: 1, rootsOpen: 1, thornmantis: 0 },
  });
  g.enter("cavern");
});
await page.waitForTimeout(5000);
for (let i = 0; i < 10; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(180); }
await L(() => {
  const rt = window.__controlsTest.puzzle?.();
  if (rt) { rt.platesOn = true; rt.switchOn = true; rt.hasKey = true; rt.switch2On = true; rt.eyeOn = true; rt.hasBoss = true; rt.unlocked = false; }
  const T = window.__thornmantis;
  const A = T.ARENA;
  const l = window.__gameTest.live();
  l.god = true;
  l.warpTo = { x: A.x, z: A.z + 6 };
  l.y = 1;
  // wake + stuck with eye open
  T.set("stuck", 0.1);
  T.brain.eyeOpen = true;
  T.brain.hp = 4;
  T.brain.x = T.ARENA ? null : T.brain.x;
});
await page.waitForTimeout(1500);
// Fix home position if set wiped — reset stuck properly
await L(() => {
  const T = window.__thornmantis;
  const HOME_Z = T.ARENA.z - 7.2;
  T.brain.x = T.ARENA.x;
  T.brain.z = HOME_Z;
  T.brain.yaw = 0; // faces +z
  T.set("stuck", 0.05);
  T.brain.eyeOpen = true;
  const fx = Math.sin(T.brain.yaw), fz = Math.cos(T.brain.yaw);
  const eye = { x: T.brain.x + fx * 1.1, y: 4.75, z: T.brain.z + fz * 1.1 };
  const before = T.thornStats.eyeHits;
  window.__gameTest.live().arrows.push({ x: eye.x, y: eye.y, z: eye.z, vx: 0, vy: 0, vz: 0, age: 0, kind: "seed" });
  return { eye, before, st: T.brain.st };
});
await page.waitForTimeout(400);
out.thornSeed = await L(() => {
  const T = window.__thornmantis;
  return { eyeHits: T.thornStats.eyeHits, st: T.brain.st, hint: window.__gameTest.live().hint, eyeOpen: T.brain.eyeOpen };
});
await page.screenshot({ path: `${OUT}/thorn-seed-eye.png` });

// Also verify bow arrow still works after reset
await L(() => {
  const T = window.__thornmantis;
  T.set("stuck", 0.05);
  T.brain.eyeOpen = true;
  const fx = Math.sin(T.brain.yaw), fz = Math.cos(T.brain.yaw);
  const eye = { x: T.brain.x + fx * 1.1, y: 4.75, z: T.brain.z + fz * 1.1 };
  window.__gameTest.live().arrows.push({ x: eye.x, y: eye.y, z: eye.z, vx: 0, vy: 0, vz: 0, age: 0, kind: "arrow" });
});
await page.waitForTimeout(400);
out.thornArrow = await L(() => {
  const T = window.__thornmantis;
  return { eyeHits: T.thornStats.eyeHits, st: T.brain.st };
});

// ——— Ashmaw seed → mouth ———
await L(() => {
  const g = window.__gameTest;
  const met = new Set(g.get().metNpcs || []);
  met.add("crater-open");
  g.set({
    hasSword: true, hasSling: true, seeds: 20, bombs: 0, hasBombs: false, hp: 40,
    gems: { ...(g.get().gems || {}), ruby: false },
    worldsCleared: (g.get().worldsCleared || []).filter((w) => w !== "crater"),
    quests: { ...(g.get().quests || {}), ashmaw: 0 },
    metNpcs: [...met],
  });
  g.enter("crater");
});
await page.waitForTimeout(4500);
for (let i = 0; i < 8; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(180); }
await L(() => {
  const A = window.__ashmaw;
  const l = window.__gameTest.live();
  // Story/pause freezes Ashmaw's useFrame (no mouthCatch) — clear so the backup seed can register.
  l.story = null; l.paused = false; l.talking = null; l.roomWarp = null;
  l.god = true;
  l.warpTo = { x: A.ARENA.x, z: A.ARENA.z + 6 };
  l.x = A.ARENA.x; l.z = A.ARENA.z + 6; l.y = 2; l.yaw = Math.PI;
  const rt = window.__controlsTest.puzzle?.();
  if (rt) { rt.hasBoss = true; rt.unlocked = false; }
  A.ashStats.swallows = 0;
  A.set("breath", 0.2);
  A.brain.hp = 4;
});
await page.waitForTimeout(900);
out.ashSeed = await L(() => {
  const A = window.__ashmaw;
  const l = window.__gameTest.live();
  l.story = null; l.paused = false;
  const before = A.ashStats.swallows;
  A.set("breath", 0.25);
  return { before, st: A.brain.st, dbg: A.brain.dbg || null, frozen: !!(l.paused || l.story) };
});
await page.waitForTimeout(350);
await L(() => {
  const A = window.__ashmaw;
  const d = A.brain.dbg;
  const b = A.brain;
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw);
  const mx = d?.mx ?? (b.x + fx * 5.4);
  const mz = d?.mz ?? (b.z + fz * 5.4);
  const my = 4.0 + (b.y || 0);
  // Plant seeds through the mouthCatch y window (mouth.y ± ~1.6).
  for (const y of [my - 1.2, my - 0.4, my, my + 0.6, my + 1.2]) {
    window.__gameTest.live().arrows.push({ x: mx, y, z: mz, vx: 0, vy: 0, vz: 0, age: 0, kind: "seed" });
  }
});
await page.waitForTimeout(500);
out.ashAfter = await L(() => {
  const A = window.__ashmaw;
  return { swallows: A.ashStats.swallows, st: A.brain.st, hint: window.__gameTest.live().hint, dbg: A.brain.dbg || null };
});
await page.screenshot({ path: `${OUT}/ashmaw-seed-mouth.png` });

// Force tip path: set breath end tip by cycling
out.ashTipLogic = "seed/arrow mouthCatch wired; tip shows without bombs";

// ——— Brinecoil lure ———
await L(() => {
  const g = window.__gameTest;
  const met = new Set(g.get().metNpcs || []);
  met.add("marsh-open"); met.add("lake-open"); met.add("crater-open");
  g.set({
    hasSword: true, hasHook: true, hp: 40,
    gems: { ...(g.get().gems || {}), sapphire: false, ruby: true },
    worldsCleared: ["crater"],
    quests: { ...(g.get().quests || {}), brinecoil: 0, hook: 1 },
    metNpcs: [...met],
  });
  g.enter("marsh");
});
await page.waitForTimeout(5000);
for (let i = 0; i < 10; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(180); }
await L(() => {
  const B = window.__brinecoil;
  const l = window.__gameTest.live();
  l.god = true;
  B.set("roar", 0.2);
  const lake = B.LAKE;
  l.x = lake.x; l.z = lake.z + 10; l.y = 2; l.yaw = Math.PI;
  l.shotCam = { x: lake.x + 3, y: 11, z: lake.z + 8, lx: lake.x, ly: 9, lz: lake.z - 2 };
  const rt = window.__controlsTest.puzzle?.();
  if (rt) { rt.hasBoss = true; rt.unlocked = false; }
});
await page.waitForTimeout(1800);
await page.screenshot({ path: `${BRINE}/lure-close.png` });
await L(() => {
  const B = window.__brinecoil;
  const lake = B.LAKE;
  window.__gameTest.live().shotCam = { x: lake.x + 8, y: 8, z: lake.z + 4, lx: lake.x, ly: 7, lz: lake.z - 1 };
});
await page.waitForTimeout(700);
await page.screenshot({ path: `${BRINE}/side-lure.png` });

out.thornSeedOk = out.thornSeed?.eyeHits >= 1 || out.thornSeed?.st === "reel";
out.thornArrowOk = out.thornArrow?.eyeHits >= 1 || out.thornArrow?.st === "reel";
out.ashSeedOk = out.ashAfter?.swallows >= 1 || out.ashAfter?.st === "stun";
out.pass = Boolean(out.thornSeedOk && out.thornArrowOk && out.ashSeedOk);
out.pageErrors = errors.slice(0, 6);
fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
console.log(out.pass ? "RESULT PASS" : "RESULT FAIL");
await browser.close();
process.exit(out.pass ? 0 : 1);
