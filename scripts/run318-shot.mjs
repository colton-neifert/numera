// Generic one-shot: node scripts/run318-shot.mjs name '{"x":..,"z":..,"cam":{x,y,z,lx,ly,lz},"day":0.3,"night":false,"menu":false}'
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const name = process.argv[2];
const spec = JSON.parse(process.argv[3] || "{}");
mkdirSync("screenshots/run318", { recursive: true });
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on("pageerror", (e) => console.log("PAGEERR", e.message));
await p.goto("http://127.0.0.1:8080/?quality=high", { waitUntil: "domcontentloaded", timeout: 60000 });
await p.waitForTimeout(800);
const skip = p.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await p.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await p.waitForTimeout(4000);
if (spec.hideHud) await p.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, [data-act] { opacity: 0 !important; }` });
await p.evaluate((s) => {
  const l = window.__gameTest.live();
  l.house = null; l.paused = false; l.cine = null; l.warpTo = null; l.hint = "";
  if (s.day != null) l.day = s.day;
  window.__shotHold = true;
  const tick = () => {
    if (!window.__shotHold) return;
    const L = window.__gameTest.live();
    if (s.x != null) { L.x = s.x; L.z = s.z; L.speed = 0; }
    if (s.y != null) L.y = s.y;
    if (s.bike) { L.yaw = 0; L.bikeX = s.x; L.bikeZ = s.z; L.bikeYaw = 0; L.rideKind = 'bike'; L.mounted = true; L.mountPose = 1; L.bikeCall = false; L.horseLean = 0; if (s.wheelie) L.bikeWheelie = 0.9; }
    if (s.day != null) L.day = s.day;
    if (s.cam) { L.shotCam = s.cam; window.__controlsTest?.setShot?.(s.cam); }
    requestAnimationFrame(tick);
  };
  tick();
}, spec);
await p.waitForTimeout(spec.wait || 2500);
if (spec.menu) {
  await p.evaluate(() => { const bt = [...document.querySelectorAll("button")].find((el) => /menu/i.test(el.getAttribute("aria-label") || el.textContent || "")); bt?.click(); });
  await p.waitForTimeout(700);
}
const c = await p.context().newCDPSession(p);
const { data } = await c.send("Page.captureScreenshot", { format: "png", fromSurface: true });
writeFileSync(`screenshots/run318/${name}.png`, Buffer.from(data, "base64"));
console.log("ok", name, JSON.stringify(await p.evaluate(() => { const l = window.__gameTest.live(); return { x: l.x, y: l.y, z: l.z }; })));
await b.close();
