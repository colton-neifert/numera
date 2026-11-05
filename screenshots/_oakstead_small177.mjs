import { chromium } from "playwright";
import { mkdirSync } from "fs";
const OUT = "screenshots/run177/oakstead";
mkdirSync(OUT, { recursive: true });
const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 160)));
await page.goto(BASE + "?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForTimeout(800);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(2000);
await page.evaluate(() => {
  const l = window.__gameTest.live();
  Object.assign(l, { realm: "surface", house: null, god: true, balloonRide: false, balloonTicket: false, realmWarp: null });
  l.x = 0; l.z = -70; l.yaw = Math.PI;
});
await page.waitForTimeout(1200);
await page.screenshot({ path: `${OUT}/square-after.png` });
await page.evaluate(() => {
  const l = window.__gameTest.live();
  l.x = 148; l.z = -40; l.yaw = 0;
});
await page.waitForTimeout(1000);
await page.screenshot({ path: `${OUT}/balloon-field-after.png` });
const info = await page.evaluate(async () => {
  const m = await import("/src/game/world3d/house.tsx?t=" + Date.now());
  const meadow = m.HOUSES.filter((h) => h.world === "meadow");
  return {
    live: meadow.filter(m.houseLive).map((h) => h.id),
    dead: meadow.filter((h) => !m.houseLive(h)).map((h) => h.id),
    activeSize: m.OAKSTEAD_ACTIVE.size,
  };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
