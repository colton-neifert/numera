import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run209/field";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 240)));

await page.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(3000);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

const shots = [
  // late afternoon gold (daytime grade)
  { n: "field-gold", hour: 17.5, x: 70, z: -36, cx: 72, cy: 8, cz: -58, lx: 40, ly: 3, lz: 8 },
  { n: "flowers", hour: 17.5, x: 48, z: -40, cx: 52, cy: 2.4, cz: -48, lx: 48, ly: 0.6, lz: -40 },
  { n: "deer-rabbits", hour: 17.5, x: 108, z: -22, cx: 108, cy: 3.2, cz: -36, lx: 112, ly: 1.0, lz: -8 },
  { n: "cora", hour: 17.5, x: -62, z: -22, cx: -58, cy: 2.4, cz: -30, lx: -62, ly: 1.4, lz: -18 },
  { n: "kettle", hour: 17.5, x: 86, z: -100, cx: 90, cy: 2.6, cz: -108, lx: 86, ly: 1.5, lz: -96 },
  { n: "west-deer", hour: 17.5, x: -118, z: -30, cx: -114, cy: 3.2, cz: -42, lx: -118, ly: 1.0, lz: -22 },
  // true sunset band
  { n: "field-sunset", hour: 18.7, x: 70, z: -36, cx: 72, cy: 8, cz: -58, lx: 40, ly: 3, lz: 8 },
];

for (const s of shots) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const day = (((s.hour - 6) % 24) + 24) % 24 / 24;
    Object.assign(l, { x: s.x, z: s.z, speed: 0, day, lock: null, hint: "", house: null, yaw: 0 });
    l.warpTo = { x: s.x, z: s.z };
  }, s);
  await page.waitForTimeout(2800);
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const g = window.__groundAt?.(s.cx, s.cz) ?? 0;
    const lg = window.__groundAt?.(s.lx, s.lz) ?? 0;
    const day = (((s.hour - 6) % 24) + 24) % 24 / 24;
    l.day = day;
    l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly: lg + s.ly, lz: s.lz };
  }, s);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  const info = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { x: l.x, z: l.z, day: l.day, y: l.y };
  });
  console.log(s.n, JSON.stringify(info));
}

await browser.close();
console.log("done", out);
