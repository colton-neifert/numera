// Brief 20 phase 9c QA: the Current Room (Reed Crypt room 4). The ring current carries a swimmer round (no input);
// the Snapjaws: a front hit clanks, a hit from behind pops them (a swing set mid-cut, as _r163bat.mjs does); the south door holds until all four
// are beaten, then opens; the gold chest on the island is in reach. Then the old-save case: back in the room after
// beating them, they stay beaten.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run166"; fs.mkdirSync(OUT, { recursive: true });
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
const st = () => L(() => { const l = window.__gameTest.live(); const rt = window.__controlsTest.puzzle(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), swim: l.swim, foes: rt.opened.has("foes"), hp: window.__gameTest.get().hp, coins: window.__gameTest.get().coins }; });
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "iron", hp: 40, gems: { ...g.get().gems, ruby: true }, worldsCleared: ["crater"], quests: { leftTown: 1, wayMet: 3, heard_marsh: 1 } }); g.enter("marsh"); });
await W(5000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
await L(() => { const rt = window.__controlsTest.puzzle(); rt.platesOn = true; rt.switchOn = true; rt.hasKey = true; rt.switch2On = true; rt.eyeOn = true; });
const R = await L(async () => { const m = await import("/src/game/world3d/swirlPool.ts"); return m.RING; });
const crabs = () => L(() => window.__snapjaws.crabs().map((c) => ({ x: +c.x.toFixed(2), z: +c.z.toFixed(2), f: +c.f.toFixed(2), alive: c.alive, stuck: +c.stuckT.toFixed(2) })));
// a sword swing as the game sets it mid-cut (the pattern of _r163bat.mjs): swinging with swingU in the hit window
const swing = () => L(() => new Promise((r) => { const l = window.__gameTest.live(); const until = performance.now() + 260; const f = () => { l.swinging = true; l.swingU = 0.45; if (performance.now() < until) requestAnimationFrame(f); else { l.swinging = false; l.swingU = 0; r(); } }; f(); }));
const stats = () => L(() => ({ ...window.__snapjaws.snapStats }));
await L((R) => { window.__gameTest.live().warpTo = { x: 0, z: R.z + 17 }; }, R);
await W(3000);
const wide = { x: 14, y: 15, z: R.z + 20, lx: 0, ly: 0, lz: R.z - 1 };
await shot(wide); await W(1500);
await p.screenshot({ path: `${OUT}/p9c-room.png` });
await shot(null);
// the door holds while the Snapjaws are about
res.doorShut = await L(async () => { const m = await import("/src/game/world3d/puzzles.ts"); const d = m.PUZZLES.marsh.doors.find((d) => d.id === "wdFoes"); return { need: d.need, open: m.doorOpen(window.__controlsTest.puzzle(), d) }; });
// walk into the shut door (real input): it holds
await L((R) => { window.__gameTest.live().warpTo = { x: 0, z: R.z - 28 }; }, R); await W(1500);
{ await L(() => { window.__walkT = { tx: 0, tz: -262 }; const f = () => { const t = window.__walkT; if (!t) return; const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z)); requestAnimationFrame(f); }; f(); }); await p.keyboard.down("w"); await W(3500); await p.keyboard.up("w"); await L(() => { window.__walkT = null; }); res.held = (await st()).z; }
res.doorHint = await L(() => (document.body.innerText.match(/Beat the Snapjaws[^\n]*/) || [""])[0]);
// the current: drop into the channel and let go; it carries him round
await L((R) => { window.__gameTest.live().warpTo = { x: R.x + (R.r0 + R.r1) / 2, z: R.z }; }, R);
await W(1500);
const a0 = await st();
await W(2500);
const a1 = await st();
const ang = (s) => Math.atan2(s.z - R.z, s.x - R.x);
res.current = { swim: a0.swim, from: [a0.x, a0.z], to: [a1.x, a1.z], turned: +(ang(a1) - ang(a0)).toFixed(2), r: +Math.hypot(a1.x - R.x, a1.z - R.z).toFixed(2) };
await shot({ x: a1.x + 4, y: 3.5, z: a1.z + 5, lx: a1.x, ly: 0, lz: a1.z }); await W(900);
await p.screenshot({ path: `${OUT}/p9c-current.png` });
await shot(null);
// a Snapjaw from the front: clank
let cs = await crabs();
await L(([c]) => { const l = window.__gameTest.live(); const fx = Math.sin(c.f), fz = Math.cos(c.f); l.warpTo = { x: c.x + fx * 1.5, z: c.z + fz * 1.5 }; }, [cs[0]]);
await W(700);
await L(([c]) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(c.x - l.x), -(c.z - l.z)); }, [cs[0]]);
await shot({ x: cs[0].x + 3.2, y: 2.4, z: cs[0].z + 3.4, lx: cs[0].x, ly: 0.4, lz: cs[0].z }); await W(500);
await p.screenshot({ path: `${OUT}/p9c-snapjaw.png` });
await shot(null);
await swing(); await W(900);
res.front = await stats();
// each from behind: warp behind it, face it, swing
for (let k = 0; k < 4; k++) {
  for (let tries = 0; tries < 4; tries++) {
    cs = await crabs();
    const c = cs[k];
    if (!c.alive) break;
    await L(([c]) => { const l = window.__gameTest.live(); const fx = Math.sin(c.f), fz = Math.cos(c.f); l.warpTo = { x: c.x - fx * 1.3, z: c.z - fz * 1.3 }; }, [c]);
    await W(250);
    await L(([c]) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(c.x - l.x), -(c.z - l.z)); }, [c]);
    await swing(); await W(500);
  }
}
res.after = await stats();
res.crabs = (await crabs()).map((c) => c.alive);
await W(800);
res.doorOpen = await L(async () => { const m = await import("/src/game/world3d/puzzles.ts"); const d = m.PUZZLES.marsh.doors.find((d) => d.id === "wdFoes"); return m.doorOpen(window.__controlsTest.puzzle(), d); });
res.hint = await L(() => (document.body.innerText.match(/(All the Snapjaws[^\n]*|Clank[^\n]*)/) || [""])[0]);
await L((R) => { window.__gameTest.live().warpTo = { x: 0, z: R.z + 1.15 }; }, R);
await W(1500);
res.nearChest = await L(() => window.__gameTest.live().nearChest);
res.chestLocked = await L(() => window.__gameTest.live().nearChestLocked); // reachable and not locked (opening is the shared chest code)
await shot({ x: 4, y: 4, z: R.z + 7, lx: 0, ly: 0.3, lz: R.z }); await W(1200);
await p.screenshot({ path: `${OUT}/p9c-chest.png` });
await shot({ x: 0, y: 4.5, z: R.z - 26, lx: 0, ly: 1, lz: R.z - 34.6 }); await W(1500);
await p.screenshot({ path: `${OUT}/p9c-door-open.png` });
await shot(null);
// walk through the opened south door (real input)
await L((R) => { window.__gameTest.live().warpTo = { x: 0, z: R.z - 30 }; }, R); await W(1500);
{ await L(() => { window.__walkT = { tx: 0, tz: -262 }; const f = () => { const t = window.__walkT; if (!t) return; const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z)); requestAnimationFrame(f); }; f(); }); await p.keyboard.down("w"); await W(4000); await p.keyboard.up("w"); await L(() => { window.__walkT = null; }); res.through = await st(); }
// leave the room and come back: they stay beaten
await L((R) => { window.__gameTest.live().warpTo = { x: 0, z: R.z + 80 }; }, R); await W(1500);
await L((R) => { window.__gameTest.live().warpTo = { x: 0, z: R.z + 17 }; }, R); await W(1500);
res.back = (await crabs()).map((c) => c.alive);
res.final = await st();
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
