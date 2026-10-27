import { chromium } from "playwright";
const [x,z,cx,cy,cz,out]=process.argv.slice(2);
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
for (let k = 0; k < 2; k++) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [+x, +z]); await page.waitForTimeout(1800); }
await L(([x,z,cx,cy,cz]) => { const l = window.__gameTest.live(); l.x=x; l.z=z; l.shotCam = { x: x+cx, y: l.y + cy, z: z+cz, lx: x, ly: l.y + 0.6, lz: z }; }, [+x,+z,+cx,+cy,+cz]);
await page.waitForTimeout(2500);
await page.screenshot({ path: out });
await browser.close();
