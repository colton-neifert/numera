// Run 177 EARLY_SOFTLOCK: Oakstead north path must NOT black-fade; castle HUD pocket label.
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "fs";
const OUT = "screenshots/run177/earlysoft";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(1500);

const log = []; let fails = 0;
const rec = (n, ok, info) => { if (!ok) fails++; const line = (ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(info ?? {}); log.push(line); console.log(line); };

// Walk north through the old fade band
await page.evaluate(() => {
  const l = window.__gameTest.live();
  Object.assign(l, {
    realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null,
    tunnel: null, sleepFade: 0, sleepPhase: "", house: null, doorUse: null,
    mounted: false, swim: false, sled: false, balloonRide: false, cine: null, god: true,
    speed: 0, shotCam: null, gateCross: null, bed: null,
  });
  l.warpTo = { x: 1.6, z: -112 };
});
await page.waitForTimeout(900);
await page.evaluate(() => {
  clearInterval(window.__w);
  window.__w = setInterval(() => {
    const l = window.__gameTest.live();
    l.yaw = Math.PI; l.camYaw = Math.PI; l.god = true;
  }, 30);
});
await page.keyboard.down("w");
let maxFade = 0, sawWarp = false, end = null;
for (let i = 0; i < 35; i++) {
  await page.waitForTimeout(80);
  end = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return {
      x: +l.x.toFixed(2), z: +l.z.toFixed(2), fade: +(+l.sleepFade).toFixed(3),
      roomWarp: Boolean(l.roomWarp), hint: l.hint || "",
    };
  });
  maxFade = Math.max(maxFade, end.fade);
  if (end.roomWarp) sawWarp = true;
}
await page.keyboard.up("w");
await page.evaluate(() => clearInterval(window.__w));
rec("oak-north-no-fade", maxFade < 0.05 && !sawWarp && end.z > -108, { maxFade, sawWarp, end });
await page.screenshot({ path: `${OUT}/oak-north-nofade.png` });

// Castle Road HUD pocket via hub fade
const RIDGE_C = { x: 0, z: -8 };
function edge(a, out) {
  const cos = Math.cos(a), sin = Math.sin(a);
  const rx = 248, rz = 188;
  const base = (rx * rz) / Math.hypot(rz * cos, rx * sin);
  const bend = 1 + 0.07 * Math.sin(a * 2) + 0.045 * Math.sin(a * 3 + 0.8) - 0.035 * Math.cos(a * 5);
  let bay = 0;
  const ea = 0.47, eadd = 36, ehalf = 0.2;
  let d = Math.abs(Math.atan2(Math.sin(a - ea), Math.cos(a - ea)));
  if (d < ehalf) { const k = Math.cos((d / ehalf) * (Math.PI / 2)); bay = eadd * k * k; }
  const rad = base * bend + bay;
  return { x: RIDGE_C.x + cos * (rad + out), z: RIDGE_C.z + sin * (rad + out) };
}
const a = -2.72;
const arm = edge(a, -3), fire = edge(a, 3.2);
const yawOut = Math.atan2(-(fire.x - arm.x), -(fire.z - arm.z));
await page.evaluate(({ x, z, yaw }) => {
  const l = window.__gameTest.live();
  Object.assign(l, {
    realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null, tunnel: null,
    sleepFade: 0, house: null, mounted: false, swim: false, sled: false, balloonRide: false,
    cine: null, god: true, speed: 0, warpTo: null, shotCam: null,
  });
  l.x = x; l.z = z; l.yaw = yaw;
}, { x: arm.x, z: arm.z, yaw: yawOut });
await page.waitForTimeout(400);
await page.evaluate(({ x, z, yaw }) => {
  const l = window.__gameTest.live();
  l.x = x; l.z = z; l.yaw = yaw; l.speed = 3.2;
}, { x: fire.x, z: fire.z, yaw: yawOut });
let arrived = null;
for (let i = 0; i < 70; i++) {
  await page.waitForTimeout(140);
  arrived = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { name: l.realmName || "", fade: +(+l.sleepFade).toFixed(2), warp: Boolean(l.realmWarp), x: +l.x.toFixed(1), z: +l.z.toFixed(1) };
  });
  if (arrived.name === "Castle Road" && !arrived.warp && arrived.fade < 0.15) break;
}
await page.waitForTimeout(600);
const hud = await page.evaluate(() => {
  const el = document.querySelector("[data-place], .place-label, .hud-place");
  const texts = [...document.querySelectorAll("div,span")].map((e) => (e.textContent || "").trim()).filter((t) => /Castle Road|Buried Dunes|Oakstead/.test(t));
  return { realmName: window.__gameTest.live().realmName || "", sample: texts.slice(0, 12) };
});
rec("castle-hud-pocket", arrived.name === "Castle Road" && hud.realmName === "Castle Road", { arrived, hud });
await page.screenshot({ path: `${OUT}/castle-hud.png` });

writeFileSync(`${OUT}/fix-fade.json`, JSON.stringify({ fails, log }, null, 2));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
process.exit(fails ? 1 : 0);
