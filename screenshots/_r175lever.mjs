// Run 175 LEVERS: Shadow crypt (grave) room-1 lever: walk up (no pull), swing the sword at it (pulls), shots.
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run175/lever"; fs.mkdirSync(OUT, { recursive: true });
const W = process.env.W || "grave";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(2000);
const L = (f, a) => p.evaluate(f, a);
await L((W) => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, holding: "sword", quests: { leftTown: 1, wayMet: 2, heard_crater: 1, heard_grave: 1 } }); g.enter(W); }, W);
await p.waitForFunction((W) => window.__gameTest.get().world === W, W, { timeout: 60000 });
await p.waitForTimeout(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(600); }
const Lv = await L(() => { let v = null; window.__scene.traverse((o) => { if (o.name === "lever" && !v) { v = new o.position.constructor(); o.getWorldPosition(v); } }); return v && [v.x, v.y, v.z]; });
console.log("lever", JSON.stringify(Lv));
const arm = () => L(() => { let r = null; window.__scene.traverse((o) => { if (o.name === "lever" && r === null) r = +o.children[5].rotation.x.toFixed(2); }); return { arm: r, hint: window.__gameTest.live().hint }; });
for (let k = 0; k < 2; k++) { await L((T) => { const l = window.__gameTest.live(); l.warpTo = { x: T[0], z: T[2] + 1.5 }; l.yaw = 0; l.camYaw = 0; }, Lv); await p.waitForTimeout(1500); }
await p.waitForTimeout(1500);
console.log("walked up", JSON.stringify(await arm()));
const cam = (T) => window.__controlsTest.setShot({ x: T[0] + 2.6, y: T[1] + 1.7, z: T[2] + 2.9, lx: T[0], ly: T[1] + 0.6, lz: T[2] });
await L(cam, Lv); await p.waitForTimeout(3500);
await p.screenshot({ path: `${OUT}/0-before.png` });
await L(async () => { const l = window.__gameTest.live(); l.holding = "sword"; l.itemsAway = false; l.itemLatch = false; const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop(); const inp = await import(pick("/src/game/input.ts")); inp.queueSwing(); });
const tr = await L(async () => { const l = window.__gameTest.live(); const o = []; for (let i = 0; i < 40; i++) { await new Promise((r) => requestAnimationFrame(r)); if (i % 4 === 0) o.push([+l.x.toFixed(2), +l.z.toFixed(2), l.swinging, l.holding, l.slash && [+l.slash.x.toFixed(2), +l.slash.z.toFixed(2)]]); } return o; });
console.log("trace", JSON.stringify(tr));
await p.screenshot({ path: `${OUT}/0b-swing.png` });
await p.waitForTimeout(1800);
console.log("swung", JSON.stringify(await arm()));
await p.screenshot({ path: `${OUT}/1-hit.png` });
console.log("done errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
