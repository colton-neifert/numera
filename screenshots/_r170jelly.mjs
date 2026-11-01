// Brief 20 phase 9g QA (Drift Jellies) - based on 9f: the Water Gates (Reed Crypt room 10). Full channel: swim to the far curb, can't climb out.
// Real sword presses (V) at the wheels: 5 (wrong, says 5), 3 (says 3 + 5 = 8), 5 again (shut, says 3), 6 -> 3 + 6 = 9:
// the water drains; the causeway shows; walk across it (real input) to the far bank and the gold chest.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run170"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "button.bg-black{display:none!important}" });
await p.waitForTimeout(1500);
const L = (f, a) => p.evaluate(f, a);
const W = (ms) => p.waitForTimeout(ms);
const res = { hints: [] };
const shot = (c) => L((c) => window.__controlsTest.setShot(c), c);
const st = () => L(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), swim: l.swim, near: l.nearChest }; });
const walk = async (tx, tz, ms) => { await L(([tx, tz]) => { window.__walkT = { tx, tz }; const f = () => { const t = window.__walkT; if (!t) return; const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z)); requestAnimationFrame(f); }; f(); }, [tx, tz]); await p.keyboard.down("w"); await W(ms); await p.keyboard.up("w"); await L(() => { window.__walkT = null; }); };
const hintNow = () => L(() => document.body.innerText.match(/(Drift Jelly[^\n]*|Bzzt[^\n]*)/)?.[0] || "");
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "iron", hp: 40, gems: { ...g.get().gems, ruby: true }, worldsCleared: ["crater"], quests: { leftTown: 1, wayMet: 3, heard_marsh: 1, hook: 1 } }); g.enter("marsh"); });
await W(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
await L(() => { const rt = window.__controlsTest.puzzle(); rt.platesOn = true; rt.switchOn = true; rt.hasKey = true; rt.switch2On = true; rt.eyeOn = true; rt.opened.add("foes"); });
const H = await L(async () => { const m = await import("/src/game/world3d/swirlPool.ts"); return m.JELLY_HOMES; });
const J = () => L(() => window.__jellies.list().map((j) => ({ x: +j.x.toFixed(2), z: +j.z.toFixed(2), alive: j.alive })));
await L(() => window.__gameTest.set({ holding: "sword" }));
// room 9: stand 6 m from the jelly at H[5] and wait - it drifts toward you
const j5 = H[5];
await L((j) => { window.__gameTest.live().warpTo = { x: j.x, z: j.z + 6 }; }, j5); await W(2500);
const before = (await J())[5];
await W(2500);
const after = (await J())[5];
res.drift = { before, after };
res.hints.push(await hintNow());
await shot({ x: j5.x + 3, y: 2.6, z: j5.z + 9, lx: j5.x, ly: 1.2, lz: j5.z }); await W(1500);
await p.screenshot({ path: `${OUT}/p9g-jellies.png` });
await shot(null);
// walk into it (real input): a zap
const hp0 = await L(() => window.__gameTest.get().hp);
const a = (await J())[5];
await walk(a.x, a.z, 1800);
await W(400);
res.zap = { hp0, hp1: await L(() => window.__gameTest.get().hp), stats: await L(() => ({ ...window.__jellies.jellyStats })) };
res.hints.push(await hintNow());
// step back 1.8 m, face it and press V (real sword)
await W(1500);
const c = (await J())[5];
await L((c) => { const l = window.__gameTest.live(); l.warpTo = { x: c.x, z: c.z + 1.6 }; }, c); await W(900);
const c2 = (await J())[5];
await L((c) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(c.x - l.x), -(c.z - l.z)); }, c2);
await shot({ x: c2.x + 3.5, y: 2.4, z: c2.z + 4.5, lx: c2.x, ly: 1.1, lz: c2.z + 0.6 });
await p.keyboard.press("v"); await W(250);
await p.screenshot({ path: `${OUT}/p9g-pop.png` });
await W(900);
await shot(null);
res.pop = { alive: (await J())[5].alive, stats: await L(() => ({ ...window.__jellies.jellyStats })), coins: await L(() => window.__gameTest.get().coins) };
// room 7 view
const j0 = H[0];
await L((j) => { window.__gameTest.live().warpTo = { x: j.x + 4, z: j.z + 10 }; }, j0); await W(2500);
await shot({ x: j0.x + 6, y: 3.5, z: j0.z + 14, lx: j0.x, ly: 1.2, lz: j0.z - 6 }); await W(1500);
await p.screenshot({ path: `${OUT}/p9g-room7.png` });
console.log(JSON.stringify(res), "errors", errs.length, errs.slice(0, 2).join(" | "));
await b.close();
