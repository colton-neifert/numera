import { chromium } from "playwright";
import { mkdirSync } from "fs";
const OUT = "screenshots/run177/moss-polish";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 200)));
await page.goto("http://127.0.0.1:8080/?gfx=high&kit=1&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2500);
await page.evaluate(() => window.__gameTest.get().setQuest?.("leftTown", 1));

async function settle(ms = 2800) { await page.waitForTimeout(ms); }

// Known boulder near meadow (from prior grass-base script coords)
const rock = { x: 55, z: -40, h: 1.8 };
console.log("rock", rock);
await page.evaluate((rock) => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, sleepFade: 0, house: null, god: true, speed: 0, dialogue: null });
  l.warpTo = { x: rock.x - 2.2, z: rock.z + 3.2 };
  l.x = rock.x - 2.2; l.z = rock.z + 3.2; l.y = 0;
  l.shotCam = { x: rock.x - 1.2, y: rock.h + 2.4, z: rock.z + 4.2, lx: rock.x, ly: rock.h + 0.6, lz: rock.z };
}, rock);
await settle(3200);
await page.screenshot({ path: `${OUT}/moss-close.png` });
console.log("moss-close");

await page.evaluate(() => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmWarp: null, house: null, god: true, speed: 0, dialogue: null });
  l.warpTo = { x: 28, z: -48 };
  l.x = 28; l.z = -48;
  l.shotCam = { x: 22, y: 6.5, z: -38, lx: 40, ly: 2.5, lz: -62 };
});
await settle();
await page.screenshot({ path: `${OUT}/cliff-base.png` });
console.log("cliff-base");

await page.evaluate(() => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmWarp: null, house: null, god: true, speed: 0, dialogue: null });
  l.x = 70; l.z = -30; l.y = 0;
  l.warpTo = { x: 70, z: -30 };
  l.shotCam = { x: 70, y: 12, z: -8, lx: 70, ly: 0.8, lz: -55 };
});
await settle();
await page.screenshot({ path: `${OUT}/field.png` });
console.log("field");

await browser.close();
