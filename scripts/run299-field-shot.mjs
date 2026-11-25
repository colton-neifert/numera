// Run 299: field boulder / flower / grass look shots (day, dusk, night).
// node scripts/run299-field-shot.mjs [before|after]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const tag = process.argv[2] === "after" ? "after" : "before";
const out = `screenshots/run299/${tag}`;
mkdirSync(out, { recursive: true });

// Big field boulder at 62.4, -8.6 (s=2.15) plus a mid meadow rock at 54, -40.
const shots = [
  // day ~ 1:00 PM
  { n: "day_field", day: 0.29, cx: 58, cz: -14, cy: 2.4, lx: 62.4, lz: -8.6, ly: 0.7 },
  { n: "day_boulder", day: 0.29, cx: 59.2, cz: -11.4, cy: 1.55, lx: 62.4, lz: -8.6, ly: 0.85 },
  { n: "day_flowers", day: 0.29, cx: 60.2, cz: -12.2, cy: 0.85, lx: 61.6, lz: -10.2, ly: 0.22 },
  { n: "day_ground", day: 0.29, cx: 60.6, cz: -11.6, cy: 0.55, lx: 61.8, lz: -10.4, ly: 0.04 },
  // dusk ~ 7:15 PM
  { n: "dusk_field", day: 0.55, cx: 58, cz: -14, cy: 2.4, lx: 62.4, lz: -8.6, ly: 0.7 },
  { n: "dusk_boulder", day: 0.55, cx: 59.2, cz: -11.4, cy: 1.55, lx: 62.4, lz: -8.6, ly: 0.85 },
  // night midnight
  { n: "night_field", day: 0.75, cx: 58, cz: -14, cy: 2.4, lx: 62.4, lz: -8.6, ly: 0.7 },
  { n: "night_boulder", day: 0.75, cx: 59.2, cz: -11.4, cy: 1.55, lx: 62.4, lz: -8.6, ly: 0.85 },
  { n: "night_flowers", day: 0.75, cx: 60.2, cz: -12.2, cy: 0.85, lx: 61.6, lz: -10.2, ly: 0.22 },
];

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/?quality=high&enemies=0&island=0", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

for (const s of shots) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    Object.assign(l, { x: s.cx, z: s.cz, yaw: 0.6, speed: 0, day: s.day, lock: null, hint: "", house: null });
    l.warpTo = { x: s.cx, z: s.cz };
  }, s);
  await page.waitForTimeout(2200);
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    const g = window.__groundAt?.(s.cx, s.cz) ?? 0;
    const gy = window.__groundAt?.(s.lx, s.lz) ?? g;
    l.x = s.cx;
    l.z = s.cz;
    l.day = s.day;
    l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly: gy + s.ly, lz: s.lz };
  }, s);
  await page.waitForTimeout(3500);
  const path = `${out}/${s.n}.jpg`;
  await page.screenshot({ path, type: "jpeg", quality: 90 });
  console.log(path);
}

// Pin a close-up on a live field butterfly if one is instanced nearby.
{
  await page.evaluate(() => {
    const l = window.__gameTest.live();
    Object.assign(l, { x: 60, z: -12, yaw: 0.6, speed: 0, day: 0.29, lock: null, hint: "", house: null });
    l.warpTo = { x: 60, z: -12 };
  });
  await page.waitForTimeout(2500);
  const hit = await page.evaluate(() => {
    const scene = window.__scene;
    if (!scene) return null;
    let mesh = null;
    scene.traverse((o) => {
      if (o && o.name === "ambientButterflies") mesh = o;
    });
    if (!mesh || !mesh.visible || !mesh.count || !mesh.instanceMatrix) return { ok: false, reason: mesh ? "empty" : "missing" };
    const arr = mesh.instanceMatrix.array;
    let best = 0, bestY = -999;
    for (let i = 0; i < mesh.count; i++) {
      const y = arr[i * 16 + 13];
      if (y > bestY) {
        bestY = y;
        best = i;
      }
    }
    const x = arr[best * 16 + 12], y = arr[best * 16 + 13], z = arr[best * 16 + 14];
    const l = window.__gameTest.live();
    l.day = 0.29;
    l.shotCam = { x: x + 0.45, y: y + 0.16, z: z + 0.35, lx: x, ly: y, lz: z };
    return { ok: true, x, y, z, n: mesh.count };
  });
  console.log("butterfly", JSON.stringify(hit));
  await page.waitForTimeout(2500);
  if (hit && hit.ok) {
    const path = `${out}/day_butterfly.jpg`;
    await page.screenshot({ path, type: "jpeg", quality: 90 });
    console.log(path);
  }
}

await browser.close();
