// Run 309: one Big Daddy pose shot per fresh browser (front / 3/4 / side / close-ups / in-game flying).
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const kind = process.argv[2] || "pose-front";
const macroOff = process.argv[4] ? JSON.parse(process.argv[4]) : null;
const out = process.argv[3] || "screenshots/run309";
mkdirSync(out, { recursive: true });

const cams = {
  "close-front": { ox: 0, oy: 1.45, oz: 1.75, ly: 0.95, hide: true },
  "close-q34": { ox: 1.25, oy: 1.5, oz: 1.35, ly: 0.95, hide: true },
  "close-side": { ox: 1.9, oy: 1.2, oz: 0.15, ly: 0.95, hide: true },
  "macro": { macro: true, hide: true },
  "hands": { ox: 0.35, oy: 1.45, oz: 0.95, ly: 0.9, hide: true },
  "pose-front": { ox: 0, oy: 1.05, oz: 3.7, ly: 0.5, hide: true },
  "pose-q34": { ox: 2.6, oy: 1.15, oz: 2.5, ly: 0.5, hide: true },
  "pose-side": { ox: 3.5, oy: 0.95, oz: 0.15, ly: 0.45, hide: true },
  flying: { fly: true, hide: true },
  "game-front": { ox: 0.8, oy: 3.0, oz: 6.6, ly: 0.9, hide: true },
  "game-q34": { ox: 4.9, oy: 3.0, oz: 4.9, ly: 0.9, hide: true },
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
if (macroOff) await page.evaluate((o) => { window.__macro = o; }, macroOff);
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
  await page.evaluate(async ({ ox, oy, oz, ly, macro }) => {
    const l = window.__gameTest.live();
    l.speed = 0;
    l.bigDaddy = true;
    let cam = { x: l.x + ox, y: l.y + oy, z: l.z + oz, lx: l.x, ly: l.y + ly, lz: l.z };
    if (macro) {
      const h = window.__three.scene.getObjectByName("nhHand0");
      const p = h.getWorldPosition(h.position.clone());
      const o = (window.__macro || [0.1, 0.16, 0.26]); cam = { x: p.x + o[0], y: p.y + o[1], z: p.z + o[2], lx: p.x, ly: p.y - 0.05, lz: p.z };
    }
    const t0 = performance.now();
    while (performance.now() - t0 < 700) {
      l.shotCam = cam;
      window.__controlsTest?.setShot?.(cam);
      await new Promise((r) => requestAnimationFrame(r));
    }
  }, { macro: false, ...spec });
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
