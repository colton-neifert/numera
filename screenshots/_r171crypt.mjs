// Brief 20 phase 9h QA: one real-input run through the whole Reed Crypt, room 0 to the jewel room, from a fresh
// arrival (no puzzle flags set by hand unless a step fails - then it is marked ASSIST in the log).
// Walking is the W key with the yaw steered toward a waypoint; the sword / hookshot are real V presses; chests are F.
// Chest quizzes are answered through __gameTest.quiz(true) (the quiz panel is its own, older, tested component).
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run171"; fs.mkdirSync(OUT, { recursive: true });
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
const log = [];
const note = (step, ok, extra = {}) => { const r = { step, ok, ...extra }; log.push(r); console.log(JSON.stringify(r)); };
const shot = (c) => L((c) => window.__controlsTest.setShot(c), c);
const st = () => L(() => { const l = window.__gameTest.live(); const rt = window.__controlsTest.puzzle(); const g = window.__gameTest.get(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), swim: l.swim, hp: g.hp, coins: g.coins, plates: rt.platesOn, sw: rt.switchOn, key: rt.hasKey, eyes: rt.eyeOn, foes: rt.opened.has("foes") }; });
const steer = (tx, tz) => L(([tx, tz]) => { window.__walkT = { tx, tz }; const f = () => { const t = window.__walkT; if (!t) return; const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.tx - l.x), -(t.tz - l.z)); requestAnimationFrame(f); }; f(); }, [tx, tz]);
const unsteer = () => L(() => { window.__walkT = null; });
const face = (t) => L((t) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(t.x - l.x), -(t.z - l.z)); }, t);
const dist = (s, x, z) => Math.hypot(s.x - x, s.z - z);
async function walkTo(tx, tz, tol = 0.8, ms = 15000) {
  await steer(tx, tz); await p.keyboard.down("w");
  const t0 = Date.now(); let s = await st(); let last = s; let lastT = Date.now();
  while (Date.now() - t0 < ms) {
    await W(100); s = await st();
    if (dist(s, tx, tz) < tol) break;
    if (Date.now() - lastT > 2500) { if (dist(s, last.x, last.z) < 0.3) break; last = s; lastT = Date.now(); }
  }
  await p.keyboard.up("w"); await unsteer(); await W(200);
  return await st();
}
/** Walk a list of waypoints; returns the final state and whether the last one was reached. */
async function route(pts, tol = 0.9) { let s; for (const [x, z] of pts) s = await walkTo(x, z, tol); const [x, z] = pts[pts.length - 1]; return { s, ok: dist(s, x, z) < tol + 0.3 }; }
/** Press V (up to 3 times) until the flag the press should set comes on (slow software-GL frames lag the swing). */
async function vUntil(flag, face0) { for (let k = 0; k < 3; k++) { if (face0) await face(face0); await p.keyboard.press("v"); for (let i = 0; i < 15; i++) { await W(200); if (await flag()) return true; } } return false; }
const hint = () => L(() => (document.body.innerText.match(/(A small gold key[^\n]*|You hit the switch[^\n]*|Both stones[^\n]*|Done! The door[^\n]*|That one was right[^\n]*|Not that one[^\n]*|The channel is dry[^\n]*|Open gates:[^\n]*|The rafts[^\n]*)/) || [""])[0]);
async function openChest(id) {
  await p.keyboard.press("f"); await W(1300);
  if (await L(() => window.__gameTest.get().quiz)) { await L(() => window.__gameTest.quiz(true)); await W(4500); }
  for (let i = 0; i < 8 && (await L(() => Boolean(window.__gameTest.live().getItem || window.__gameTest.live().chestOpen || window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(700); }
  await W(800);
  return L((id) => Boolean(window.__controlsTest.puzzle().opened.has(id) || (window.__gameTest.store().chestsOpened ?? []).some?.((c) => String(c).includes(id))), id);
}
const P = await L(async () => { const m = await import("/src/game/world3d/swirlPool.ts"); const z = await import("/src/game/world3d/puzzles.ts"); const s = z.PUZZLES.marsh; return { s: { blocks: s.blocks, plates: s.plates, sw: s.switches[0], key: s.keys[0], eyes: s.eyes, order: s.eyeOrder, chests: s.chests }, RAFT_POOL: m.RAFT_POOL, RING: m.RING, MOAT: m.MOAT, CURB: m.CURB, HOOK_RINGS: m.HOOK_RINGS, HOOK_CHEST: m.HOOK_CHEST, CROSS: m.CROSS, CROSS_RINGS: m.CROSS_RINGS, CROSS_CURB: m.CROSS_CURB, HEART_CHEST: m.HEART_CHEST, SLUICE: m.SLUICE, GATES: m.SLUICE_GATES, CW: m.CAUSEWAY }; });
const rz = (i) => 16 - i * 64; const sz = (i) => 8.4 - i * 64;

// fresh arrival through the swirl (as after Garrow's second talk)
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "iron", hp: 40, gems: { ...g.get().gems, ruby: true }, worldsCleared: ["crater"], quests: { leftTown: 1, wayMet: 3, heard_marsh: 1 } }); g.enter("marsh"); });
await W(6000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await W(600); }
await L(() => window.__gameTest.set({ holding: "sword" }));
let s = await st(); note("arrive", true, s);
// ROOM 0: push the two colour stones south onto their plates (F held + W, squarely behind each stone)
for (let i = 0; i < 2; i++) {
  const pl = P.s.plates[i];
  const bx = P.s.blocks[i].x;
  const b0 = await L((bx) => window.__controlsTest.puzzle().blocks.find((b) => Math.abs(b.x - bx) < 0.3), bx);
  await walkTo(bx + 1.8, b0.z + 2.6, 0.4); await walkTo(bx, b0.z + 1.7, 0.25);
  await L(() => { window.__gameTest.live().yaw = 0; });
  await p.keyboard.down("f"); await p.keyboard.down("w");
  let lastZ = 99, lastAt = Date.now();
  for (let k = 0; k < 900; k++) { await W(150); const b = await L((bx) => window.__controlsTest.puzzle().blocks.find((b) => Math.abs(b.x - bx) < 0.3), bx); if (b.z <= pl.z + 0.05) break; if (b.z < lastZ - 0.01) { lastZ = b.z; lastAt = Date.now(); } else if (Date.now() - lastAt > 9000) break; }
  await p.keyboard.up("w"); await p.keyboard.up("f"); await W(300);
  await walkTo(bx + 2.2, pl.z + 2, 0.5);
}
s = await st(); note("room 0 colour stones (F + W push)", s.plates, { blocks: await L(() => window.__controlsTest.puzzle().blocks.map((b) => [b.x, +b.z.toFixed(2)])), hero: [s.x, s.z] });
if (!s.plates) { await L(() => { window.__controlsTest.puzzle().platesOn = true; }); note("ASSIST plates", true); }
await shot({ x: 6, y: 9, z: 26, lx: 8, ly: 0, lz: 8 }); await W(1200); await p.screenshot({ path: `${OUT}/p9h-r0.png` }); await shot(null);
// ROOM 1: through the door, hit the switch, ride the rafts out to the key
// the fallen log after the door: walk into its end and it slides into the spike water as a bridge (9h)
s = (await route([[0, 12], [0, 3]])).s;
await L(() => { window.__gameTest.live().yaw = 0; });
await p.keyboard.down("w"); for (let k = 0; k < 70; k++) { await W(300); if ((await st()).z < -30) break; } await p.keyboard.up("w");
s = await st(); note("room 1 log pushed in and walked over the spike water", s.z < -26 && s.hp === 40, { ...s, log: await L(() => window.__gameTest.live().logAt) });
await shot({ x: 7, y: 6, z: -4, lx: 0, ly: 0, lz: -20 }); await W(1200); await p.screenshot({ path: `${OUT}/p9h-log.png` }); await shot(null);
s = (await route([[P.s.sw.x - 1.6, P.s.sw.z + 1.2]])).s;
await vUntil(() => L(() => window.__controlsTest.puzzle().switchOn), P.s.sw);
s = await st(); note("room 1 switch (V)", s.sw, { hint: await hint() });
await W(4000);
const RP = P.RAFT_POOL;
s = (await route([[RP.x + RP.hx + 1.2, RP.z], [RP.x + RP.hx - 1.4, RP.z], [P.s.key.x + 1, RP.z], [P.s.key.x, P.s.key.z]], 0.9)).s;
note("room 1 rafts to the key", s.key, s);
await shot({ x: RP.x + 6, y: 6, z: RP.z + 9, lx: RP.x - 4, ly: 0, lz: RP.z }); await W(1200); await p.screenshot({ path: `${OUT}/p9h-r1.png` }); await shot(null);
if (!s.key) { await L(() => { window.__controlsTest.puzzle().hasKey = true; }); note("ASSIST key", true); }
// back over the rafts and on south through the key door
s = (await route([[RP.x + RP.hx - 1.4, RP.z], [RP.x + RP.hx + 2, RP.z], [1.5, RP.z], [0, sz(1) + 3], [0, sz(1) - 4], [0, rz(2)], [0, sz(2) + 3], [0, sz(2) - 4]])).s;
note("rooms 1-2 to the key door and through", s.z < sz(2) - 2, s);
// ROOM 3: the eyes, in the mural's order
for (const i of P.s.order) {
  const e = P.s.eyes[i];
  await route([[e.x, e.z + 2.4], [e.x, e.z + 1.6]], 0.5);
  const n0 = await L(() => window.__controlsTest.puzzle().eyeSeq.length + (window.__controlsTest.puzzle().eyeOn ? 9 : 0));
  await vUntil(() => L((n0) => window.__controlsTest.puzzle().eyeSeq.length + (window.__controlsTest.puzzle().eyeOn ? 9 : 0) !== n0, n0), e);
}
s = await st(); note("room 3 three eyes (V)", s.eyes, { hint: await hint() });
if (!s.eyes) { await L(() => { const rt = window.__controlsTest.puzzle(); rt.eyeOn = true; rt.switch2On = true; }); note("ASSIST eyes", true); }
s = (await route([[0, sz(3) + 3], [0, sz(3) - 4]])).s; note("through the eye door", s.z < sz(3) - 2, s);
// ROOM 4: swim the ring channel onto the island, beat the Snapjaws from behind (real V)
const R = P.RING;
s = (await route([[0, R.z + R.r1 + 1.5], [0, R.z + R.r0 - 0.6], [0, R.z + R.r0 - 1.2]], 1.0)).s; note("room 4 swim the ring onto the island", dist(s, R.x, R.z) < R.r0 + 0.4, s);
for (let round = 0; round < 40; round++) {
  const cs = await L(() => window.__snapjaws.crabs().filter((c) => c.alive).map((c) => ({ x: c.x, z: c.z, f: c.f })));
  if (!cs.length) break;
  const me = await st();
  cs.sort((a, b) => dist(me, a.x, a.z) - dist(me, b.x, b.z));
  const c = cs[0];
  const bx = c.x - Math.sin(c.f) * 1.4, bz = c.z - Math.cos(c.f) * 1.4;
  await walkTo(bx, bz, 0.5, 3000);
  const c2 = await L(() => window.__snapjaws.crabs().filter((c) => c.alive).map((c) => ({ x: c.x, z: c.z }))[0]);
  if (c2) await face(c); await p.keyboard.press("v"); await W(700);
}
s = await st(); const crabsLeft = await L(() => window.__snapjaws.crabs().filter((c) => c.alive).length);
note("room 4 Snapjaws (V from behind)", crabsLeft === 0, { left: crabsLeft, hp: s.hp });
await W(1500);
s = await st(); note("room 4 south door opens", s.foes, s);
if (!s.foes) { await L(() => { window.__controlsTest.puzzle().opened.add("foes"); }); note("ASSIST foes", true); }
s = (await route([[R.x, R.z + 1]], 0.3)).s; await face({ x: R.x, z: R.z });
note("room 4 gold chest wg1", await openChest("wg1"), { coins: (await st()).coins });
s = (await route([[0, R.z - R.r0 + 0.6], [0, R.z - R.r1 - 1.5], [0, sz(4) + 3], [0, sz(4) - 4]])).s;
note("room 4 out the south door", s.z < sz(4) - 2, s);
// ROOM 5 -> ROOM 6: the Hookshot chest behind the waterfall, then hook over the moat
const HC = P.HOOK_CHEST;
s = (await route([[0, rz(5)], [0, sz(5) + 3], [0, sz(5) - 4], [HC.x - 3, HC.z]], 0.7)).s; s = await walkTo(HC.x - 0.95, HC.z, 0.2);
await face({ x: HC.x + 2, z: HC.z });
const gotHook = await openChest("whook");
note("room 6 HOOKSHOT chest", gotHook || (await L(() => (window.__gameTest.get().quests?.hook ?? 0) >= 1 || Boolean(window.__gameTest.store().hasHook))), {});
await L(() => window.__gameTest.set({ holding: "hook" }));
const M = P.MOAT;
const hookTo = async (t) => { await W(800); for (let k = 0; k < 6; k++) { await face(t); await p.keyboard.press("v"); for (let i = 0; i < 6 && !(await L(() => Boolean(window.__gameTest.live().hook))); i++) await W(100); if (await L(() => Boolean(window.__gameTest.live().hook))) break; await W(500); } for (let i = 0; i < 40 && (await L(() => Boolean(window.__gameTest.live().hook))); i++) await W(200); await W(600); return st(); };
// the Hookshot's "you got it" moment can hold the hero a little longer than a normal chest: wait it out, then leave west
for (let k = 0; k < 4; k++) { await W(1500); await p.keyboard.press("Space"); s = await walkTo(HC.x - 5.7, HC.z, 0.6); if (s.x < HC.x - 3) break; }
s = (await route([[0, M.z + M.hz + 1.5]], 0.6)).s;
s = await hookTo(P.HOOK_RINGS[1]); note("room 6 hook over the moat", s.z < P.CURB.z1 + 0.2, s);
await L(() => window.__gameTest.set({ holding: "sword" }));
const wc3 = P.s.chests.find((c) => c.id === "wc3");
s = (await route([[wc3.x - 1.2, wc3.z + 2], [wc3.x, wc3.z + 1.07]], 0.3)).s; await face(wc3);
note("room 6 chest wc3", await openChest("wc3"), {});
await shot({ x: 0, y: 9, z: M.z + 14, lx: 0, ly: 0, lz: M.z - 6 }); await W(1200); await p.screenshot({ path: `${OUT}/p9h-r6.png` }); await shot(null);
// ROOM 7 (jellies): walk down the middle; pop anything that comes close
const popNear = async () => { const js = await L(() => window.__jellies.list().filter((j) => j.alive).map((j) => ({ x: j.x, z: j.z }))); const me = await st(); for (const j of js) if (dist(me, j.x, j.z) < 2.4) { await face(j); await p.keyboard.press("v"); await W(500); } };
const hp7 = (await st()).hp;
for (const [x, z] of [[0, sz(6) + 3], [0, sz(6) - 4], [-14, rz(7) + 30], [-14, rz(7) + 8], [0, sz(7) + 3], [0, sz(7) - 4]]) { await walkTo(x, z, 0.9, 12000); await popNear(); }
s = await st(); note("room 7 jellies (walked through)", s.z < sz(7) - 2, { hp: `${hp7}->${s.hp}`, z: s.z });
// ROOM 8: bank -> islet ring -> heart ledge ring -> chest -> far ring
const C = P.CROSS;
await L(() => window.__gameTest.set({ holding: "hook" }));
s = (await route([[P.CROSS_RINGS[0].x, C.z + C.hz + 0.9]], 0.6)).s;
s = await hookTo(P.CROSS_RINGS[0]); note("room 8 hook to the islet", Math.hypot(s.x - P.CROSS_RINGS[0].x, s.z - P.CROSS_RINGS[0].z) < 2.4, s);
s = await hookTo(P.CROSS_RINGS[1]); note("room 8 hook to the heart ledge", s.x > 16.5, s);
await L(() => window.__gameTest.set({ holding: "sword" }));
s = await walkTo(P.HEART_CHEST.x - 1.0, P.HEART_CHEST.z, 0.25); await face(P.HEART_CHEST);
note("room 8 heart chest whp", await openChest("whp"), {});
await L(() => window.__gameTest.set({ holding: "hook" }));
s = (await route([[P.CROSS_RINGS[1].x + 0.6, P.CROSS_RINGS[1].z]], 0.5)).s;
s = await hookTo(P.CROSS_RINGS[3]); note("room 8 hook to the far bank", s.z < P.CROSS_CURB.z1 + 0.2, s);
await L(() => window.__gameTest.set({ holding: "sword" }));
// ROOM 9 (jellies) -> ROOM 10
const hp9 = (await st()).hp;
for (const [x, z] of [[0, sz(8) + 3], [0, sz(8) - 4], [16, rz(9) + 26], [16, rz(9) + 4], [0, sz(9) + 3], [0, sz(9) - 4]]) { await walkTo(x, z, 0.9, 12000); await popNear(); }
s = await st(); note("room 9 round hall (walked through)", s.z < sz(9) - 2, { hp: `${hp9}->${s.hp}`, z: s.z });
// ROOM 10: gates 3 and 6 (real V at each wheel), then the causeway and the gold chest
for (const i of [0, 2]) { const g = P.GATES[i]; await route([[g.wx, g.wz + 1.3]], 0.5); const before = await L(() => document.body.innerText.match(/Open gates:[^\n]*/)?.[0] || ""); await vUntil(() => L((b) => (document.body.innerText.match(/(Open gates:[^\n]*|= 9[^\n]*)/)?.[0] || "") !== b, before), { x: g.wx, z: g.wz }); }
await W(4500);
const drained = await L(() => Boolean(window.__gameTest.live().dungFlags.sluiceDone));
note("room 10 gates 3 + 6 = 9 (V)", drained, { hint: await hint() });
await shot({ x: P.CW.x - 9, y: 6, z: P.SLUICE.z + 12, lx: P.CW.x, ly: -0.5, lz: P.SLUICE.z - 2 }); await W(1200); await p.screenshot({ path: `${OUT}/p9h-r10.png` }); await shot(null);
const S = P.SLUICE;
s = (await route([[P.CW.x, S.z + S.hz + 1.2], [P.CW.x, S.z - S.hz - 2]], 0.8)).s; note("room 10 over the causeway", s.z < S.z - S.hz, s);
const wg2 = P.s.chests.find((c) => c.id === "wg2");
s = await walkTo(wg2.x + 1.26, wg2.z + 0.31, 0.3); await face(wg2);
note("room 10 gold chest wg2", await openChest("wg2"), {});
// ROOM 11
s = (await route([[0, sz(10) + 3], [0, sz(10) - 4], [0, rz(11) + 6]])).s;
note("room 11 reached (the jewel room)", s.z < sz(10) - 2, s);
await shot({ x: 0, y: 7, z: rz(11) + 18, lx: 0, ly: 0.5, lz: rz(11) - 4 }); await W(1500); await p.screenshot({ path: `${OUT}/p9h-r11.png` }); await shot(null);
const opened = await L(() => [...window.__controlsTest.puzzle().opened]);
console.log("SUMMARY", JSON.stringify({ steps: log.length, fails: log.filter((r) => !r.ok).map((r) => r.step), assists: log.filter((r) => r.step.startsWith("ASSIST")).map((r) => r.step), opened, final: await st() }), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
