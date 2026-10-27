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
const st = () => L(() => { const l = window.__gameTest.live(); return { realm: l.realm, x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +l.y.toFixed(1), yaw: +l.yaw.toFixed(2), sled: !!l.sled }; });
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 134, z: 70 }; }); await page.waitForTimeout(1500); }
// Walk into the field tunnel on foot (W toward +x).
await L(() => { window.__gameTest.live().yaw = -Math.PI / 2; });
await page.keyboard.down("w");
for (let i = 0; i < 20; i++) { await page.waitForTimeout(500); const s = await st(); if (s.realm === "sled") break; }
await page.keyboard.up("w");
await page.waitForTimeout(2500);
const a = await st(); console.log("in", JSON.stringify(a));
// Bottom of the run, then walk into the exit tunnel (+z).
await L(() => { const l = window.__gameTest.live(); l.x = 4400; l.z = 4400 - 90 + 160; l.yaw = Math.PI; });
await page.waitForTimeout(1500);
await page.keyboard.down("w");
for (let i = 0; i < 30; i++) { await page.waitForTimeout(500); const s = await st(); if (s.realm !== "sled") break; }
await page.keyboard.up("w");
await page.waitForTimeout(3000);
const b = await st(); console.log("out", JSON.stringify(b));
await page.screenshot({ path: "screenshots/run155/sled-exit.png" });
// Walk around in the field a bit: not stuck in the mound.
await page.keyboard.down("w"); await page.waitForTimeout(3000); await page.keyboard.up("w");
const c = await st(); console.log("walk", JSON.stringify(c));
const ok = a.realm === "sled" && (b.realm === "surface" || !b.realm) && Math.hypot(b.x - 135.8, b.z - 70) < 3 && Math.hypot(c.x - b.x, c.z - b.z) > 2;
console.log(ok ? "RESULT ok" : "RESULT FAIL");
await browser.close();
