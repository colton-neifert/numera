// Brief 20 phase 6f QA: the tutorial lava stream + bridge in the Cinder Pit (rock pops, burn + pop back, bridge safe).
import { chromium } from "playwright";
const OUT = process.env.OUT || "screenshots/run163";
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
const res = {};
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "fire", quests: { leftTown: 1, wayMet: 2 } }); g.enter("crater"); });
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 60000 });
await p.waitForTimeout(4000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(600); }
const S = await L(() => window.__lavaBridge.STREAM);
// stand on the bridge
for (let k = 0; k < 2; k++) { await L((z) => { window.__gameTest.live().warpTo = { x: 0, z: z + 5 }; }, S.z); await p.waitForTimeout(1500); }
await L((z) => window.__controlsTest.setShot({ x: 9, y: 5.5, z: z + 8, lx: 0, ly: 0.3, lz: z }), S.z);
await p.waitForTimeout(3000);
await p.screenshot({ path: `${OUT}/p6-bridge.png` });
// wait for a rock to be mid-fall and shoot it
await L(() => new Promise((r) => { const f = () => { const u = (window.__gameTest.live().playT % 4.6) / 4.6; if (u > 0.14 && u < 0.24) r(); else requestAnimationFrame(f); }; f(); }));
await p.screenshot({ path: `${OUT}/p6-bridge-rock.png` });
await p.waitForTimeout(1500);
res.rockPops = await L(() => window.__lavaBridge.bridgeStats.rockPops);
await L(() => window.__controlsTest.setShot(null));
// walk across ON the bridge: no burn
await L((z) => { const l = window.__gameTest.live(); l.x = 0; l.z = z + 2.5; }, S.z);
await p.waitForTimeout(500);
await L(async (z) => { const l = window.__gameTest.live(); for (let i = 0; i <= 25; i++) { l.x = 0; l.z = z + 2.5 - i * 0.2; await new Promise((r) => requestAnimationFrame(r)); } }, S.z);
res.burnsOnBridge = await L(() => window.__lavaBridge.bridgeStats.burns);
// step into the stream off the bridge
await L((z) => { const l = window.__gameTest.live(); l.x = 6; l.z = z + 3; }, S.z);
await p.waitForTimeout(800);
res.hp0 = await L(() => window.__gameTest.get().hp);
await L((z) => { const l = window.__gameTest.live(); l.x = 6; l.z = z; }, S.z);
await p.waitForTimeout(800);
res.hp1 = await L(() => window.__gameTest.get().hp);
res.burns = await L(() => window.__lavaBridge.bridgeStats.burns);
res.after = await L((z) => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), dz: +(l.z - z).toFixed(2) }; }, S.z);
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
