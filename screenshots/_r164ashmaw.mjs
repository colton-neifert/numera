// Brief 20 phase 7a QA: Ashmaw's arena + fight in the Cinder Pit's last room.
// sleeps -> wakes when you step on the island -> breath (shield) -> bomb in the mouth -> down -> sword on the core
// -> phase 2 (blue mane) -> crumble -> heart container + jewel on the island. Also: lava ring pops you back.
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
// 1. the room from the bridge foot: he sleeps on the island
for (let k = 0; k < 2; k++) { await L((a) => { window.__gameTest.live().warpTo = { x: 0, z: a.z + 20 }; }, A); await W(1500); }
res.sleep = await L(() => window.__ashmaw.brain.st);
await shot("p7-arena-sleep", { x: -2, y: 10, z: A.z + 28, lx: 0, ly: 1.5, lz: A.z });
// 2. lava ring: step in -> hurt + popped back
await L((a) => { const l = window.__gameTest.live(); l.x = 5; l.z = a.z + 15; }, A);
await W(800);
res.lava = await L(() => ({ n: window.__ashmaw.ashStats.lava, z: window.__gameTest.live().z, hint: window.__gameTest.live().hint }));
// 3. step on the island: he wakes
for (let k = 0; k < 2; k++) { await L((a) => { window.__gameTest.live().warpTo = { x: 0, z: a.z + 10 }; }, A); await W(1200); }
await W(2500);
res.wake = await L(() => ({ st: window.__ashmaw.brain.st, title: window.__gameTest.live().bossTitle, max: window.__gameTest.live().bossMax }));
await L(() => { const br = window.__ashmaw.brain; br.x = 0; br.z = window.__ashmaw.ARENA.z - 3; br.yaw = 0; });
await shot("p7-ashmaw-awake", { x: -2.5, y: 2.4, z: A.z + 12.5, lx: 0, ly: 3.0, lz: A.z - 3 });
// 4. force a breath: rear then breath (hero in front, shield up)
await L(() => { const br = window.__ashmaw.brain; const A = window.__ashmaw.ARENA; br.x = 0; br.z = A.z - 3; br.yaw = 0; br.st = "rear"; br.t = 0; br.hurtCool = 0; const o = window.__gameTest.live(); o.x = 0.5; o.z = A.z + 8; o.yaw = 0; });
await W(1000);
res.breathDbg0 = await L(() => window.__ashmaw.brain.dbg);
res.breathHit = await L(() => ({ hits: window.__ashmaw.ashStats.breathHits, hp: window.__gameTest.get().hp }));
// a clean shot of the flame (no red hurt flash): the hero steps out of the cone first
await L((c) => window.__controlsTest.setShot(c), { x: -15, y: 5, z: A.z + 2.5, lx: 0, ly: 2.2, lz: A.z + 2.5 });
await W(1200);
await L(() => { const br = window.__ashmaw.brain; br.st = "breath"; br.t = 0.1; const o = window.__gameTest.live(); o.god = true; o.x = 5; o.z = window.__ashmaw.ARENA.z + 4; });
await shot("p7-ashmaw-breath", { x: -15, y: 5, z: A.z + 2.5, lx: 0, ly: 2.2, lz: A.z + 2.5 }, 450);
await L(() => { window.__gameTest.live().god = false; });
res.breath = await L(() => ({ hits: window.__ashmaw.ashStats.breathHits, hp: window.__gameTest.get().hp }));
// 5. bomb into the mouth (placed just in front of the mouth, as if thrown)
await L(() => { const br = window.__ashmaw.brain; br.st = "breath"; br.t = 0.2; });
await W(200);
await L(() => { const o = window.__gameTest.live(); const br = window.__ashmaw.brain; const fx = Math.sin(br.yaw), fz = Math.cos(br.yaw); o.bombs.push({ x: br.x + fx * 5.2, y: 1.2, z: br.z + fz * 5.2, vx: -fx, vy: 0, vz: -fz, fuse: 2, boom: false, spin: 0, bounce: 0 }); });
await W(1200);
res.stun = await L(() => ({ st: window.__ashmaw.brain.st, sw: window.__ashmaw.ashStats.swallows, hint: window.__gameTest.live().hint }));
await shot("p7-ashmaw-down", { x: -3, y: 4.6, z: A.z + 9.5, lx: 0, ly: 1.2, lz: A.z - 2.5 });
// 6. sword: walk next to him and swing (real input: the sword key)
await L(() => { const o = window.__gameTest.live(); const br = window.__ashmaw.brain; o.x = br.x + 2.6; o.z = br.z + 1.2; o.yaw = Math.atan2(o.x - br.x, o.z - br.z); });
// one real key press, then two simulated swings (as in the bat QA)
await L(() => { window.__gameTest.live().holding = "sword"; });
await p.keyboard.down("KeyV"); await W(180); await p.keyboard.up("KeyV"); await W(650);
res.realSwing = await L(() => window.__ashmaw.ashStats.hits);
for (let k = 0; k < 2; k++) {
  await L(() => new Promise((r) => { const l = window.__gameTest.live(); let n = 0; const f = () => { l.swinging = n < 8; l.swingU = 0.45; n++; if (n < 10) requestAnimationFrame(f); else { l.swinging = false; l.swingU = 0; r(); } }; f(); }));
  await W(300);
}
res.hits = await L(() => ({ hp: window.__ashmaw.brain.hp, hits: window.__ashmaw.ashStats.hits, st: window.__ashmaw.brain.st }));
// 7. phase 2 look (mane blue)
await L(() => { const br = window.__ashmaw.brain; br.hp = 4; br.st = "prowl"; br.t = 0; br.x = 0; br.z = window.__ashmaw.ARENA.z - 3; });
await W(600);
await L(() => { const br = window.__ashmaw.brain; br.st = "crouch"; br.t = 0; });
await W(500);
await shot("p7-ashmaw-phase2", { x: -2.5, y: 2.4, z: A.z + 12.5, lx: 0, ly: 3.0, lz: A.z - 3 });
// 8. finish: crumble -> defeated
await L((c) => window.__controlsTest.setShot(c), { x: -3, y: 4.6, z: A.z + 9.5, lx: 0, ly: 1.2, lz: A.z - 2.5 });
await W(1500);
await L(() => { const br = window.__ashmaw.brain; br.hp = 0; br.st = "crumble"; br.t = 0; const o = window.__gameTest.live(); o.x = -3; o.z = window.__ashmaw.ARENA.z + 7; });
await shot("p7-ashmaw-crumble", { x: -3, y: 4.6, z: A.z + 9.5, lx: 0, ly: 1.2, lz: A.z - 2.5 }, 700);
await W(2500);
res.done = await L(() => ({ st: window.__ashmaw.brain.st, t: window.__ashmaw.brain.t, heroHp: window.__gameTest.get().hp, x: window.__gameTest.live().x, z: window.__gameTest.live().z, story: window.__gameTest.live().story, q: window.__gameTest.get().quests.ashmaw, maxHp: window.__gameTest.get().maxHp, banner: window.__gameTest.live().banner }));
await W(1500);
await shot("p7-jewel", { x: -2, y: 4, z: A.z + 9, lx: 0, ly: 1, lz: A.z });
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
