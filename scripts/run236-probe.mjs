import { chromium } from "playwright";
const chrome = process.env.CHROME_PATH || "/usr/bin/google-chrome";
const browser = await chromium.launch({
  executablePath: chrome,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 800, height: 480 } });
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1000);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 60000 });
await page.waitForTimeout(1500);

const MOSS = { x: -128, z: -156 };
const HOUSE = { x: -130, z: -155 };
const YAW = 0.7;
const fx = Math.sin(YAW), fz = Math.cos(YAW);
const rx = Math.cos(YAW), rz = -Math.sin(YAW);
const pts = {
  moss: MOSS,
  house: HOUSE,
  front1: { x: MOSS.x + fx * 1.5, z: MOSS.z + fz * 1.5 },
  front3: { x: MOSS.x + fx * 3, z: MOSS.z + fz * 3 },
  park: { x: HOUSE.x + fx * 8.4 + rx * 1.6, z: HOUSE.z + fz * 8.4 + rz * 1.6 },
};
const ys = {};
for (const [k, p] of Object.entries(pts)) {
  await page.evaluate((p) => {
    const l = window.__gameTest.live();
    l.house = null; l.realm = "surface"; l.cave = false; l.cine = null; l.shotCam = null;
    l.x = p.x; l.z = p.z; l.y = 10; l.grounded = true; l.speed = 0;
  }, p);
  await page.waitForTimeout(500);
  ys[k] = await page.evaluate((p) => {
    const l = window.__gameTest.live();
    return { x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2), want: { x: +p.x.toFixed(2), z: +p.z.toFixed(2) } };
  }, p);
}
console.log(JSON.stringify(ys, null, 2));
await browser.close();
