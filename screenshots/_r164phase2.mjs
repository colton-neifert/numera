// Brief 20 phase 7b QA: Ashmaw phase 2 - lava slam ring (jump it) and ember rain (dark circles first).
import { chromium } from "playwright";
const OUT = process.env.OUT || "screenshots/run164";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(2000);
const L = (f, a) => p.evaluate(f, a);
const W = (ms) => p.waitForTimeout(ms);
const res = {};
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, hasBombs: true, bombs: 20, heroOutfit: "fire", quests: { leftTown: 1, wayMet: 2 } }); g.enter("crater"); });
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 60000 });
await W(4000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
const A = await L(() => window.__ashmaw.ARENA);
const shot = async (name, c, wait = 2200) => { await L((c) => window.__controlsTest.setShot(c), c); await W(wait); await p.screenshot({ path: `${OUT}/${name}.png` }); };
for (let k = 0; k < 2; k++) { await L((a) => { window.__gameTest.live().warpTo = { x: 0, z: a.z + 10 }; }, A); await W(1200); }
await W(2500);
res.wake = await L(() => window.__ashmaw.brain.st);
const cam = { x: -3, y: 17, z: A.z + 13, lx: 0, ly: 0, lz: A.z - 1 };
await L((c) => window.__controlsTest.setShot(c), cam);
// slam: he jumps to the middle, the line blinks, the crack ring runs out
await W(2000);
await L(() => { const br = window.__ashmaw.brain; br.hp = 4; br.st = "crouch"; br.slam = true; br.t = 0; const o = window.__gameTest.live(); o.x = 6; o.z = window.__ashmaw.ARENA.z + 0.5; });
await p.waitForFunction(() => window.__ashmaw.brain.st === "slamTell", null, { timeout: 20000 });
await p.screenshot({ path: `${OUT}/p7b-slam-tell.png` });
res.tell = await L(() => ({ st: window.__ashmaw.brain.st, x: window.__ashmaw.brain.x, z: window.__ashmaw.brain.z, hint: window.__gameTest.live().hint }));
await p.waitForFunction(() => window.__ashmaw.brain.st === "slamRing" && window.__ashmaw.brain.t > 0.6, null, { timeout: 20000 });
await p.screenshot({ path: `${OUT}/p7b-slam-ring.png` });
await p.waitForFunction(() => window.__ashmaw.brain.st !== "slamRing", null, { timeout: 20000 });
res.ring = await L(() => ({ slams: window.__ashmaw.ashStats.slams, ringHits: window.__ashmaw.ashStats.ringHits, hp: window.__gameTest.get().hp }));
// ember rain: howl, dark circles, glowing rocks land
await W(1500);
await L(() => { const br = window.__ashmaw.brain; br.st = "howl"; br.t = 0; br.x = 0; br.z = window.__ashmaw.ARENA.z - 4; br.yaw = 0; });
await p.waitForFunction(() => window.__ashmaw.brain.rain.length > 0, null, { timeout: 20000 });
await W(500);
await p.screenshot({ path: `${OUT}/p7b-ember-shadows.png` });
res.rain = await L(() => window.__ashmaw.brain.rain.map((e) => ({ d: Math.hypot(e.x - window.__gameTest.live().x, e.z - window.__gameTest.live().z).toFixed(1) })));
await p.waitForFunction(() => window.__ashmaw.brain.rain.length === 0, null, { timeout: 20000 });
res.embers = await L(() => ({ n: window.__ashmaw.ashStats.embers, hits: window.__ashmaw.ashStats.emberHits, howls: window.__ashmaw.ashStats.howls }));
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
