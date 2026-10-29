// Brief 20 phase 6c QA: Ember Bats in the Cinder Pit (look, sting, one-hit poof).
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
// room 7 lane at z = roomZ(7) + 2 = -430
for (let k = 0; k < 2; k++) { await L(() => { window.__gameTest.live().warpTo = { x: 0, z: -424 }; }); await p.waitForTimeout(1500); }
// freeze the camera near a bat
p.on("framenavigated", () => console.log("NAV"));
const bat = await L(async () => { const m = { batAt: window.__emberBats.batAt, EMBER_BAT_LANES: window.__emberBats.lanes, batStats: window.__emberBats.batStats }; const l = window.__gameTest.live(); return m.batAt(m.EMBER_BAT_LANES[3], l.playT + 1.2); });
console.log("DBG", await L(() => [typeof window.__controlsTest, window.__gameTest?.get?.()?.world]));
await L(() => window.__controlsTest.setShot(null));
const held = await L(() => { const l = window.__emberBats.lanes[3]; const sp = l.speed; l.speed = 0; l.phase = 0.45; return { sp, at: window.__emberBats.batAt(l, 0) }; });
await L((bt) => window.__controlsTest.setShot({ x: bt.x + 0.9, y: 2.9, z: bt.z + 2.0, lx: bt.x, ly: 1.95, lz: bt.z }), held.at);
await p.waitForTimeout(5000);
console.log('CAM', JSON.stringify(await L(() => window.__controlsTest.cam())), JSON.stringify(held.at), JSON.stringify(await L(() => { const g = window.__emberBats.groups[3]; return [g.visible, g.position.x, g.position.y, g.position.z]; })));
await p.screenshot({ path: `${OUT}/p6-bat-close.png` });
await L((sp) => { window.__emberBats.lanes[3].speed = sp; window.__emberBats.lanes[3].phase = 2.2; window.__controlsTest.setShot(null); }, held.sp);
await p.waitForTimeout(1500);
await p.screenshot({ path: `${OUT}/p6-bat-room.png` });
// sting: stand in a bat's path; hit: swing as it passes
res.hp0 = await L(() => window.__gameTest.get().hp);
res.stats0 = await L(async () => ({ ...window.__emberBats.batStats }));
await L(async () => {
  const m = { batAt: window.__emberBats.batAt, EMBER_BAT_LANES: window.__emberBats.lanes, batStats: window.__emberBats.batStats };
  const l = window.__gameTest.live();
  const until = performance.now() + 4000;
  await new Promise((r) => { const f = () => { const q = m.batAt(m.EMBER_BAT_LANES[2], l.playT); l.x = q.x; l.z = q.z; if (performance.now() < until && !m.batStats.stings) requestAnimationFrame(f); else r(); }; f(); });
});
res.hp1 = await L(() => window.__gameTest.get().hp);
await L(async () => {
  const m = { batAt: window.__emberBats.batAt, EMBER_BAT_LANES: window.__emberBats.lanes, batStats: window.__emberBats.batStats };
  const l = window.__gameTest.live();
  const until = performance.now() + 4000;
  await new Promise((r) => { const f = () => { const q = m.batAt(m.EMBER_BAT_LANES[4], l.playT); l.x = q.x + 1.0; l.z = q.z; l.swinging = true; l.swingU = 0.45; if (performance.now() < until && !m.batStats.pops) requestAnimationFrame(f); else { l.swinging = false; l.swingU = 0; r(); } }; f(); });
});
await p.waitForTimeout(300);
await p.screenshot({ path: `${OUT}/p6-bat-poof.png` });
res.stats1 = await L(async () => ({ ...window.__emberBats.batStats }));
res.hint = await L(() => window.__gameTest.live().hint);
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
