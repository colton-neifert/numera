import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = process.argv[2] || "screenshots/run211";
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
await page.evaluate(() => {
  try { window.__gameTest.set({ hasHorse: true, horseName: "Clover" }); } catch {}
});
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(3500);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

const T = { x: -40, z: -24 };
const shots = [
  // from the Field just north of the village, looking at the tower in the middle
  { n: "tower-from-start", hour: 17.5, x: 8, z: -72, cx: 18, cy: 9, cz: -96, lx: T.x, ly: 28, lz: T.z },
  // wide mid-Field, east of the road, looking west at the tower
  { n: "tower-wide", hour: 17.5, x: 36, z: -36, cx: 58, cy: 8, cz: -58, lx: T.x, ly: 26, lz: T.z },
  // near the base
  { n: "tower-near", hour: 17.5, x: -22, z: -48, cx: -10, cy: 8, cz: -62, lx: T.x, ly: 24, lz: T.z },
  // buried mound, west cache, close
  { n: "mound-close", hour: 17.5, x: -128, z: -41, cx: -124, cy: 1.6, cz: -47, lx: -128, ly: 0.85, lz: -36 },
  // flower heads up close, east of the road (still a carpet seed)
  { n: "flowers-close", hour: 17.5, x: 48, z: -40, cx: 52, cy: 2.4, cz: -50, lx: 48, ly: 0.45, lz: -34 },
  // Clover, golden tan, just north of the village
  { n: "clover-coat", hour: 17.5, x: 50, z: -50, cx: 58, cy: 2.6, cz: -62, lx: 44, ly: 1.25, lz: -44, horse: true },
];

for (const s of shots) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const day = (((s.hour - 6) % 24) + 24) % 24 / 24;
    Object.assign(l, { x: s.x, z: s.z, speed: 0, day, lock: null, hint: "", house: null, yaw: 0, mounted: false });
    l.warpTo = { x: s.x, z: s.z };
    if (s.horse) {
      l.horseX = s.lx;
      l.horseZ = s.lz;
      l.horseYaw = 0.95;
      l.horseLeft = { x: s.lx, z: s.lz };
    }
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
    return { x: l.x, z: l.z, y: l.y, day: l.day };
  });
  console.log(s.n, JSON.stringify(info));
}

// Hub Find Pip panel with the red scarf chip
await page.evaluate(() => {
  document.querySelectorAll("style").forEach((el) => {
    if (el.textContent && el.textContent.includes("opacity: 0")) el.remove();
  });
});
await page.evaluate(() => {
  window.__gameTest.store().goHub();
  window.__gameTest.set({
    quests: { ...window.__gameTest.get().quests, rp_crater: 1, rp_marsh: 1, rp_cavern: 1 },
  });
});
await page.waitForTimeout(2000);
await page.screenshot({ path: `${out}/hub-scarf.png` });
console.log("hub-scarf");

await browser.close();
console.log("done", out);
