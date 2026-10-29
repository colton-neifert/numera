// Brief 20 phase 6e QA: the shorter Fire Temple (10 rooms), jewel in the new last room, old-resume clamp.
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
res.layout = await L(async () => {
  const l = await import("/src/game/world3d/dungeonLayout.ts");
  const f = await import("/src/game/world3d/field.ts");
  const n = l.dungeonRoomCount("crater");
  return { n, last: l.lastRoomZ("crater"), span: l.dungeonSpan("crater"), oldResume: f.spawnOnField("crater", { x: 14, y: l.roomZ(12) }), midResume: f.spawnOnField("crater", { x: 6, y: l.roomZ(4) }) };
});
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "fire", quests: { leftTown: 1, wayMet: 2 } }); g.enter("crater"); });
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 60000 });
await p.waitForTimeout(4000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(600); }
const last = res.layout.last;
for (let k = 0; k < 2; k++) { await L((z) => { window.__gameTest.live().warpTo = { x: 0, z: z + 9 }; }, last); await p.waitForTimeout(1500); }
await L((z) => window.__controlsTest.setShot({ x: 3, y: 4.2, z: z + 13, lx: 0, ly: 1, lz: z - 2 }), last);
await p.waitForTimeout(2500);
await p.screenshot({ path: `${OUT}/p6-last-room.png` });
await L(() => window.__controlsTest.setShot(null));
// try to walk out past the new back wall: hold forward for a few seconds from near it
await L((z) => { window.__gameTest.live().warpTo = { x: 0, z: z - 4 }; }, last);
await p.waitForTimeout(1500);
await L(() => { window.__gameTest.live().yaw = Math.PI; });
await p.keyboard.down("w"); await p.waitForTimeout(4000); await p.keyboard.up("w");
res.afterPush = await L(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2) }; });
res.world = await L(() => window.__gameTest.get().world);
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
