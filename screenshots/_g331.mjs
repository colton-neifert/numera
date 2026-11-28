// Run 331: ground/creek shots. node screenshots/_g331.mjs '[{"n":"a","x":..,"z":..,"cam":{"x":..,"y":..,"z":..,"lx":..,"ly":..,"lz":..}}]'
import { chromium } from "playwright";
const shots = JSON.parse(process.argv[2]);
const out = process.env.OUT || "screenshots/run331/ground";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
await page.goto(`http://127.0.0.1:8080/?quality=${process.env.Q || "high"}`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => { const g = window.__gameTest.store(); for (const k of ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen", "wayMet"]) g.setQuest(k, 1); window.__gameTest.boot(); });
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three && window.__controlsTest, null, { timeout: 180000 });
await page.waitForTimeout(3000);
for (const s of shots) {
  await page.evaluate((s) => { const l = window.__gameTest.live(); l.x = s.x; l.z = s.z; l.warpTo = { x: s.x, z: s.z }; l.yaw = s.yaw ?? 0; l.day = s.day ?? 0.42; l.night = false; l.hint = ""; l.shotCam = null; }, s);
  await page.waitForTimeout(3500);
  if (s.cam) await page.evaluate((c) => { const H = window.__controlsTest.getHeight; const l = window.__gameTest.live(); l.shotCam = { x: c.x, y: c.y + H(c.x, c.z), z: c.z, lx: c.lx, ly: c.ly + H(c.lx, c.lz), lz: c.lz }; }, s.cam);
  await page.waitForTimeout(s.wait ?? 3500);
  await page.screenshot({ path: `${out}/${s.n}.jpg`, quality: 88, timeout: 240000, animations: "disabled" });
  console.log("shot", s.n, JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return [l.x, l.z, l.y]; })));
}
console.log("errors", errs.length, errs.slice(0, 3));
await browser.close();
