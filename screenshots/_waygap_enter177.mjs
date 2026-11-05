import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(1000);
const gap = await page.evaluate(async () => {
  const w = await import("/src/game/world3d/waystone.tsx?t=" + Date.now());
  return { GAP: w.GAP, GAP_OUT: w.GAP_OUT };
});

// Hubwalk-style: place just outside trigger, shove into trigger band with speed
// Trigger: out < 0.9 && out > -3, |side| < WAY_GAP_HALF(1.25)
// out = dot(pos-GAP, n); at GAP_OUT out≈0.5
const arm = { x: gap.GAP.x + gap.GAP.nx * 2.0, z: gap.GAP.z + gap.GAP.nz * 2.0 };
const fire = { x: gap.GAP.x + gap.GAP.nx * 0.2, z: gap.GAP.z + gap.GAP.nz * 0.2 }; // out≈0.2 inside trigger
const yawIn = Math.atan2(gap.GAP.nx, gap.GAP.nz); // face as waystone.tsx sets on enter

await page.evaluate(({ x, z, yaw }) => {
  const l = window.__gameTest.live();
  Object.assign(l, {
    realm: "surface", realmName: "", realmWarp: null, roomWarp: null, wallPath: null,
    sleepFade: 0, house: null, mounted: false, god: true, speed: 0, warpTo: null, shotCam: null,
  });
  l.x = x; l.z = z; l.yaw = yaw;
}, { x: arm.x, z: arm.z, yaw: yawIn });
await page.waitForTimeout(400);
await page.evaluate(({ x, z, yaw }) => {
  const l = window.__gameTest.live();
  l.x = x; l.z = z; l.yaw = yaw; l.speed = 3.2;
}, { x: fire.x, z: fire.z, yaw: yawIn });

let end = null;
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(140);
  end = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { realm: l.realm, name: l.realmName || "", fade: +(+l.sleepFade).toFixed(2), warp: Boolean(l.realmWarp), x: +l.x.toFixed(1), z: +l.z.toFixed(1) };
  });
  if (end.realm === "waystone" && !end.warp && end.fade < 0.15) break;
}
console.log(end.realm === "waystone" ? "PASS shove" : "FAIL shove", JSON.stringify(end));

// Keyboard from GAP_OUT with yaw = atan2(nx,nz) as game sets
await page.evaluate(({ x, z, yaw }) => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", realmName: "", realmWarp: null, sleepFade: 0, house: null, god: true, speed: 0 });
  l.warpTo = { x, z }; l.yaw = yaw; l.camYaw = yaw;
}, { x: gap.GAP_OUT.x, z: gap.GAP_OUT.z, yaw: yawIn });
await page.waitForTimeout(800);
await page.evaluate((yaw) => {
  clearInterval(window.__w);
  window.__w = setInterval(() => { const l = window.__gameTest.live(); l.yaw = yaw; l.camYaw = yaw; l.god = true; }, 30);
}, yawIn);
await page.keyboard.down("w");
let end2 = null;
for (let i = 0; i < 40; i++) {
  await page.waitForTimeout(120);
  end2 = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { realm: l.realm, name: l.realmName || "", x: +l.x.toFixed(1), z: +l.z.toFixed(1) };
  });
  if (end2.realm === "waystone") break;
}
await page.keyboard.up("w");
await page.evaluate(() => clearInterval(window.__w));
console.log(end2.realm === "waystone" ? "PASS key" : "FAIL key", JSON.stringify(end2));

await browser.close();
process.exit(end.realm === "waystone" || end2.realm === "waystone" ? 0 : 1);
