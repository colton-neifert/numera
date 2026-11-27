// One Big Daddy shot per fresh browser (CDP was returning a stale 3D frame if we captured several times).
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const kind = process.argv[2] || "pose-front";
const out = process.argv[3] || "screenshots/run308/daddy";
mkdirSync(out, { recursive: true });

const cams = {
  "pose-front": { ox: 0, oy: 1.05, oz: 3.7, ly: 0.5, hide: true },
  "pose-q34": { ox: 2.6, oy: 1.15, oz: 2.5, ly: 0.5, hide: true },
  "pose-side": { ox: 3.5, oy: 0.95, oz: 0.15, ly: 0.45, hide: true },
  flying: { fly: true, hide: false },
};

const spec = cams[kind];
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
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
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
await page.waitForTimeout(2800);
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.day = 0.42;
  l.noBlink = true;
  l.paused = false;
  l.house = null;
  l.mounted = false;
  l.sit = false;
  l.speed = 0;
  l.yaw = 0;
  l.cine = null;
  l.bigDaddy = true;
});
await page.waitForTimeout(600);

if (spec.hide) {
  await page.addStyleTag({
    content: `.pointer-events-none, .pointer-events-auto, [data-act], .oot-hearts, .oot-magic { opacity: 0 !important; }`,
  });
}

if (spec.fly) {
  await page.evaluate(() => {
    const l = window.__gameTest.live();
    l.shotCam = null;
    l.bigDaddy = true;
    l.yaw = 0;
    window.__controlsTest?.setPull?.(7.4);
  });
  await page.waitForTimeout(400);
  await page.keyboard.down("w");
  await page.waitForTimeout(400);
} else {
  await page.evaluate(async ({ ox, oy, oz, ly }) => {
    const l = window.__gameTest.live();
    l.speed = 0;
    l.bigDaddy = true;
    const cam = { x: l.x + ox, y: l.y + oy, z: l.z + oz, lx: l.x, ly: l.y + ly, lz: l.z };
    const t0 = performance.now();
    while (performance.now() - t0 < 700) {
      l.shotCam = cam;
      window.__controlsTest?.setShot?.(cam);
      await new Promise((r) => requestAnimationFrame(r));
    }
  }, spec);
}

const cdp = await page.context().newCDPSession(page);
const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
writeFileSync(`${out}/${kind}.png`, Buffer.from(data, "base64"));
const probe = await page.evaluate(() => {
  const l = window.__gameTest.live();
  return { kind: document.title, daddy: l.bigDaddy, x: l.x, y: l.y, z: l.z, cam: window.__controlsTest?.cam?.() };
});
if (spec.fly) await page.keyboard.up("w").catch(() => {});
console.log(kind, JSON.stringify(probe));
await browser.close();
