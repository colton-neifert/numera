import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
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

// Warp into solid ring mid (previous softlock) — should push out on step
await page.evaluate(() => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, roomWarp: null, sleepFade: 0, house: null, god: true, speed: 0 });
  l.warpTo = { x: -21.78, z: 22 };
});
await page.waitForTimeout(800);
const before = await page.evaluate(() => { const l = window.__gameTest.live(); return { x:+l.x.toFixed(2), z:+l.z.toFixed(2) }; });
await page.evaluate(() => {
  clearInterval(window.__w);
  window.__w = setInterval(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.god = true; }, 30);
});
await page.keyboard.down("w");
await page.waitForTimeout(1500);
await page.keyboard.up("w");
await page.evaluate(() => clearInterval(window.__w));
const after = await page.evaluate(async () => {
  const l = window.__gameTest.live();
  const f = await import("/src/game/world3d/field.ts?t="+Date.now());
  const d = f.castleFieldD(l.x, l.z);
  const R = f.CASTLE_FIELD.r;
  return { x:+l.x.toFixed(2), z:+l.z.toFixed(2), d:+d.toFixed(2), inBand: d > R+1.9 && d < R+12.4 };
});
const moved = Math.hypot(after.x - before.x, after.z - before.z);
rec("ring-unstuck", moved > 1.0 && !after.inBand, { before, after, moved: +moved.toFixed(2) });

// Waystone enter: warp to GAP_OUT (already in trigger out≈0.5) and wait
const gap = await page.evaluate(async () => {
  const w = await import("/src/game/world3d/waystone.tsx?t="+Date.now());
  return w.GAP_OUT;
});
await page.evaluate(({ x, z }) => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, roomWarp: null, sleepFade: 0, house: null, mounted: false, god: true, speed: 0.8 });
  l.x = x; l.z = z; l.warpTo = null;
}, gap);
let end = null;
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(100);
  end = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { realm: l.realm, name: l.realmName || "", x:+l.x.toFixed(1), z:+l.z.toFixed(1) };
  });
  if (end.realm === "waystone") break;
}
rec("waygap-at-mouth", end.realm === "waystone", end);

// Castle road still walkable (regression)
await page.evaluate(() => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmName: "Castle Road", realmWarp: null, sleepFade: 0, house: null, god: true });
  l.warpTo = { x: 0, z: 42 };
});
await page.waitForTimeout(800);
await page.evaluate(() => {
  clearInterval(window.__w);
  window.__w = setInterval(() => { const l = window.__gameTest.live(); l.yaw = Math.PI; l.camYaw = Math.PI; l.god = true; }, 30);
});
await page.keyboard.down("w"); await page.waitForTimeout(1200); await page.keyboard.up("w");
const n = await page.evaluate(() => { const l = window.__gameTest.live(); return { z:+l.z.toFixed(2) }; });
await page.evaluate(() => {
  clearInterval(window.__w);
  window.__w = setInterval(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.god = true; }, 30);
});
await page.keyboard.down("w"); await page.waitForTimeout(1200); await page.keyboard.up("w");
await page.evaluate(() => clearInterval(window.__w));
const s = await page.evaluate(() => { const l = window.__gameTest.live(); return { z:+l.z.toFixed(2) }; });
rec("castle-road-walk", Math.abs(n.z - s.z) > 1.5, { n, s });

console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
process.exit(fails ? 1 : 0);
