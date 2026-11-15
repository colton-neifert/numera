import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run213";
mkdirSync(out, { recursive: true });
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 280)));

await page.goto("http://127.0.0.1:8080/?gfx=low&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.evaluate(() => {
  try { window.__gameTest.set({ hasHorse: true, horseName: "Clover" }); } catch {}
});
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(3500);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

const T = { x: -40, z: -24 };
const shots = [
  { n: "tower-from-start", hour: 17.6, x: 8, z: -72, cx: 18, cy: 9, cz: -96, lx: T.x, ly: 26, lz: T.z },
  { n: "tower-near", hour: 17.6, x: -16, z: -52, cx: 2, cy: 7, cz: -70, lx: T.x, ly: 22, lz: T.z },
  { n: "tower-base", hour: 17.6, x: -32, z: -44, cx: -28, cy: 3.2, cz: -50, lx: T.x, ly: 10, lz: T.z },
  { n: "tower-sunset", hour: 18.7, x: -16, z: -52, cx: 2, cy: 7, cz: -70, lx: T.x, ly: 22, lz: T.z },
  { n: "maple", hour: 17.6, x: 50, z: -80, cx: 62, cy: 1.8, cz: -82, lx: 54, ly: 1.4, lz: -72 },
  { n: "ranch-sign", hour: 17.6, x: 50, z: -78, cx: 56, cy: 1.7, cz: -80, lx: 51.8, ly: 1.55, lz: -73.6 },
  { n: "race-gates", hour: 17.6, x: 64, z: -70, cx: 78, cy: 4.2, cz: -88, lx: 68, ly: 1.6, lz: -64 },
  { n: "jump", hour: 17.6, x: 68, z: -80, cx: 78, cy: 2.4, cz: -88, lx: 68, ly: 1.8, lz: -76, horse: true, jump: true },
];

for (const s of shots) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const day = (((s.hour - 6) % 24) + 24) % 24 / 24;
    Object.assign(l, { x: s.x, z: s.z, speed: 0, day, lock: null, hint: "", house: null, yaw: 0, mounted: false, horseJump: false });
    l.warpTo = { x: s.x, z: s.z };
    if (s.horse || s.jump) {
      const hx = s.jump ? 68 : s.lx;
      const hz = s.jump ? -76 : s.lz;
      l.horseX = hx;
      l.horseZ = hz;
      l.horseYaw = 0.2;
      l.horseLeft = { x: hx, z: hz };
      if (s.jump) {
        l.mounted = true;
        l.x = hx;
        l.z = hz;
        l.horseJump = true;
      }
    }
  }, s);
  await page.waitForTimeout(2800);
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const g = window.__groundAt?.(s.cx, s.cz) ?? 0;
    const lg = window.__groundAt?.(s.lx, s.lz) ?? 0;
    const day = (((s.hour - 6) % 24) + 24) % 24 / 24;
    l.day = day;
    const ly = s.jump ? lg + 2.4 : lg + s.ly;
    l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly, lz: s.lz };
    if (s.jump) {
      l.mounted = true;
      l.x = 68;
      l.z = -76;
      l.y = lg + 1.6;
      l.horseX = 68;
      l.horseZ = -76;
      l.horseJump = true;
    }
  }, s);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 90 });
  const info = await page.evaluate(() => {
    const l = window.__gameTest.live();
    return { x: l.x, z: l.z, y: l.y, day: l.day };
  });
  console.log(s.n, JSON.stringify(info));
}

await page.evaluate(() => {
  document.querySelectorAll("style").forEach((el) => {
    if (el.textContent && el.textContent.includes("opacity: 0")) el.remove();
  });
});
const shown = await page.evaluate(() => {
  const l = window.__gameTest.live();
  const day = (((17.6 - 6) % 24) + 24) % 24 / 24;
  Object.assign(l, { x: 62, z: -68, speed: 0, day, lock: null, house: null, mounted: true, hint: "" });
  l.warpTo = { x: 62, z: -68 };
  const g = window.__groundAt?.(70, -82) ?? 0;
  l.shotCam = { x: 70, y: g + 3.2, z: -82, lx: 62, ly: g + 1.4, lz: -68 };
  if (!window.__mapleRace) return { ok: false };
  window.__mapleRace.results("clock-win");
  return { ok: true, banner: l.banner, state: window.__mapleRace.state()?.say };
});
console.log("results hook", JSON.stringify(shown));
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/results.jpg`, type: "jpeg", quality: 90 });

await browser.close();
console.log("done", out);
