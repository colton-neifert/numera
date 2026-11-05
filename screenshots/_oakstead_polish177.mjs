import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "fs";
const OUT = "screenshots/run177/oakstead";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 180)));
await page.goto(BASE + "?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2500);

const info = await page.evaluate(async () => {
  const l = window.__gameTest.live();
  Object.assign(l, {
    realm: "surface", house: null, god: true, balloonRide: false, balloonTicket: false,
    realmWarp: null, sleepFade: 0, cine: null, shotCam: null, mounted: false,
  });
  // Square overview looking north over the green
  l.x = 0; l.z = -70; l.yaw = Math.PI;
  l.shotCam = { x: 2, y: 14, z: -58, lx: 4, ly: 2, lz: -100 };
  const npcs = (window.__gameTest.getNpcs?.() || []).filter((n) => n.kind === "person" || !n.kind);
  const fenceMod = await import("/src/game/world3d/village.tsx?t=" + Date.now());
  const runs = fenceMod.allFenceRuns();
  const drawn = fenceMod.FENCES_DRAWN;
  const ids = npcs.map((n) => n.id).sort();
  return { npcCount: npcs.length, ids, fenceRuns: runs.length, drawn, paddock: fenceMod.PADDOCK };
});
console.log(JSON.stringify(info, null, 2));
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/square-polish.png` });

// Pen / paddock
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = 20; l.z = -84; l.yaw = -Math.PI / 2;
  l.shotCam = { x: 12, y: 9, z: -84, lx: 28, ly: 1.2, lz: -84 };
});
await page.waitForTimeout(1100);
await page.screenshot({ path: `${OUT}/pen-polish.png` });

// Farm yard
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = 44; l.z = -98; l.yaw = -Math.PI / 2;
  l.shotCam = { x: 40, y: 8, z: -98, lx: 52, ly: 1.5, lz: -98 };
});
await page.waitForTimeout(1100);
await page.screenshot({ path: `${OUT}/farm-polish.png` });

// Balloon field should stay empty
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = 148; l.z = -40; l.yaw = 0;
  l.shotCam = { x: 140, y: 10, z: -48, lx: 148, ly: 3, lz: -40 };
});
await page.waitForTimeout(1100);
await page.screenshot({ path: `${OUT}/balloon-field-polish.png` });

// Village overview from south ridge of square
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = 0; l.z = -55; l.yaw = Math.PI;
  l.shotCam = { x: 0, y: 18, z: -40, lx: 5, ly: 1, lz: -100 };
});
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/village-overview-polish.png` });

writeFileSync(`${OUT}/polish-result.json`, JSON.stringify(info, null, 2));
await browser.close();
console.log("shots written");
