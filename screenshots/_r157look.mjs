// Run 157: placement look for the pantry props (home wood overhead + Oakstead fire pit).
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: Number(process.env.W) ? { width: +process.env.W, height: +process.env.H } : { width: 1024, height: 768 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const shots = JSON.parse(process.env.SHOTS);
for (const s of shots) {
  if (s.warp) for (let k = 0; k < 2; k++) { await L((w) => { window.__gameTest.live().warpTo = w; }, s.warp); await page.waitForTimeout(1500); }
  if (s.at) await L((a) => { const l = window.__gameTest.live(); l.x = a.x; l.z = a.z; if (a.yaw != null) l.yaw = a.yaw; }, s.at);
  if (s.set) await L((v) => window.__gameTest.set(v), s.set);
  await page.waitForTimeout(600);
  await L((c) => { const l = window.__gameTest.live(); l.shotCam = c ? { ...c, y: c.y ?? l.y + c.dy, ly: c.ly ?? l.y + c.dly } : null; }, s.cam ?? null);
  await page.waitForTimeout(s.wait ?? 2000);
  if (s.f) { await page.keyboard.down("f"); await page.waitForTimeout(120); await page.keyboard.up("f"); await page.waitForTimeout(900); }
  await page.screenshot({ path: s.out });
}
await browser.close();
