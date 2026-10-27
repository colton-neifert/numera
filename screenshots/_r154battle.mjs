import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/?dad=1`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
for (let i = 0; i < 3; i++) { await page.mouse.click(480, 270); await page.waitForTimeout(600); }
await page.waitForTimeout(3000);
const shots = JSON.parse(process.env.T || "[2,5.5,8.2,8.9,9.6,12,14.5,16.5,17.5,18.0,18.35,18.9,19.1,19.6,19.95,20.1,20.16]");
let fps;
for (const t of shots) {
  await page.evaluate((t) => { window.__dadT = t; }, t);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `screenshots/run154/_b${String(t).replace(".", "_")}.png` });
}
fps = await page.evaluate(() => new Promise((res) => { delete window.__dadT; let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / 3); }; f(); }));
console.log("fps (swiftshader)", fps);
await browser.close();
