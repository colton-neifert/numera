import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const shot = (n) => page.screenshot({ path: `screenshots/run155/sled-${n}.png` });
const st = () => L(() => { const l = window.__gameTest.live(); const g = window.__gameTest.store(); return { realm: l.realm, x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +l.y.toFixed(1), sled: l.sled && { vx: +l.sled.vx.toFixed(1), vz: +l.sled.vz.toFixed(1) }, sp: +(l.sledSpeed || 0).toFixed(1), coins: g.coins, near: l.nearSledder, pins: g.quests?.sledPins, banner: l.banner, hint: l.hint, pr: (() => { const r = window.__gameTest.pins(); return r && { down: r.pins.filter((p) => p.down).length, res: r.result, p0: [+r.pins[0].x.toFixed(1), +r.pins[0].z.toFixed(1)] }; })() }; });
await L(() => window.__gameTest.set({ hasShield: true, coins: 40 }));
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 134, z: 72 }; }); await page.waitForTimeout(1500); }
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: 128, y: l.y + 3, z: 76, lx: 140, ly: l.y + 1, lz: 70 }; });
await page.waitForTimeout(2500);
await shot("gate");
await L(() => { const l = window.__gameTest.live(); l.shotCam = null; l.x = 138.6; l.z = 70; });
await page.waitForTimeout(3500);
console.log("in", JSON.stringify(await st()));
// To the keeper and pay.
await L(() => { const l = window.__gameTest.live(); l.x = 4403.5; l.z = 4400 - 90 + 3.5; });
await page.waitForTimeout(1500);
console.log("keeper", JSON.stringify(await st()));
await page.keyboard.press("f");
await page.waitForTimeout(800);
console.log("paid", JSON.stringify(await st()));
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: 4396, y: l.y + 4, z: 4400 - 90 - 3, lx: 4400, ly: l.y - 4, lz: 4400 - 70 }; });
await page.waitForTimeout(2000);
await shot("top");
await L(() => { const l = window.__gameTest.live(); l.shotCam = null; l.x = 4400; l.z = 4400 - 80 + 0.5; });
const camF = () => L(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + 3, y: l.y + 2.2, z: l.z - 5, lx: l.x, ly: l.y + 0.4, lz: l.z + 3 }; });
let shots = 0;
for (let i = 0; i < 400; i++) {
  await page.waitForTimeout(400);
  const s = await st();
  if (i % 5 === 0) console.log(i, JSON.stringify(s));
  if (i === 16) await page.keyboard.down("a");
  if (i === 17) await page.keyboard.up("a");
  if (i === 18) await page.keyboard.down("d");
  if (i === 19) await page.keyboard.up("d");
  if (s.sled && s.sp > 4 && shots === 0) { await camF(); await page.waitForTimeout(300); await shot("ride"); await L(() => { window.__gameTest.live().shotCam = null; }); shots = 1; }
  if (s.sled && s.sp > 10 && shots === 1) { await camF(); await page.waitForTimeout(300); await shot("carve"); await L(() => { window.__gameTest.live().shotCam = null; }); shots = 2; }
  if (s.z > 4400 - 90 + 126 && shots === 2) { await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x - 4, y: l.y + 2.5, z: l.z + 9, lx: l.x, ly: l.y + 0.5, lz: l.z }; }); await page.waitForTimeout(300); await shot("pins"); await L(() => { window.__gameTest.live().shotCam = null; }); shots = 3; }
  if (!s.sled && i > 10 && s.z > 4400 - 90 + 120) { await page.waitForTimeout(4000); break; }
}
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x - 4, y: l.y + 3, z: l.z - 6, lx: 4400, ly: l.y, lz: 4400 - 90 + 133 }; });
await page.waitForTimeout(1500);
await shot("result");
console.log("end", JSON.stringify(await st()), await L(() => JSON.stringify(window.__gameTest.live().banner)));
await browser.close();
