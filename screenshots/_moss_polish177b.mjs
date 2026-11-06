import { chromium } from "playwright";
import { mkdirSync } from "fs";
const OUT = "screenshots/run177/moss-polish";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto("http://127.0.0.1:8080/?gfx=high&kit=1&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2000);
await page.evaluate(() => window.__gameTest.get().setQuest?.("leftTown", 1));

async function settle(ms = 2800) { await page.waitForTimeout(ms); }

// Ridge cliff foot — mossPatches places 55 patches along RIDGE ellipse
await page.evaluate(() => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, sleepFade: 0, house: null, god: true, speed: 0, dialogue: null });
  // south ridge shoulder
  l.warpTo = { x: 48, z: -8 };
  l.x = 48; l.z = -8; l.y = 0;
  l.shotCam = { x: 42, y: 2.2, z: 2, lx: 55, ly: 0.9, lz: -18 };
});
await settle(3000);
await page.screenshot({ path: `${OUT}/ridge-moss.png` });
console.log("ridge-moss");

// Tree root moss — near Deepwood edge trees
await page.evaluate(() => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmWarp: null, house: null, god: true, speed: 0, dialogue: null });
  l.warpTo = { x: 92, z: -55 };
  l.x = 92; l.z = -55;
  l.shotCam = { x: 88, y: 1.8, z: -48, lx: 98, ly: 0.7, lz: -62 };
});
await settle(3000);
await page.screenshot({ path: `${OUT}/tree-root.png` });
console.log("tree-root");

await browser.close();
