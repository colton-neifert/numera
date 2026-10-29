// Brief 20 phase 6d QA: Fire Bridge lava spouts in the Cinder Pit (bubbles warn, column, sting + push back).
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
const rz = await L(() => window.__spouts.roomZ());
for (let k = 0; k < 2; k++) { await L((rz) => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: rz - 11 }; }, rz); await p.waitForTimeout(1500); }
await L((rz) => window.__controlsTest.setShot({ x: 1.5, y: 3.4, z: rz - 9, lx: 0, ly: 0.8, lz: rz - 20 }), rz);
// wait until several spouts are up, then shoot
for (const n of ["p6-spout-a", "p6-spout-b"]) {
  await p.waitForTimeout(n.endsWith("a") ? 3000 : 1300);
  res[n] = await L(() => window.__spouts.SPOUTS.map((s) => window.__spouts.spoutState(s, window.__gameTest.live().playT).stage).join(""));
  await p.screenshot({ path: `${OUT}/${n}.png` });
}
await L(() => window.__controlsTest.setShot(null));
// stand on a vent until it fires
res.hp0 = await L(() => window.__gameTest.get().hp);
await L(async (rz) => {
  const l = window.__gameTest.live(); const s = window.__spouts.SPOUTS[1];
  const until = performance.now() + 9000;
  await new Promise((r) => { const f = () => { if (!window.__spouts.spoutStats.hits) { l.x = s.x; l.z = rz + s.z; } if (performance.now() < until && !window.__spouts.spoutStats.hits) requestAnimationFrame(f); else r(); }; f(); });
}, rz);
await p.waitForTimeout(200);
res.hp1 = await L(() => window.__gameTest.get().hp);
res.hits = await L(() => window.__spouts.spoutStats.hits);
res.after = await L((rz) => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), dz: +(l.z - rz).toFixed(2) }; }, rz);
res.hint = await L(() => window.__gameTest.live().hint);
await p.screenshot({ path: `${OUT}/p6-spout-hit.png` });
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
