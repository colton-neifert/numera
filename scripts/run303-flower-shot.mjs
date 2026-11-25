// Run 303: true flower-height close-ups of the rebuilt wildflowers, plus a meadow.
// node scripts/run303-flower-shot.mjs
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const out = "screenshots/run303";
mkdirSync(out, { recursive: true });

const BED = { x: 58.2, z: -15.4, spacing: 0.62 };
const kinds = ["daisy", "buttercup", "pink", "purple", "forget"];

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto("http://127.0.0.1:8080/?quality=high&enemies=0&island=0&flowerbed=1", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(2000);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(2500);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });

await page.evaluate((bed) => {
  const l = window.__gameTest.live();
  Object.assign(l, { x: bed.x, z: bed.z, yaw: 0.4, speed: 0, day: 0.29, lock: null, hint: "", house: null });
  l.warpTo = { x: bed.x, z: bed.z };
}, BED);
await page.waitForTimeout(2500);

const y0 = await page.evaluate((bed) => window.__groundAt?.(bed.x, bed.z) ?? 0, BED);
console.log("bedGround", y0);
if (!(y0 > 1)) {
  console.log("groundAt failed, abort");
  await browser.close();
  process.exit(1);
}

async function shoot(n, cam) {
  await page.evaluate((s) => {
    const l = window.__gameTest.live();
    l.day = s.day;
    l.x = s.cx;
    l.z = s.cz;
    l.shotCam = { x: s.cx, y: s.cy, z: s.cz, lx: s.lx, ly: s.ly, lz: s.lz };
  }, cam);
  await page.waitForTimeout(2000);
  const path = `${out}/${n}.jpg`;
  await page.screenshot({ path, type: "jpeg", quality: 92, timeout: 60000, animations: "disabled" });
  console.log(path);
}

// Close-ups: camera at bloom height, a little in front and to the side so petals, stem and leaves all read.
for (let i = 0; i < kinds.length; i++) {
  const fx = BED.x + i * BED.spacing;
  const fz = BED.z;
  const head = y0 + 0.2;
  await shoot(`day_${kinds[i]}`, {
    day: 0.29,
    cx: fx - 0.18,
    cy: head + 0.08,
    cz: fz - 0.26,
    lx: fx,
    ly: head,
    lz: fz,
  });
}

// The whole debug row, still fairly low.
await shoot("day_bed", {
  day: 0.29,
  cx: BED.x + 1.24,
  cy: y0 + 0.42,
  cz: BED.z - 1.05,
  lx: BED.x + 1.24,
  ly: y0 + 0.12,
  lz: BED.z,
});

// Pull back from the debug row so nearby natural clumps sit in the same meadow.
await shoot("day_meadow", {
  day: 0.29,
  cx: 55.2,
  cy: y0 + 1.15,
  cz: -18.0,
  lx: 60.0,
  ly: y0 + 0.15,
  lz: -14.2,
});

// A field clump neighbourhood away from the debug bed (old carpet seed).
await page.evaluate(() => {
  const l = window.__gameTest.live();
  Object.assign(l, { x: 48, z: -40, yaw: 0.4, speed: 0, day: 0.29, lock: null, hint: "", house: null });
  l.warpTo = { x: 48, z: -40 };
});
await page.waitForTimeout(2500);
const g2 = await page.evaluate(() => window.__groundAt?.(48, -40) ?? 0);
console.log("clumpGround", g2);
await shoot("day_clump", {
  day: 0.29,
  cx: 46.6,
  cy: g2 + 0.7,
  cz: -41.6,
  lx: 49.2,
  ly: g2 + 0.15,
  lz: -39.4,
});

await browser.close();
