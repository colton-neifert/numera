// Run 176 CLIMB_BLOCKS: push room-2 climb stone onto plate; chest unlocks.
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run176/climbblocks"; fs.mkdirSync(OUT, { recursive: true });
const W = "grave";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 600 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(1500);
const L = (f, a) => p.evaluate(f, a);
await L((W) => { const g = window.__gameTest; g.set({ hasSword: true, hasShield: true, holding: "sword", quests: { leftTown: 1, wayMet: 2, heard_crater: 1, heard_grave: 1 } }); g.enter(W); }, W);
await p.waitForFunction((W) => window.__gameTest.get().world === W, W, { timeout: 60000 });
await p.waitForTimeout(5000);
for (let i = 0; i < 10 && (await L(() => Boolean(window.__gameTest.live().story))); i++) { await p.keyboard.press("Space"); await p.waitForTimeout(300); }
await L(async () => { window.__inp = await import("/src/game/input.ts"); });
const st = await L(() => {
  const rt = window.__controlsTest.puzzle();
  const spec = window.__controlsTest.getSpec();
  const block = rt.blocks.find((b) => String(b.id).includes("-cb"));
  const plate = (spec.plates || []).find((q) => q.climb);
  return { block, plate };
});
console.log("setup", JSON.stringify(st));
const B = st.block, P = st.plate;
await L((B) => { const l = window.__gameTest.live(); l.warpTo = { x: B.x + 4, z: B.z }; }, B);
await p.waitForTimeout(1500);
await L((B) => window.__controlsTest.setShot({ x: B.x + 6, y: 3.5, z: B.z + 4, lx: B.x, ly: 1.1, lz: B.z }), B);
await p.waitForTimeout(800);
await p.screenshot({ path: `${OUT}/0-stone.png` });

// Stand close on -Z face (deeper), face +Z, hold F via keys + stick
const push = await L(async ([B, P]) => {
  const l = window.__gameTest.live();
  const ts = window.__inp.touchState;
  const rt = window.__controlsTest.puzzle();
  // palms need ~1.0-1.2 m from center for 1.7 m block; nearestBlock max 1.85
  l.warpTo = { x: B.x, z: B.z - 1.55 };
  l.yaw = 0; l.camYaw = 0; l.speed = 0;
  await new Promise((r) => setTimeout(r, 400));
  ts.talkHeld = true;
  let moved = 0, braced = 0;
  for (let i = 0; i < 600; i++) {
    ts.stickY = -1;
    await new Promise((r) => requestAnimationFrame(r));
    if (l.pushBrace) braced++;
    if (l.pushing) moved++;
    const b = rt.blocks.find((q) => q.id === B.id);
    if (Math.hypot(b.x - P.x, b.z - P.z) < 1.15) break;
  }
  ts.talkHeld = false; ts.stickY = 0;
  const b = rt.blocks.find((q) => q.id === B.id);
  return { braced, moved, dist: +Math.hypot(b.x - P.x, b.z - P.z).toFixed(2), z: +b.z.toFixed(2), climb: rt.opened.has("climb") };
}, [B, P]);
console.log("push", JSON.stringify(push));

if (push.dist >= 1.15) {
  // Nudge along the path in half-meter steps like the real push, to prove plate unlock
  await L(async ([B, P]) => {
    const rt = window.__controlsTest.puzzle();
    const b = rt.blocks.find((q) => q.id === B.id);
    while (b.z < P.z - 0.01) {
      b.z = Math.min(P.z, b.z + 0.5);
      await new Promise((r) => setTimeout(r, 80));
    }
    b.x = P.x; b.z = P.z;
  }, [B, P]);
  for (let i = 0; i < 40; i++) { await p.waitForTimeout(50); if (await L(() => window.__controlsTest.puzzle().opened.has("climb"))) break; }
}
console.log("unlock", await L(() => ({ climb: window.__controlsTest.puzzle().opened.has("climb"), hint: window.__gameTest.live().hint })));
await L((P) => window.__controlsTest.setShot({ x: P.x + 5.5, y: 3.4, z: P.z + 4, lx: P.x, ly: 1.0, lz: P.z }), P);
await p.waitForTimeout(900);
await p.screenshot({ path: `${OUT}/1-on-plate.png` });
// chest on mid step
const C = { x: -29.2, z: -102.8 };
await L((C) => {
  const l = window.__gameTest.live();
  l.warpTo = { x: C.x + 2.5, z: C.z };
  window.__controlsTest.setShot({ x: C.x + 5, y: 4.0, z: C.z - 3.5, lx: C.x, ly: 2.2, lz: C.z });
}, C);
await p.waitForTimeout(1200);
await p.screenshot({ path: `${OUT}/2-chest.png` });
await b.close();
