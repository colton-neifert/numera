// Run 158 b31: Sun Shrine door reach + exit arrival. URL env.
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 800, height: 500 } });
p.setDefaultTimeout(180000);
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest);
await p.waitForTimeout(2500);
const L = (fn, a) => p.evaluate(fn, a);
for (let k = 0; k < 2; k++) { await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: -82, z: 40 }; }); await p.waitForTimeout(2500); }
await L(async () => { const m = await import("/src/game/world3d/puzzles.ts"); m.openShrine(); window.__gameTest.live().shrineOpen = true; window.__gameTest.live().yaw = 0; });
console.log("start", JSON.stringify(await L(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, open: l.shrineOpen }; })));
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: -82, y: l.y + 4, z: 50, lx: -82, ly: l.y, lz: 20 }; });
await p.keyboard.down("w");
for (let i = 0; i < 30; i++) { await p.waitForTimeout(200); console.log(JSON.stringify(await L(() => { const l = window.__gameTest.live(); return [+l.x.toFixed(2), +l.z.toFixed(2), l.nearHouse]; }))); }
await p.keyboard.up("w");
await p.waitForTimeout(500);
const near = await L(() => { const l = window.__gameTest.live(); return { z: l.z, x: l.x, near: l.nearHouse }; });
console.log("closest", JSON.stringify(near));
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: -78, y: l.y + 2.5, z: l.z + 5, lx: -82, ly: l.y + 1, lz: l.z - 2 }; });
await p.waitForTimeout(1500);
await p.screenshot({ path: `/tmp/r159/shrine-door-${process.env.TAG || "a"}.png` });
await L(() => { window.__gameTest.live().shotCam = null; });
await L(() => { const l = window.__gameTest.live(); l.doorUse = { id: "sum-shrine", t: 0, dir: "in", opened: false }; });
await p.waitForFunction(() => window.__gameTest.live().house === "sum-shrine" && !window.__gameTest.live().doorUse, null, { timeout: 60000 }).catch(() => console.log("never inside"));
console.log("inside", JSON.stringify(await L(() => { const l = window.__gameTest.live(); return { house: l.house, y: l.y, z: l.z }; })));
await L(() => { const l = window.__gameTest.live(); l.doorUse = { id: l.house, t: 0, dir: "out", opened: true }; });
await p.waitForFunction(() => !window.__gameTest.live().house && !window.__gameTest.live().doorUse, null, { timeout: 60000 }).catch(() => console.log("never out"));
await p.waitForTimeout(1500);
const out = await L(async () => { const f = await import("/src/game/world3d/field.ts"); const l = window.__gameTest.live(); return { house: l.house, x: l.x, z: l.z, y: l.y, ground: f.heightAt(l.x, l.z), yaw: l.yaw }; });
console.log("out", JSON.stringify(out));
await L(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + 4, y: l.y + 2.2, z: l.z + 4, lx: l.x, ly: l.y + 0.6, lz: l.z }; });
await p.waitForTimeout(1500);
await p.screenshot({ path: `/tmp/r159/shrine-out-${process.env.TAG || "a"}.png` });
await b.close();
