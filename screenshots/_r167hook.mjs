// Brief 20 phase 9d QA: the Hookshot Room (Reed Crypt room 6). A moat runs wall to wall; swimming to the far curb
// you can't climb out (it says so); walk through the waterfall to the big chest, open it (real F + quiz) and get the
// HOOKSHOT; hold it, face the far bank roughly (aim assist catches the ring), V: the hook pulls you over. Swimming
// back to the near bank still works (no stuck). Old save holding the hook from Sun Hollow: the chest counts as taken.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run167"; fs.mkdirSync(OUT, { recursive: true });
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
const res = {};
const shot = (c) => L((c) => window.__controlsTest.setShot(c), c);
const st = () => L(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), swim: l.swim, hint: l.hint, near: l.nearChest }; });
const walk = async (tx, tz, ms) => { await L(([tx, tz]) => { window.__walkT = { tx, tz }; const f = () => { const t = window.__walkT; if (!t) return; const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z)); requestAnimationFrame(f); }; f(); }, [tx, tz]); await p.keyboard.down("w"); await W(ms); await p.keyboard.up("w"); await L(() => { window.__walkT = null; }); };
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "iron", hp: 40, gems: { ...g.get().gems, ruby: true }, worldsCleared: ["crater"], quests: { leftTown: 1, wayMet: 3, heard_marsh: 1 } }); g.enter("marsh"); });
await W(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
await L(() => { const rt = window.__controlsTest.puzzle(); rt.platesOn = true; rt.switchOn = true; rt.hasKey = true; rt.switch2On = true; rt.eyeOn = true; rt.opened.add("foes"); });
const S = await L(async () => { const m = await import("/src/game/world3d/swirlPool.ts"); return { MOAT: m.MOAT, CURB: m.CURB, RINGS: m.HOOK_RINGS, CHEST: m.HOOK_CHEST, FALL: m.HOOK_FALL }; });
const M = S.MOAT;
await L((M) => { window.__gameTest.live().warpTo = { x: -6, z: M.z + 16 }; }, M); await W(3000);
await shot({ x: -14, y: 9, z: M.z + 24, lx: 4, ly: 0, lz: M.z - 2 }); await W(1500);
await p.screenshot({ path: `${OUT}/p9d-room.png` });
await shot(null);
// 1) no hookshot: swim across and try to climb the far curb (real input)
await L((M) => { window.__gameTest.live().warpTo = { x: -4, z: M.z + M.hz + 1.5 }; }, M); await W(1500);
await walk(-4, M.z - M.hz - 4, 6000);
res.noHook = await st();
res.noHook.hintSeen = await L(() => document.body.innerText.match(/Too high[^\n]*/)?.[0] || window.__gameTest.live().hint || "");
await shot({ x: res.noHook.x + 3, y: 3, z: res.noHook.z + 5, lx: res.noHook.x, ly: 0, lz: res.noHook.z - 1 }); await W(900);
await p.screenshot({ path: `${OUT}/p9d-too-high.png` });
await shot(null);
// 2) back to the near bank by swimming (real input): you can always climb out there
await walk(-4, M.z + M.hz + 4, 9000);
res.backNear = await st();
// 3) through the waterfall to the chest (real input), open it with F + a right answer
await L((S) => { window.__gameTest.live().warpTo = { x: S.FALL.x - 4, z: S.CHEST.z }; }, S); await W(1500);
await shot({ x: S.FALL.x - 6, y: 3.2, z: S.CHEST.z + 5.5, lx: S.CHEST.x, ly: 1, lz: S.CHEST.z }); await W(1200);
await p.screenshot({ path: `${OUT}/p9d-waterfall.png` });
await shot(null);
await walk(S.CHEST.x, S.CHEST.z, 1700);
res.atChest = await st();
res.hint1 = res.noHook.hint;
await p.keyboard.press("f"); await W(1200);
res.quiz = await L(() => window.__gameTest.get().doorKind);
await L(() => window.__gameTest.quiz(true)); await W(4500);
for (let i = 0; i < 8 && (await L(() => Boolean(window.__gameTest.live().getItem || window.__gameTest.live().chestOpen))); i++) { await p.keyboard.press("Space"); await W(700); }
await W(1500);
res.hookQuest = await L(() => window.__gameTest.get().quests.hook);
// 4) hold the hookshot on the near bank, face roughly south (off by ~8 deg), V
await L(() => window.__gameTest.set({ holding: "hook" }));
await L((M) => { window.__gameTest.live().warpTo = { x: 1.2, z: M.z + M.hz + 1.2 }; }, M); await W(1500);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0.14; });
await W(300);
res.aim = await L(() => { const h = window.__hookshot; const a = h.hookAim(); const l = window.__gameTest.live(); return { x: +a.x.toFixed(2), z: +a.z.toFixed(2), wood: a.wood, rings: h.rings(), dungeon: l.dungeon, lock: Boolean(l.lock), holding: l.holding }; });
await shot({ x: 6, y: 4, z: M.z + M.hz + 7, lx: 0, ly: 1, lz: M.z - 3 }); await W(600);
await p.screenshot({ path: `${OUT}/p9d-aim.png` });
res.hookT = [];
for (let k = 0; k < 4; k++) {
  await L(() => { const l = window.__gameTest.live(); l.yaw = 0.14; });
  if (k === 1) await p.screenshot({ path: `${OUT}/p9d-aim.png` });
  await p.keyboard.press("v");
  await W(90);
  const ph = await L(() => { const l = window.__gameTest.live(); return { hook: l.hook ? l.hook.phase : null, away: l.itemsAway, getItem: Boolean(l.getItem), chest: Boolean(l.chestOpen) }; });
  res.hookT.push(ph);
  if (ph.hook) break;
  await W(500);
}
await p.screenshot({ path: `${OUT}/p9d-pull.png` });
for (let i = 0; i < 40 && (await L(() => Boolean(window.__gameTest.live().hook))); i++) await W(200); // wait out the pull (slow software GL)
await W(600);
await shot(null);
res.pulled = await st();
await shot({ x: res.pulled.x + 4, y: 3.5, z: res.pulled.z - 5, lx: res.pulled.x, ly: 0.8, lz: res.pulled.z + 3 }); await W(1000);
await p.screenshot({ path: `${OUT}/p9d-across.png` });
await shot(null);
// 5) walk on south into the next room (real input)
await walk(0, M.z - 30, 3000);
res.onward = await st();
// 6) old save that took the hookshot from Sun Hollow: the chest counts as taken (no second hookshot)
res.oldSaveChestTaken = await L(async () => { const m = await import("/src/game/world3d/puzzles.ts"); const ch = m.PUZZLES.marsh.chests.find((c) => c.id === "whook"); return m.chestAlreadyLooted("marsh", ch); });
res.cavernHookGone = await L(async () => { const m = await import("/src/game/world3d/puzzles.ts"); return m.PUZZLES.cavern.chests.find((c) => c.id === "chook"); });
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
