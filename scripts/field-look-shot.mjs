// Run 199: free-camera Field look shots. node scripts/field-look-shot.mjs OUT "name:cx,cz,cy,lx,lz,ly;..."
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.argv[2] || "screenshots/run199/look"; mkdirSync(out, { recursive: true });
const specs = (process.argv[3] || "").split(";").filter(Boolean).map((s) => { const [n, r] = s.split(":"); const [cx, cz, cy, lx, lz, ly] = r.split(",").map(Number); return { n, cx, cz, cy, lx, lz, ly }; });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
await page.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(3000);
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
for (const s of specs) {
  await page.evaluate((s) => { const l = window.__gameTest.live(); Object.assign(l, { x: s.cx, z: s.cz, speed: 0, day: 0.479, lock: null, hint: "", house: null }); l.warpTo = { x: s.cx, z: s.cz }; }, s);
  await page.waitForTimeout(2500);
  await page.evaluate((s) => { const l = window.__gameTest.live(); const g = window.__groundAt?.(s.cx, s.cz) ?? 0; l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly: g + s.ly, lz: s.lz }; }, s);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, type: "jpeg", quality: 88 });
  console.log(s.n);
}
await browser.close();
