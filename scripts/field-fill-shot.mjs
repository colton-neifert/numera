import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run210";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 240)));

await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(3500);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

const shots = [
  // wide carpets + gold grade looking north across mid Field
  { n: "carpets-wide", hour: 17.5, x: 50, z: -40, cx: 55, cy: 12, cz: -72, lx: 40, ly: 1.2, lz: 16 },
  // close heads, several colors
  { n: "carpets-close", hour: 17.5, x: 48, z: -40, cx: 52, cy: 2.6, cz: -52, lx: 48, ly: 0.5, lz: -34 },
  // second carpet area west-ish
  { n: "carpets-west", hour: 17.5, x: -80, z: -40, cx: -70, cy: 8, cz: -62, lx: -100, ly: 1, lz: -20 },
  // larger east deer + rabbits
  { n: "deer-east", hour: 17.5, x: 108, z: -22, cx: 100, cy: 3.8, cz: -42, lx: 113, ly: 1.5, lz: -8 },
  { n: "deer-west", hour: 17.5, x: -118, z: -30, cx: -108, cy: 3.8, cz: -50, lx: -118, ly: 1.5, lz: -22 },
  // Orrin in the open
  { n: "orrin", hour: 17.5, x: 122, z: 2, cx: 116, cy: 2.8, cz: -10, lx: 128, ly: 1.5, lz: 8 },
  // Orrin with the Far Tower beyond
  { n: "orrin-tower", hour: 17.5, x: 122, z: 0, cx: 116, cy: 5, cz: -22, lx: 155, ly: 20, lz: 100 },
  // Far Tower silhouette from mid Field, looking NE
  { n: "tower-horizon", hour: 17.5, x: 40, z: -20, cx: 18, cy: 11, cz: -52, lx: 164, ly: 36, lz: 154 },
  // closer tower read of silhouette + aura
  { n: "tower-near", hour: 17.5, x: 128, z: 96, cx: 118, cy: 9, cz: 78, lx: 164, ly: 36, lz: 154 },
  // buried cache mound
  { n: "cache-east", hour: 17.5, x: 140, z: -44, cx: 137, cy: 2.2, cz: -52, lx: 142, ly: 0.45, lz: -38 },
  // sunset with tower on the horizon
  { n: "field-sunset", hour: 18.7, x: 40, z: -30, cx: 24, cy: 12, cz: -58, lx: 164, ly: 36, lz: 154 },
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
    return { x: l.x, z: l.z, day: l.day, y: l.y, err: l.err ?? null };
  });
  console.log(s.n, JSON.stringify(info));
}

await browser.close();
console.log("done", out);
