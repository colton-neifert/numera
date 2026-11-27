// Run 308: close-up Big Daddy poses + in-game flight using __controlsTest.setShot + CDP.
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const out = process.argv[2] || "screenshots/run308/daddy";
mkdirSync(out, { recursive: true });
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
page.on("pageerror", (e) => {
  const m = e.message;
  if (!m.includes("count")) console.log("PAGE", m.slice(0, 200));
});
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1000);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(
  () => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"),
  null,
  { timeout: 60000 },
);
await page.waitForTimeout(2500);

await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.day = 0.42;
  l.noBlink = true;
  l.paused = false;
  l.house = null;
  l.mounted = false;
  l.mountT = 0;
  l.sit = false;
  l.swim = false;
  l.speed = 0;
  l.yaw = 0;
  l.bigDaddy = true;
  l.cine = null;
  l.shotCam = null;
});
await page.waitForTimeout(800);

const cdp = await page.context().newCDPSession(page);
const shot = async (name) => {
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", fromSurface: true });
  writeFileSync(`${out}/${name}`, Buffer.from(data, "base64"));
  console.log(name);
};

const holdShot = async (ox, oy, oz, lookY, ms = 800) => {
  const info = await page.evaluate(async ({ ox, oy, oz, lookY, ms }) => {
    const l = window.__gameTest.live();
    l.speed = 0;
    l.bigDaddy = true;
    l.cine = null;
    const cam = { x: l.x + ox, y: l.y + oy, z: l.z + oz, lx: l.x, ly: l.y + lookY, lz: l.z };
    const stamp = () => {
      l.shotCam = { ...cam };
      window.__controlsTest?.setShot?.({ ...cam });
    };
    stamp();
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      stamp();
      await new Promise((r) => requestAnimationFrame(r));
    }
    const c = window.__controlsTest?.cam?.();
    return { hero: { x: l.x, y: l.y, z: l.z, daddy: l.bigDaddy }, want: cam, got: c };
  }, { ox, oy, oz, lookY, ms });
  console.log("cam", JSON.stringify(info));
};

// Front (hero faces -z, so stand on -z)
await holdShot(0, 1.0, -3.6, 0.45, 900);
await shot("pose-front.png");
// Three-quarter
await holdShot(2.5, 1.15, -2.6, 0.5, 900);
await shot("pose-q34.png");
// Side
await holdShot(3.4, 0.9, 0.2, 0.45, 900);
await shot("pose-side.png");

// In-game flight: drop shot cam, pull chase camera a little, short move
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.shotCam = null;
  window.__controlsTest?.setShot?.(null);
  window.__controlsTest?.setPull?.(8.2);
  l.bigDaddy = true;
  l.yaw = 0;
  l.speed = 0;
});
await page.keyboard.down("w");
await page.waitForTimeout(700);
await shot("flying.png");
await page.keyboard.up("w");
const probe = await page.evaluate(() => {
  const l = window.__gameTest.live();
  const c = window.__controlsTest?.cam?.();
  return { bigDaddy: l.bigDaddy, x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2), speed: +l.speed.toFixed(2), cam: c };
});
writeFileSync(`${out}/pose-probe.json`, JSON.stringify(probe, null, 2));
console.log("probe", JSON.stringify(probe));
await browser.close();
