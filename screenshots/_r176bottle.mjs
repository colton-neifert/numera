// Run 176 BOTTLE + COLORED_COINS smoke
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run176/bottle"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 640 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.waitForTimeout(2000);
const L = (f, a) => p.evaluate(f, a);
await L(() => {
  window.__gameTest.set({ hasSword: true, quests: { ...(window.__gameTest.get().quests||{}), tonic: 1, bottleIn: 0 } });
  const l = window.__gameTest.live();
  l.god = true; l.holding = "bottle"; l.warpTo = { x: 14, z: -58 };
  window.__gameTest.set({ holding: "bottle" });
});
await p.waitForTimeout(2500);
// Spawn colored coins + blue heart near hero
await L(() => {
  const l = window.__gameTest.live();
  l.drops.push({ id: "t-g", kind: "coin", x: l.x + 1.2, y: 0.3, z: l.z, n: 1 });
  l.drops.push({ id: "t-b", kind: "coin", x: l.x + 1.8, y: 0.3, z: l.z, n: 5 });
  l.drops.push({ id: "t-r", kind: "coin", x: l.x + 2.4, y: 0.3, z: l.z, n: 20 });
  l.drops.push({ id: "t-gold", kind: "coin", x: l.x + 3.0, y: 0.3, z: l.z, n: 50 });
  l.drops.push({ id: "t-bh", kind: "heart", x: l.x - 1.5, y: 0.3, z: l.z, n: 4 });
  l.shotCam = { x: l.x + 1.5, y: l.y + 2.2, z: l.z + 3.5, lx: l.x + 1.5, ly: l.y + 0.6, lz: l.z };
});
await p.waitForTimeout(1200);
await p.screenshot({ path: `${OUT}/1-colored-coins.png` });
// Catch blue heart with bottle
await L(() => {
  const l = window.__gameTest.live();
  l.shotCam = null;
  l.drops = [{ id: "t-bh2", kind: "heart", x: l.x + 0.4, y: 0.3, z: l.z + 0.3, n: 4 }];
  l.holding = "bottle";
  window.__gameTest.set({ holding: "bottle", quests: { ...(window.__gameTest.get().quests||{}), bottleIn: 0, tonic: 1 } });
});
await p.waitForTimeout(600);
await L(() => { /* trigger bottle use via gameTest if exposed */ window.__gameTest.live().holding = "bottle"; });
// Call bottleUse through dynamic import
await L(async () => {
  const B = await import("/src/game/world3d/bottles.tsx");
  B.bottleUse();
});
await p.waitForTimeout(900);
const st = await L(() => ({ bottleIn: window.__gameTest.get().quests?.bottleIn, bottleBlue: window.__gameTest.get().quests?.bottleBlue, hint: window.__gameTest.live().hint, look: window.__gameTest.live().bottleLook }));
console.log("catch", st);
await L(() => {
  const l = window.__gameTest.live();
  l.shotCam = { x: l.x - 0.1, y: l.y + 2.0, z: l.z - 1.1, lx: l.x, ly: l.y + 1.7, lz: l.z };
});
await p.waitForTimeout(700);
await p.screenshot({ path: `${OUT}/2-catch-look.png` });
// Catch water: warp to pond
await L(() => {
  const l = window.__gameTest.live();
  window.__gameTest.set({ quests: { ...(window.__gameTest.get().quests||{}), bottleIn: 0, bottleBlue: 0 } });
  l.warpTo = { x: -4, z: 28 }; // near pond-ish; may vary
});
await p.waitForTimeout(2000);
await L(async () => {
  const B = await import("/src/game/world3d/bottles.tsx");
  // force wet by standingInWater path - or set swim
  window.__gameTest.live().swim = false;
  B.bottleUse();
});
console.log("water/fish try", await L(() => ({ bottleIn: window.__gameTest.get().quests?.bottleIn, hint: window.__gameTest.live().hint })));
await b.close();
