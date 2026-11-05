import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "fs";
const OUT = "screenshots/run177/oakstead";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 160)));
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2200);

const dump = await page.evaluate(async () => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", house: null, god: true, balloonRide: false, realmWarp: null, sleepFade: 0, cine: null, mounted: false, swim: false });
  const people = window.__gameTest.getNpcs ? window.__gameTest.getNpcs() : [];
  // also try live.npcPos keys
  const pos = Object.keys(l.npcPos || {});
  return { people: people.map((p) => p.id), pos, n: people.length };
});
console.log("npcs", JSON.stringify(dump));

// High overview looking down into Oakstead from SE
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = 8; l.z = -72; l.yaw = Math.PI * 0.85;
  l.shotCam = { x: 55, y: 42, z: -30, lx: 5, ly: 0, lz: -100 };
});
await page.waitForTimeout(1400);
await page.screenshot({ path: `${OUT}/village-overview-polish.png` });

// Square from south, moderate height
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = 0; l.z = -78; l.yaw = Math.PI;
  l.shotCam = { x: 6, y: 12, z: -55, lx: 2, ly: 1.5, lz: -105 };
});
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/square-polish.png` });

// Farm from SW looking at farmhouse + fence + crops
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = 42; l.z = -110; l.yaw = -0.4;
  l.shotCam = { x: 38, y: 11, z: -118, lx: 52, ly: 2, lz: -98 };
});
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/farm-polish.png` });

// Pen from west looking east into rails
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = 10; l.z = -88; l.yaw = -Math.PI / 2;
  l.shotCam = { x: 6, y: 8, z: -88, lx: 24, ly: 1.4, lz: -88 };
});
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/pen-polish.png` });

writeFileSync(`${OUT}/polish-result.json`, JSON.stringify(dump, null, 2));
await browser.close();
console.log("done");
