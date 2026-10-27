import { chromium } from "playwright";
import fs from "fs";
const cl = JSON.parse(fs.readFileSync("/tmp/walls.json", "utf8")).slice(0, +(process.argv[2] ?? 12));
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
fs.mkdirSync("screenshots/run156/walls", { recursive: true });
for (const [i, c] of cl.entries()) {
  const p = c.pts[0];
  const a = (p.k / 8) * Math.PI * 2;
  for (let k = 0; k < 2; k++) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [p.x, p.z]); await page.waitForTimeout(1200); }
  await L(([x, z, a]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.yaw = a + Math.PI; l.shotCam = { x: x - Math.sin(a) * 4.5, y: l.y + 2.6, z: z - Math.cos(a) * 4.5, lx: x + Math.sin(a) * 3, ly: l.y + 1, lz: z + Math.cos(a) * 3 }; }, [p.x, p.z, a]);
  await page.waitForTimeout(1800);
  const why = await L(([x, z, a]) => { const r = window.__collide(x, z, x + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6); return r; }, [p.x, p.z, a]);
  console.log(i, p.x, p.z, p.k, c.n, JSON.stringify(why));
  await page.screenshot({ path: `screenshots/run156/walls/w${i}.png` });
  await L(() => { window.__gameTest.live().shotCam = null; });
}
await browser.close();
