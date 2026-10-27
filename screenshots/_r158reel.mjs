// Run 158: villain moves reel -> frames -> mp4. node screenshots/_r158reel.mjs [fps]
import { chromium } from "playwright";
import fs from "fs";
import { execSync } from "child_process";
const FPS = +(process.argv[2] ?? 24);
const dir = "/tmp/reel";
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
// a non-game path: the app shell loads (so /src modules import) but no game scene renders underneath
await page.goto(`http://127.0.0.1:8080/__reel`, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
const len = await page.evaluate(async () => {
  window.__reelT = 0;
  const el = document.createElement("div");
  el.id = "reel";
  el.style.cssText = "position:fixed;inset:0;z-index:99999;background:#000";
  document.body.innerHTML = "";
  document.body.appendChild(el);
  const m = await import("/src/game/world3d/veyrModel.tsx");
  await m.mountVeyrReel(el);
  return m.REEL_LEN;
});
await page.waitForTimeout(3000);
const N = Math.round(len * FPS);
for (let i = 0; i < N; i++) {
  await page.evaluate((t) => new Promise((r) => { window.__reelT = t; requestAnimationFrame(() => requestAnimationFrame(r)); }), i / FPS);
  await page.locator("#reel").screenshot({ path: `${dir}/f${String(i).padStart(4, "0")}.png` });
  if (i % 100 === 0) console.log("frame", i, "/", N);
}
await browser.close();
execSync(`ffmpeg -y -loglevel error -framerate ${FPS} -i ${dir}/f%04d.png -c:v libx264 -pix_fmt yuv420p -crf 20 screenshots/run158/villain-moves.mp4`);
console.log("done");
