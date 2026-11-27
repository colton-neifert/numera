// One Big Daddy bike shot per fresh browser (CDP can freeze the 3D frame if you capture several times).
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const kind = process.argv[2] || "bike-q34";
const out = process.argv[3] || "screenshots/run315/bike";
mkdirSync(out, { recursive: true });

// yaw=0 faces -z (forward). Front of the bike/hero is toward -z.
const cams = {
  "bike-side": { ox: 3.8, oy: 0.85, oz: 0.3, ly: 0.5, hide: true, ride: false },
  "bike-q34": { ox: 2.4, oy: 1.05, oz: -2.6, ly: 0.5, hide: true, ride: false },
  "ride-front": { ox: 0.15, oy: 1.15, oz: -3.5, ly: 0.7, hide: true, ride: true },
  "ride-q34": { ox: 2.5, oy: 1.15, oz: -2.5, ly: 0.65, hide: true, ride: true },
  "ride-side": { ox: 3.8, oy: 1.0, oz: 0.3, ly: 0.6, hide: true, ride: true },
  menu: { menu: true, hide: false, ride: false },
  "night-beam": { ox: 2.0, oy: 0.95, oz: -3.2, ly: 0.4, hide: true, ride: true, night: true },
};

const spec = process.env.SPEC ? { ...cams["ride-side"], ...JSON.parse(process.env.SPEC) } : cams[kind];
if (!spec) throw new Error("unknown kind " + kind);

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/?quality=high", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(
  () => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"),
  null,
  { timeout: 60000 },
);
await page.waitForTimeout(5200);

if (spec.hide) {
  await page.addStyleTag({
    content: `.pointer-events-none, .pointer-events-auto, [data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }`,
  });
}

// Open east meadow (bare grass, well clear of Oakstead and the treehouse).
const AT = { x: 85, z: 70 };
await page.evaluate(({ ride, night, x, z }) => {
  const l = window.__gameTest.live();
  window.__bikeShotHold = false;
  l.day = night ? 16 / 24 : 4 / 24;
  l.noBlink = true;
  l.paused = false;
  l.house = null;
  l.sit = false;
  l.speed = 0;
  l.strafe = 0;
  l.yaw = 0;
  l.cine = null;
  l.warpTo = null;
  l.roomWarp = null;
  l.realmWarp = null;
  l.bigDaddy = false;
  l.x = x;
  l.z = z;
  l.bikeX = x;
  l.bikeZ = z;
  l.bikeYaw = 0;
  l.bikeCall = false;
  l.rideKind = ride ? "bike" : "";
  l.mounted = !!ride;
  l.mountPose = ride ? 1 : 0;
  l.horseLean = ride ? 0.08 : 0;
  window.__bikeShotHold = "settle";
  const tick = () => {
    if (window.__bikeShotHold !== "settle") return;
    const L = window.__gameTest.live();
    L.x = x;
    L.z = z;
    L.yaw = 0;
    L.speed = 0;
    L.house = null;
    L.cine = null;
    L.bikeX = x;
    L.bikeZ = z;
    requestAnimationFrame(tick);
  };
  tick();
}, { ...spec, ...AT });
await page.waitForTimeout(900);

if (process.env.WHEELIE) await page.evaluate(() => { window.__wheelie = true; });
await page.evaluate(({ ride, menu, ox, oy, oz, ly, x, z }) => {
  const l = window.__gameTest.live();
  const hy = l.y;
  const bikeX = x;
  const bikeZ = z;
  const heroX = ride ? x : x + 1.85;
  const heroZ = z;
  const cam = menu ? null : { x: bikeX + ox, y: hy + oy, z: bikeZ + oz, lx: bikeX, ly: hy + ly, lz: bikeZ };
  window.__bikeShotHold = true;
  const tick = () => {
    if (!window.__bikeShotHold) return;
    const L = window.__gameTest.live();
    L.x = heroX;
    L.z = heroZ;
    L.y = hy;
    L.yaw = 0;
    L.speed = 0;
    L.strafe = 0;
    L.bikeX = bikeX;
    L.bikeZ = bikeZ;
    L.bikeYaw = 0;
    L.cine = null;
    L.house = null;
    L.bigDaddy = false;
    L.rideKind = ride ? "bike" : "";
    L.mounted = !!ride;
    L.mountPose = ride ? 1 : 0;
    if (window.__wheelie) L.bikeWheelie = 0.9;
    if (cam) {
      L.shotCam = cam;
      window.__controlsTest?.setShot?.(cam);
    }
    requestAnimationFrame(tick);
  };
  tick();
}, { ...spec, ...AT });

if (spec.menu) {
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((el) => /menu/i.test(el.getAttribute("aria-label") || el.textContent || ""));
    b?.click();
  });
  await page.waitForTimeout(500);
} else {
  await page.waitForTimeout(800);
}

const cdp = await page.context().newCDPSession(page);
const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
writeFileSync(`${out}/${kind}.png`, Buffer.from(data, "base64"));
const probe = await page.evaluate(() => {
  const l = window.__gameTest.live();
  return {
    x: l.x,
    y: l.y,
    z: l.z,
    bikeX: l.bikeX,
    bikeZ: l.bikeZ,
    mounted: l.mounted,
    rideKind: l.rideKind,
    day: l.day,
    menu: Boolean(document.querySelector("[data-testid='menu-big-daddy']")),
    cam: window.__controlsTest?.cam?.(),
  };
});
await page.evaluate(() => { window.__bikeShotHold = false; });
console.log(kind, JSON.stringify(probe));
await browser.close();
