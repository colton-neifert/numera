import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "fs";
const OUT = "screenshots/run177/fieldhub2";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const cases = [
  { id: "ne", a: 0.95, expectRealm: "waystone", expectNear: { x: 6800, z: 6784.3, r: 40 } },
  { id: "nw", a: 2.3, expectRealm: "oldroot", expectNear: { x: 2400, z: 2404, r: 30 } },
  { id: "se", a: -0.7, expectRealm: "market", expectNear: { x: 5400, z: 5276.5, r: 40 } },
  { id: "north", a: Math.PI / 2, expectRealm: "surface", expectNear: { x: -6, z: 263, r: 22 } },
];
const RIDGE_C = { x: 0, z: -8 };
function edge(a, out) {
  const c = Math.cos(a), s = Math.sin(a);
  const rx = 248, rz = 188;
  const base = (rx * rz) / Math.hypot(rz * c, rx * s);
  const bend = 1 + 0.07 * Math.sin(a * 2) + 0.045 * Math.sin(a * 3 + 0.8) - 0.035 * Math.cos(a * 5);
  let bay = 0;
  const ea = 0.47, eadd = 36, ehalf = 0.2;
  let d = Math.abs(Math.atan2(Math.sin(a - ea), Math.cos(a - ea)));
  if (d < ehalf) { const k = Math.cos((d / ehalf) * (Math.PI / 2)); bay = eadd * k * k; }
  const rad = base * bend + bay;
  return { x: RIDGE_C.x + c * (rad + out), z: RIDGE_C.z + s * (rad + out) };
}
const log = []; let fails = 0;
const rec = (n, ok, info) => { if (!ok) fails++; const line = (ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(info ?? {}); log.push(line); console.log(line); };

for (const c of cases) {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on("pageerror", (e) => console.log("ERR", c.id, e.message));
  try {
    await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now() + "&c=" + c.id, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(700);
    const skip = page.getByRole("button", { name: /skip/i }).first();
    if (await skip.count()) await skip.click({ force: true }).catch(() => {});
    await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
    await page.evaluate(() => window.__gameTest.boot());
    await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
    await page.waitForTimeout(1800);
    { const sp = edge(c.a, -22), lk = edge(c.a, -6);
      await page.evaluate(({ sp, lk }) => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: sp.x, z: sp.z }; l.shotCam = { x: sp.x, y: 11, z: sp.z, lx: lk.x, ly: 6, lz: lk.z }; }, { sp, lk });
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${OUT}/${c.id}-sign.png` });
      await page.evaluate(() => { window.__gameTest.live().shotCam = null; }); }
    const arm = edge(c.a, -3), fire = edge(c.a, 3.2);
    const yawOut = Math.atan2(-(fire.x - arm.x), -(fire.z - arm.z));
    await page.evaluate(({ x, z, yaw }) => {
      const l = window.__gameTest.live();
      Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null, tunnel: null, sleepFade: 0, house: null, mounted: false, swim: false, sled: false, balloonRide: false, cine: null, god: true, speed: 0, warpTo: null });
      l.x = x; l.z = z; l.yaw = yaw;
    }, { x: arm.x, z: arm.z, yaw: yawOut });
    await page.waitForTimeout(500);
    await page.evaluate(({ x, z, yaw }) => {
      const l = window.__gameTest.live();
      l.x = x; l.z = z; l.yaw = yaw; l.speed = 3.1;
    }, { x: fire.x, z: fire.z, yaw: yawOut });
    let end = null;
    for (let i = 0; i < 55; i++) {
      await page.waitForTimeout(150);
      end = await page.evaluate(() => {
        const l = window.__gameTest.live();
        return { realm: l.realm, name: l.realmName || "", fade: +(+l.sleepFade).toFixed(2), warp: Boolean(l.realmWarp), x: +l.x.toFixed(1), z: +l.z.toFixed(1) };
      });
      if (end.realm === c.expectRealm && !end.warp && end.fade < 0.2) break;
    }
    const nearOk = !c.expectNear || Math.hypot(end.x - c.expectNear.x, end.z - c.expectNear.z) < c.expectNear.r;
    rec(c.id + "-load", end.realm === c.expectRealm && nearOk, { ...end, nearOk });
    await page.screenshot({ path: `${OUT}/${c.id}-arrive.png` });
  } catch (e) {
    rec(c.id + "-load", false, { err: e.message });
  }
  await page.close();
}
writeFileSync(`${OUT}/result.json`, JSON.stringify({ fails, log }, null, 2));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
process.exit(fails ? 1 : 0);
