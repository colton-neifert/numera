// Run 158 b32: declutter look shots (field, Oakstead, Sun Meadow, Sled Hill). URL OUT TAG env.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "/tmp/dcl"; fs.mkdirSync(OUT, { recursive: true });
const TAG = process.env.TAG || "x";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld");
await p.addStyleTag({ content: 'button.bg-black{display:none!important}' });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
const go = async (x, z) => { for (let k = 0; k < 2; k++) { await L((w) => { const l = window.__gameTest.live(); l.shotCam = null; l.warpTo = w; }, { x, z }); await p.waitForTimeout(2500); } };
const shot = async (n, c) => { await L((c) => { window.__gameTest.live().shotCam = c; }, c); await p.waitForTimeout(4000); await p.screenshot({ path: `${OUT}/${n}-${TAG}.png` }); };
if (process.env.ONLY !== "snow") {
await go(0, 45);
await shot("field", { x: 0, y: 34, z: 30, lx: 0, ly: 0, lz: 100 });
await shot("field2", { x: 120, y: 26, z: 60, lx: 20, ly: 0, lz: 100 });
await go(0, -80);
await shot("village", { x: 0, y: 30, z: -50, lx: 0, ly: 0, lz: -110 });
await shot("village2", { x: -40, y: 8, z: -90, lx: 10, ly: 2, lz: -115 });
await go(60, -20);
await shot("meadow", { x: 40, y: 20, z: -40, lx: 120, ly: 0, lz: 20 });
}
await L(() => { const l = window.__gameTest.live(); l.shotCam = null; l.realm = "sled"; l.x = 4403.5; l.z = 4311; });
await p.waitForTimeout(5000);
await shot("snow", { x: 4470, y: 75, z: 4420, lx: 4400, ly: 10, lz: 4400 });
await shot("snow2", { x: 4430, y: 50, z: 4330, lx: 4380, ly: 30, lz: 4380 });
await b.close();
console.log("DCL_DONE");
