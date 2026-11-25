// Run 301: field boulder stone, moss, blue flower, cliff lip (day + night).
// node scripts/run301-field-shot.mjs
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = "screenshots/run301";
mkdirSync(out, { recursive: true });

const shots = [
  // Same framing as run299 so the parent can compare.
  { n: "day_boulder", day: 0.29, cx: 59.2, cz: -11.4, cy: 1.55, lx: 62.4, lz: -8.6, ly: 0.85 },
  // Tighter, a little lower, so cracks and the seated base are readable.
  { n: "day_boulder_close", day: 0.29, cx: 60.4, cz: -10.5, cy: 1.05, lx: 62.4, lz: -8.6, ly: 0.7 },
  { n: "night_boulder", day: 0.75, cx: 59.2, cz: -11.4, cy: 1.55, lx: 62.4, lz: -8.6, ly: 0.85 },
  { n: "night_boulder_close", day: 0.75, cx: 60.4, cz: -10.5, cy: 1.05, lx: 62.4, lz: -8.6, ly: 0.7 },
];

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/?quality=high&enemies=0&island=0", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(2000);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(1600);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

for (const s of shots) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    Object.assign(l, { x: s.cx, z: s.cz, yaw: 0.6, speed: 0, day: s.day, lock: null, hint: "", house: null });
    l.warpTo = { x: s.cx, z: s.cz };
  }, s);
  await page.waitForTimeout(1400);
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const g = window.__groundAt?.(s.cx, s.cz) ?? 0;
    const gy = window.__groundAt?.(s.lx, s.lz) ?? g;
    l.x = s.cx;
    l.z = s.cz;
    l.day = s.day;
    l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly: gy + s.ly, lz: s.lz };
  }, s);
  await page.waitForTimeout(2000);
  const path = `${out}/${s.n}.jpg`;
  await page.screenshot({ path, type: "jpeg", quality: 90, timeout: 60000, animations: "disabled" });
  console.log(path);
}

// Pin a close-up on the blue field flower that sits at the bottom-right of the boulder shots.
{
  await page.evaluate(() => {
    const l = window.__gameTest.live();
    Object.assign(l, { x: 60, z: -12, yaw: 0.6, speed: 0, day: 0.29, lock: null, hint: "", house: null });
    l.warpTo = { x: 60, z: -12 };
  });
  await page.waitForTimeout(1400);
  const hit = await page.evaluate(() => {
    const scene = window.__scene;
    if (!scene) return null;
    const camX = 59.2, camZ = -11.4, bx = 62.4, bz = -8.6;
    const hits = [];
    scene.traverse((o) => {
      if (!o?.isInstancedMesh || !o.instanceMatrix) return;
      const n = o.count ?? 0;
      const arr = o.instanceMatrix.array;
      const cols = o.instanceColor?.array;
      const mw = o.matrixWorld.elements;
      for (let i = 0; i < n; i++) {
        const lx = arr[i * 16 + 12], ly = arr[i * 16 + 13], lz = arr[i * 16 + 14];
        const x = mw[0] * lx + mw[4] * ly + mw[8] * lz + mw[12];
        const y = mw[1] * lx + mw[5] * ly + mw[9] * lz + mw[13];
        const z = mw[2] * lx + mw[6] * ly + mw[10] * lz + mw[14];
        const db = Math.hypot(x - bx, z - bz);
        if (db > 8) continue;
        let r = 1, g = 1, b = 1;
        if (cols) { r = cols[i * 3]; g = cols[i * 3 + 1]; b = cols[i * 3 + 2]; }
        const isBlue = b > 0.45 && b > r * 0.9 && b > g * 0.85;
        if (!isBlue) continue;
        const dc = Math.hypot(x - camX, z - camZ);
        hits.push({ x, y, z, db, dc, r, g, b, name: o.name || o.parent?.name || "" });
      }
    });
    hits.sort((a, b) => a.dc - b.dc);
    const f = hits[0];
    if (!f) return { ok: false, n: 0, sample: hits.slice(0, 5) };
    return { ok: true, ...f, n: hits.length, sample: hits.slice(0, 5) };
  });
  console.log("blueFlower", JSON.stringify(hit));
  if (hit && hit.ok) {
    for (const [n, day] of [["day_flower", 0.29], ["night_flower", 0.75]]) {
      await page.evaluate((s) => {
        const l = window.__gameTest.live();
        const g = window.__groundAt?.(s.x, s.z) ?? 0;
        l.day = s.day;
        l.x = s.x;
        l.z = s.z;
        l.shotCam = { x: s.x - 0.35, y: g + 0.32, z: s.z - 0.45, lx: s.x, ly: g + 0.2, lz: s.z };
      }, { ...hit, day });
      await page.waitForTimeout(1800);
      const path = `${out}/${n}.jpg`;
      await page.screenshot({ path, type: "jpeg", quality: 90, timeout: 60000, animations: "disabled" });
      console.log(path);
    }
  }
}

await browser.close();
