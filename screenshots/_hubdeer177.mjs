import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "fs";
const OUT = "screenshots/run177/fieldhub3";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const cases = [
  { id: "deer", expectName: "Hush Wood", near: { x: -168, z: -228, r: 20 } },
  { id: "secret", expectName: "Hidden Hamlet", near: { x: -146, z: -230, r: 20 } },
];
const log = []; let fails = 0;
const rec = (n, ok, info) => { if (!ok) fails++; const line = (ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(info ?? {}); log.push(line); console.log(line); };

for (const c of cases) {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  try {
    await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now() + "&c=" + c.id, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(700);
    const skip = page.getByRole("button", { name: /skip/i }).first();
    if (await skip.count()) await skip.click({ force: true }).catch(() => {});
    await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
    await page.evaluate(() => window.__gameTest.boot());
    await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
    await page.waitForTimeout(2000);
    // Call the hub exit start() directly via live module path: trigger by importing fieldHub
    await page.evaluate(async (id) => {
      const l = window.__gameTest.live();
      Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null, tunnel: null, sleepFade: 0, house: null, mounted: false, swim: false, sled: false, balloonRide: false, cine: null, god: true, speed: 0 });
      // dynamic import of fieldHub
      const mods = performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes("fieldHub"));
      const url = mods.pop() || "/src/game/world3d/fieldHub.ts";
      const m = await import(url);
      const e = m.HUB_EXITS.find((x) => x.id === id);
      if (!e) throw new Error("no exit " + id);
      e.start();
    }, c.id);
    let end = null;
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(120);
      end = await page.evaluate(() => {
        const l = window.__gameTest.live();
        return { realm: l.realm, name: l.realmName || "", fade: +(+l.sleepFade).toFixed(2), warp: Boolean(l.realmWarp), x: +l.x.toFixed(1), z: +l.z.toFixed(1), lastExit: l.lastExit };
      });
      if (end.name === c.expectName && !end.warp && end.fade < 0.15) break;
    }
    const nearOk = Math.hypot(end.x - c.near.x, end.z - c.near.z) < c.near.r;
    rec(c.id + "-load", end.name === c.expectName && nearOk && end.realm === "surface", { ...end, nearOk });
    await page.screenshot({ path: `${OUT}/${c.id}-arrive.png` });
    // sign shot from field side
    const a = c.id === "deer" ? -2.05 : -2.35;
    await page.evaluate(({ a }) => {
      const l = window.__gameTest.live();
      // rough field-side of cut
      const RIDGE_C = { x: 0, z: -8 };
      const cos = Math.cos(a), sin = Math.sin(a);
      const rx = 248, rz = 188;
      const base = (rx * rz) / Math.hypot(rz * cos, rx * sin);
      const bend = 1 + 0.07 * Math.sin(a * 2) + 0.045 * Math.sin(a * 3 + 0.8) - 0.035 * Math.cos(a * 5);
      const rad = base * bend;
      const sp = { x: RIDGE_C.x + cos * (rad - 22), z: RIDGE_C.z + sin * (rad - 22) };
      const lk = { x: RIDGE_C.x + cos * (rad - 6), z: RIDGE_C.z + sin * (rad - 6) };
      l.realm = "surface"; l.realmName = ""; l.realmWarp = null; l.sleepFade = 0;
      l.warpTo = { x: sp.x, z: sp.z };
      l.shotCam = { x: sp.x, y: 11, z: sp.z, lx: lk.x, ly: 6, lz: lk.z };
    }, { a });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${OUT}/${c.id}-sign.png` });
  } catch (e) {
    rec(c.id + "-load", false, { err: String(e).slice(0, 200) });
  }
  await page.close();
}
writeFileSync(`${OUT}/result.json`, JSON.stringify({ fails, log }, null, 2));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
process.exit(fails ? 1 : 0);
