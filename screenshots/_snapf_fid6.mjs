import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
page.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 240)));
await page.goto("http://127.0.0.1:8131/?t=" + Date.now(), { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.ready && window.shot, null, { timeout: 90000 });
for (const [name, o] of [
  ["model", { yaw: 0.5, dist: 1.0, camY: 0.08, w: 720, hgt: 900, clock: 0 }],
  ["model-3q", { yaw: -0.95, dist: 1.0, camY: 0.1, w: 720, hgt: 900, clock: 0 }],
  ["model-side", { yaw: 1.55, dist: 1.05, camY: 0.06, w: 720, hgt: 900, clock: 0 }],
  ["model-lift", { yaw: 0.4, dist: 0.95, camY: 0.05, w: 720, hgt: 900, clock: 0 }],
]) {
  const r = await page.evaluate((x) => window.shot(x), { sp: "snapfin", ...o });
  await page.waitForTimeout(280);
  await page.screenshot({ path: `screenshots/run177/snapfin-fid/${name}.png` });
  console.log("snapfin", name, r?.verts);
}
await browser.close();
