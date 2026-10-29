// Brief 20 phase 6b QA: the Bomb Bag chest and the two gold chests in the Cinder Pit; Tess's lines.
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
res.chests = await L(async () => { const m = await import("/src/game/world3d/puzzles.ts"); return m.PUZZLES.crater.chests.map((c) => [c.id, c.item ?? "", c.coins, Math.round(c.x), Math.round(c.z)]); });
res.tess = await L(async () => { try { const d = await import("/src/game/dialogue.ts"); const n = (d.NPCS ?? d.npcs ?? []).find?.((x) => x.name === "Tess"); return n ? n.lines({ name: "T", quests: {}, cleared: [], gems: {}, met: [] }).map((l) => l.text) : "n/a"; } catch (e) { return String(e); } });
await L(() => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, heroOutfit: "fire", quests: { leftTown: 1, wayMet: 2 } }); g.enter("crater"); });
await p.waitForFunction(() => window.__gameTest.get().world === "crater", null, { timeout: 60000 });
await p.waitForTimeout(4000);
for (let i = 0; i < 12 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(600); }
const shots = [["bombbag", 14.4, -236], ["gold20", -14.2, -170], ["gold50", 16.4, -440]];
for (const [n, x, z] of shots) {
  for (let k = 0; k < 2; k++) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z: z + 3.2 }; }, [x, z]); await p.waitForTimeout(1500); }
  await L(([x, z]) => window.__controlsTest.setShot({ x: x + 2.5, y: 2.6, z: z + 5.5, lx: x, ly: 0.6, lz: z }), [x, z]);
  await p.waitForTimeout(1800);
  res[n] = await L(() => ({ near: window.__gameTest.live().nearChest }));
  await p.screenshot({ path: `${OUT}/p6-${n}.png` });
}
await L(() => window.__controlsTest.setShot(null));
console.log("RES", JSON.stringify(res), "errors", errs.length, errs.slice(0, 3).join(" | "));
await b.close();
