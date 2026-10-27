// Run 157 castle probe: enter a world, list foes, warp next to the boss and take shots. usage: node _r157castle.mjs <world> <tag>
import { chromium } from "playwright";
const W = process.argv[2] ?? "keep", tag = process.argv[3] ?? "a";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const Q = process.argv[4];
const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2000);
const L = (f, a) => page.evaluate(f, a);
if (Q) await L((q) => { window.__gameTest.live().quality = q; }, Q);
await L((w) => window.__gameTest.enter(w), W);
await page.waitForTimeout(5000);
const info = await L(() => { const l = window.__gameTest.live(); return { world: window.__gameTest.get().world ?? window.__gameTest.store().world, x: l.x, z: l.z, foes: Object.entries(l.foeTrack).map(([id, p]) => [id, p && +p.x.toFixed(1), p && +p.z.toFixed(1)]) }; });
console.log(JSON.stringify(info));
await page.screenshot({ path: `screenshots/run157/castle-${W}-${tag}-start.png` });
const b = info.foes.find((f) => /warden|leftover|boss|nag|rook/.test(f[0]));
if (b) {
  for (let k = 0; k < 2; k++) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z: z + 9 }; }, [b[1], b[2]]); await page.waitForTimeout(2500); }
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `screenshots/run157/castle-${W}-${tag}-boss.png` });
  console.log("boss", b, await L(() => { const l = window.__gameTest.live(); return [l.x, l.z, l.y, l.bossTitle]; }));
}
await browser.close();
