import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "fs";
const OUT = "screenshots/run177/castle-road";
mkdirSync(OUT, { recursive: true });
const log = [];
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 180)));
await page.goto("http://127.0.0.1:8080/?gfx=high&kit=1&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(600);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2200);
await page.evaluate(() => window.__gameTest.get().setQuest?.("leftTown", 1));

const spot = await page.evaluate(() => window.__hubSignSpot("castle"));
console.log("spot", spot);

// Sign close-up
await page.evaluate(({ spot }) => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, house: null, god: true, speed: 0, dialogue: null, sleepFade: 0 });
  l.warpTo = { x: spot.x, z: spot.z };
  l.x = spot.x; l.z = spot.z;
  l.shotCam = { x: spot.x - 2.4, y: 1.7, z: spot.z + 2.6, lx: spot.x, ly: 1.15, lz: spot.z };
}, { spot });
await page.waitForTimeout(2800);
await page.screenshot({ path: `${OUT}/sign-close.png` });
log.push("sign-close");

// Approach looking into opening
await page.evaluate(({ spot }) => {
  const l = window.__gameTest.live();
  const tip = spot.tip;
  l.warpTo = { x: spot.x - tip.x * 8, z: spot.z - tip.z * 8 };
  l.shotCam = {
    x: spot.x - tip.x * 14, y: 6, z: spot.z - tip.z * 14,
    lx: spot.x + tip.x * 6, ly: 3, lz: spot.z + tip.z * 6,
  };
}, { spot });
await page.waitForTimeout(2800);
await page.screenshot({ path: `${OUT}/opening.png` });
log.push("opening");

// Walk through trigger
const walk = await page.evaluate(async ({ spot }) => {
  const l = window.__gameTest.live();
  Object.assign(l, { god: false, speed: 0 });
  // Start outside, walk toward tip into opening
  const sx = spot.x - spot.tip.x * 10;
  const sz = spot.z - spot.tip.z * 10;
  l.warpTo = { x: sx, z: sz };
  l.x = sx; l.z = sz; l.y = 0;
  l.shotCam = null;
  await new Promise((r) => setTimeout(r, 800));
  const before = { realm: l.realm, name: l.realmName, x: l.x, z: l.z };
  // Drive into opening
  for (let i = 0; i < 90; i++) {
    l.x += spot.tip.x * 0.35;
    l.z += spot.tip.z * 0.35;
    l.speed = 8;
    await new Promise((r) => setTimeout(r, 33));
    if (l.realmName === "Castle Road" || (l.realmWarp && String(l.realmWarp).includes("Castle"))) break;
    if (Math.abs(l.x) < 5 && l.z > 30) break; // landed
  }
  await new Promise((r) => setTimeout(r, 1500));
  return {
    before,
    after: { realm: l.realm, name: l.realmName || "", x: +l.x.toFixed(1), z: +l.z.toFixed(1), fade: l.sleepFade, y: +l.y.toFixed(2) },
  };
}, { spot });
console.log("walk", walk);
await page.screenshot({ path: `${OUT}/arrive.png` });
log.push({ walk });

// Softlock smoke: try move on landing
const soft = await page.evaluate(async () => {
  const l = window.__gameTest.live();
  const x0 = l.x, z0 = l.z;
  for (let i = 0; i < 40; i++) { l.z += 0.2; l.speed = 6; await new Promise((r) => setTimeout(r, 30)); }
  const moved = Math.hypot(l.x - x0, l.z - z0);
  return { moved: +moved.toFixed(2), x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +l.y.toFixed(2), grounded: l.grounded };
});
console.log("soft", soft);
log.push({ soft });
writeFileSync(`${OUT}/result.json`, JSON.stringify({ ok: soft.moved > 0.5 && walk.after, log }, null, 2));
console.log("RESULT", soft.moved > 0.5 ? "ok" : "fail");
await browser.close();
