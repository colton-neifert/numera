import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "fs";
const OUT = "screenshots/run177/fieldhub4";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const c = { id: "lake", a: 1.35, expectName: "Far Pond", expectNear: { x: -248, z: 265, r: 35 } };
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
const log = []; let fails = 0;
const rec = (n, ok, info) => { if (!ok) fails++; const line = (ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(info ?? {}); log.push(line); console.log(line); };

const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 160)));
await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(700);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2000);

const count = await page.evaluate(async () => {
  const m = await import("/src/game/world3d/fieldHub.ts?t=" + Date.now());
  return { n: m.HUB_EXITS.length, ids: m.HUB_EXITS.map((e) => e.id), hasLake: m.HUB_EXIT_IDS.has("lake") };
});
rec("hub-count", count.n === 10 && count.hasLake, count);

{
  const sp = edge(c.a, -22), lk = edge(c.a, -6);
  await page.evaluate(({ sp, lk }) => {
    const l = window.__gameTest.live();
    Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, sleepFade: 0, house: null, god: true });
    l.warpTo = { x: sp.x, z: sp.z };
    l.shotCam = { x: sp.x, y: 11, z: sp.z, lx: lk.x, ly: 6, lz: lk.z };
  }, { sp, lk });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${OUT}/lake-sign.png` });
  await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
}

const arm = edge(c.a, -3), fire = edge(c.a, 3.2);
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
await page.waitForTimeout(500);
await page.evaluate(({ x, z, yaw }) => {
  const l = window.__gameTest.live();
  l.x = x; l.z = z; l.yaw = yaw; l.speed = 3.2;
}, { x: fire.x, z: fire.z, yaw: yawOut });

let end = null; let sawFade = false; let sawWarp = false;
for (let i = 0; i < 70; i++) {
  await page.waitForTimeout(140);
  end = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { realm: l.realm, name: l.realmName || "", fade: +(+l.sleepFade).toFixed(2), warp: Boolean(l.realmWarp), x: +l.x.toFixed(1), z: +l.z.toFixed(1), lastExit: l.lastExit };
  });
  if (end.fade > 0.2) sawFade = true;
  if (end.warp) sawWarp = true;
  if (end.name === c.expectName && !end.warp && end.fade < 0.15) break;
}
const nearOk = Math.hypot(end.x - c.expectNear.x, end.z - c.expectNear.z) < c.expectNear.r;
rec("lake-walk", end.name === c.expectName && end.realm === "surface" && nearOk, { ...end, nearOk, sawFade, sawWarp });
await page.screenshot({ path: `${OUT}/lake-arrive.png` });

await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = -248; l.z = 310 - 55; l.yaw = Math.PI; l.speed = 0;
});
await page.waitForTimeout(400);
let back = null;
for (let i = 0; i < 50; i++) {
  await page.waitForTimeout(140);
  back = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { name: l.realmName || "", fade: +(+l.sleepFade).toFixed(2), warp: Boolean(l.realmWarp), x: +l.x.toFixed(1), z: +l.z.toFixed(1), lastExit: l.lastExit };
  });
  if ((back.name === "Numeria Field" || back.name === "") && !back.warp && back.fade < 0.15 && back.lastExit?.id === "lake") break;
}
const home = edge(c.a, -7.5);
const backOk = back.lastExit?.id === "lake" && Math.hypot(back.x - home.x, back.z - home.z) < 25;
rec("lake-return", backOk, { ...back, home });
await page.screenshot({ path: `${OUT}/lake-return.png` });

writeFileSync(`${OUT}/result.json`, JSON.stringify({ fails, log }, null, 2));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
process.exit(fails ? 1 : 0);
