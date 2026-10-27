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
const shot = (n) => page.screenshot({ path: `screenshots/run155/dive-${n}.png` });
const st = () => L(() => { const l = window.__gameTest.live(); const g = window.__gameTest.store(); const d = window.__gameTest.dive(); return { x: +l.x.toFixed(1), z: +l.z.toFixed(1), swim: l.swim, under: l.under, air: +l.air.toFixed(1), coins: g.coins, near: l.nearDiver, d: d && { phase: d.phase, left: +d.left.toFixed(1), got: d.gems.filter((x) => x.got).length, won: d.won }, extra: g.quests?.extraAir, banner: l.banner }; });
const DX = -102.5, DZ = -186.6;
for (let k = 0; k < 2; k++) { await L(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; }, [DX + 2.4, DZ + 0.4]); await page.waitForTimeout(1500); }
await L(() => window.__gameTest.set({ coins: 40 }));
await page.waitForTimeout(1200);
await L(([x, z]) => { const l = window.__gameTest.live(); l.shotCam = { x: x - 1.2, y: l.y + 2.0, z: z + 4.2, lx: x + 1, ly: l.y + 1.0, lz: z }; }, [DX, DZ]);
await page.waitForTimeout(2500);
await shot("diver");
console.log("near", JSON.stringify(await st()));
await L(() => { window.__gameTest.live().shotCam = null; });
await page.keyboard.press("f");
await page.waitForTimeout(500);
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: -96, y: l.y + 5, z: -190, lx: -104, ly: l.y, lz: -176 }; });
await shot("throw");
console.log("started", JSON.stringify(await st()));
await page.waitForTimeout(2500);
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: -98, y: l.y + 3.5, z: -170, lx: -104, ly: l.y - 1.5, lz: -177 }; });
await page.waitForTimeout(1500);
await shot("gems");
await L(() => { window.__gameTest.live().shotCam = null; });
// Swim to each gem and dive (hold F) on it.
const gems = await L(() => window.__gameTest.dive().gems.map((g) => [g.x, g.z]));
let i = 0;
for (const [x, z] of gems) {
  await L(([x, z]) => { const l = window.__gameTest.live(); l.x = x + 0.4; l.z = z + 0.4; }, [x, z]);
  await page.waitForTimeout(700);
  await page.keyboard.down("f");
  await page.waitForTimeout(1300);
  if (i === 2) await shot("under");
  await page.keyboard.up("f");
  console.log("gem", i++, JSON.stringify(await st()));
}
await page.waitForTimeout(400);
await shot("won");
console.log("end", JSON.stringify(await st()));
await browser.close();
