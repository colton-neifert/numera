// Run 177 HULK v3: in-game close-up of the nth compendium foe of a species (front, then optional 2nd view) -> <out>.png
// node screenshots/_r177v3shot.mjs <sp> <out.png> [dist] [up] [h] [side] [nth] [out2.png] [side2]
import { chromium } from "playwright";
// like _r23lib boot(), but NUMERA_URL can point at a built server (default: the dev server on :8080)
const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
async function boot(gfx, vp) {
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });
  const page = await browser.newPage({ viewport: vp });
  const errors = [];
  page.on("pageerror", (e) => errors.push("PAGE " + e.message));
  await page.goto(`${BASE}?gfx=${gfx}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1500);
  const skip = page.getByRole("button", { name: /skip/i }).first(); if (await skip.count()) await skip.click({ force: true }).catch(() => {});
  await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
  await page.evaluate(() => window.__gameTest.boot());
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__three, null, { timeout: 180000 });
  await page.waitForTimeout(2500);
  return { browser, page, errors, L: (fn, a) => page.evaluate(fn, a) };
}
const [sp, OUT, dist = "3.2", up = "0.4", h = "1.0", side = "0.8", nth = "0", OUT2 = "", side2 = "0"] = process.argv.slice(2);
const { browser, page, errors, L } = await boot("high", { width: 640, height: 640 });
await L(() => { const g = window.__gameTest; const l = g.live(); l.day = 0.45; l.god = true; });
await page.waitForFunction(() => Boolean(window.__compendium), null, { timeout: 120000 });
const f0 = await L((a) => { const sp = a[0]; const all = window.__compendium.list.filter((L) => L.foe.sp === sp && L.foe.st !== "gone"); const L = all[Math.min(all.length - 1, a[1])]; return L ? { n: all.length, id: L.foe.id, x: L.foe.homeX, z: L.foe.homeZ } : null; }, [sp, +nth]);
if (!f0) { console.log("NO FOE", sp); process.exit(1); }
await L((f) => { const l = window.__gameTest.live(); l.warpTo = { x: f.x + 30, z: f.z }; l.shotCam = null; }, f0);
await page.waitForTimeout(3000);
const cam = () => L(([id, dist, up, h, side]) => {
  const f = window.__compendium.list.find((L) => L.foe.id === id).foe; const l = window.__gameTest.live();
  const g = window.__three.scene.getObjectByName(`foe-${id}`); const gy = g ? g.position.y : 0;
  const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
  l.shotCam = { x: f.x + fx * dist + fz * side, y: gy + h + up, z: f.z + fz * dist - fx * side, lx: f.x, ly: gy + h, lz: f.z };
  return { st: f.st, gy };
}, [f0.id, +dist, +up, +h, +side]);
for (let i = 0; i < 6; i++) { await cam(); await page.waitForTimeout(250); }
const r = await cam();
await page.waitForTimeout(300);
await page.screenshot({ path: OUT });
if (OUT2) {
  const cam2 = () => L(([id, dist, up, h, side]) => {
    const f = window.__compendium.list.find((L) => L.foe.id === id).foe; const l = window.__gameTest.live();
    const g = window.__three.scene.getObjectByName(`foe-${id}`); const gy = g ? g.position.y : 0;
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    l.shotCam = { x: f.x + fx * dist + fz * side, y: gy + h + up, z: f.z + fz * dist - fx * side, lx: f.x, ly: gy + h, lz: f.z };
  }, [f0.id, +dist, +up, +h, +side2]);
  for (let i = 0; i < 4; i++) { await cam2(); await page.waitForTimeout(250); }
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT2 });
}
console.log("ok", sp, f0.n, OUT, JSON.stringify(r), errors.slice(0, 3).join(" | "));
await browser.close();
