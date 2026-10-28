// Run 160: spot-check the villain moves reel at given times (walk, stare, cast, throw). node screenshots/_r160reelcheck.mjs
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/__reel`, { waitUntil: "networkidle" });
await page.evaluate(async () => {
  window.__reelT = 0;
  document.body.innerHTML = "";
  const el = document.createElement("div");
  el.id = "reel";
  el.style.cssText = "position:fixed;inset:0;background:#000";
  document.body.appendChild(el);
  const m = await import("/src/game/world3d/veyrModel.tsx");
  await m.mountVeyrReel(el);
});
await page.waitForTimeout(3000);
for (const t of [2, 6.3, 7.0, 12.5, 16.5, 19.4]) {
  await page.evaluate((t) => new Promise((r) => { window.__reelT = t; requestAnimationFrame(() => requestAnimationFrame(r)); }), t);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `screenshots/run160/reel-${t}.png` });
}
await browser.close();
