// Castle ret off the main road: after hub visit, road traffic must not auto-return; offset disk must.
import { chromium } from "playwright";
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
let fails = 0;
const rec = (n, ok, info) => { if (!ok) fails++; console.log((ok?"PASS ":"FAIL ")+n+" "+JSON.stringify(info??{})); };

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

// Arm via real hub walk-fade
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
rec("hub-arrive", arrived.name === "Castle Road" && Math.hypot(arrived.x, arrived.z - 42) < 20, arrived);

// Walk main road south from landing toward Oakstead — must NOT auto-return
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.warpTo = { x: 0, z: 50 }; l.god = true; l.speed = 0; l.realmWarp = null; l.sleepFade = 0;
});
await page.waitForTimeout(800);
await page.evaluate(() => {
  clearInterval(window.__w);
  window.__w = setInterval(() => {
    const l = window.__gameTest.live();
    l.yaw = 0; l.camYaw = 0; l.god = true; // face -z (south toward village)
  }, 30);
});
await page.keyboard.down("w");
let roadFade = false;
for (let i = 0; i < 45; i++) {
  await page.waitForTimeout(100);
  const s = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { z: +l.z.toFixed(1), fade: +(+l.sleepFade).toFixed(2), name: l.realmName || "", warp: Boolean(l.realmWarp) };
  });
  if (s.fade > 0.2 || s.name === "Numeria Field" || s.warp) { roadFade = true; break; }
  if (s.z < 5) break;
}
await page.keyboard.up("w");
await page.evaluate(() => clearInterval(window.__w));
rec("road-no-auto-return", !roadFade, { roadFade });

// Step onto offset ret (16,40)
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.warpTo = { x: 16, z: 40 }; l.god = true; l.speed = 0; l.realmWarp = null; l.sleepFade = 0;
});
await page.waitForTimeout(500);
let back = null;
for (let i = 0; i < 55; i++) {
  await page.waitForTimeout(140);
  back = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { name: l.realmName || "", fade: +(+l.sleepFade).toFixed(2), warp: Boolean(l.realmWarp), x: +l.x.toFixed(1), z: +l.z.toFixed(1), lastExit: l.lastExit };
  });
  if ((back.name === "Numeria Field" || back.name === "") && !back.warp && back.fade < 0.15 && back.lastExit?.id === "castle") break;
}
rec("offset-ret-works", back.lastExit?.id === "castle" && (back.name === "Numeria Field" || back.name === ""), back);

console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
process.exit(fails ? 1 : 0);
