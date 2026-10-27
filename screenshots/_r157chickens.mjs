// Run 157 CHICKENS: close-up stills of the new hens (farm yard), hero beside for size.
import { chromium } from "playwright";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1180, height: 820 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
const D = "screenshots/run157/chickens";
const FX = 50, FZ = -98;
for (let k = 0; k < 2; k++) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [FX + 3, FZ + 1]); await page.waitForTimeout(1800); }
await page.waitForTimeout(2500);
for (let s = 0; s < 8; s++) {
  const info = await L(() => { const l = window.__gameTest.live(); return { hero: [l.x, l.y, l.z], hens: Object.entries(l.chickens).filter(([k]) => k.startsWith("farm")).map(([k, v]) => [k, v.x, v.z]) }; });
  const h = info.hens[s % info.hens.length];
  if (!h) { console.log("no hens", JSON.stringify(info)); break; }
  const [, hx, hz] = h;
  // Stand the hero beside the hen for scale, then frame both from low.
  await L(([x, z]) => { const l = window.__gameTest.live(); l.x = x + 1.5; l.z = z - 0.4; }, [hx, hz]);
  await page.waitForTimeout(300);
  const a = 0.3 + (s % 3) * 0.5;
  await L(([x, z, a]) => { const l = window.__gameTest.live(); l.shotCam = { x: x + Math.sin(a) * 3.2, y: l.y + 1.3, z: z + Math.cos(a) * 3.2, lx: x + 0.7, ly: l.y + 0.7, lz: z }; }, [hx, hz, a]);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${D}/hen-${s}.png` });
}
console.log("ok");
await browser.close();
