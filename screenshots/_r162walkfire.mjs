import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.waitForTimeout(2500);
const L = (f, a) => p.evaluate(f, a);
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 172, z: -96 }; }); await p.waitForTimeout(2500); }
await p.waitForTimeout(4000);
console.log(await L(() => { const l = window.__gameTest.live(); return [l.x, l.z, l.yaw, l.nearGate]; }));
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; }); // forward is (-sin yaw, -cos yaw): yaw 0 -> -z
await p.keyboard.down("w");
const t0 = Date.now(); let w;
while (Date.now() - t0 < 25000) { await p.waitForTimeout(500); w = await L(() => window.__gameTest.get().world); if (w === "crater") break; }
await p.keyboard.up("w");
console.log("world", w, await L(() => { const l = window.__gameTest.live(); return [l.x, l.z, l.nearGate]; }));
await p.waitForTimeout(7000);
await p.screenshot({ path: "/workspace/numera/screenshots/run162/p2-after-inside-fire.png" });
await b.close();
