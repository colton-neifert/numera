// Run 175 LEDGE_CLIMB: put three test ledges (knee, chest, over-head) in front of the hero in the meadow, run into
// each, and shoot the climb phases. OUT env dir.
import { chromium } from "playwright";
import fs from "fs";
const OUT = process.env.OUT || "screenshots/run175/climb"; fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 640 } });
p.setDefaultTimeout(180000);
const errs = []; p.on("pageerror", (e) => errs.push(String(e)));
await p.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await p.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
await p.waitForTimeout(3000);
const kinds = (process.env.KINDS || "hop:0.55,mantle:1.15,grab:2.05").split(",").map((s) => s.split(":"));
const report = [];
for (const [kind, rise] of kinds) {
  const info = await p.evaluate(async ([kind, rise]) => {
    const L = await import("/src/game/world3d/ledgeClimb.ts");
    const l = window.__gameTest.live();
    L.clearClimbRects("test:");
    l.shotCam = null;
    const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw);
    // a 3 m wide, 2.5 m deep ledge, its near face 1.6 m ahead (axis-aligned box around that centre)
    const cx = l.x + fx * 2.85, cz = l.z + fz * 2.85;
    const top = l.y + +rise;
    L.setClimbRect({ id: "test:" + kind, x0: cx - 1.25, x1: cx + 1.25, z0: cz - 1.25, z1: cz + 1.25, top, show: true, base: l.y });
    return { x: l.x, z: l.z, y: l.y, yaw: l.yaw, cx, cz, top };
  }, [kind, rise]);
  await p.waitForTimeout(1500);
  // side camera, 5 m to his right
  await p.evaluate((i) => {
    const l = window.__gameTest.live();
    const rx = Math.cos(i.yaw), rz = -Math.sin(i.yaw), fx = -Math.sin(i.yaw), fz = -Math.cos(i.yaw);
    const mx = i.x + fx * 1.4, mz = i.z + fz * 1.4;
    const bk = +(process.env.CAMB || 1.2); l.shotCam = { x: mx + rx * 5.2 - fx * bk, y: i.y + 1.9, z: mz + rz * 5.2 - fz * bk, lx: mx, ly: i.y + 1.1, lz: mz };
  }, info);
  await p.waitForTimeout(2000);
  await p.evaluate(() => window.__controlsTest.setKeys(["KeyW"]));
  const t0 = Date.now(); let started = 0, n = 0; const seen = [];
  while (Date.now() - t0 < 9000) {
    const st = await p.evaluate(() => { const l = window.__gameTest.live(); return l.ledge ? { k: l.ledge.kind, u: l.ledge.t / l.ledge.dur, y: l.y } : { k: null, y: l.y }; });
    if (st.k && !started) {
      started = Date.now();
      await p.evaluate(() => window.__controlsTest.setKeys([]));
      if (process.env.HOLD) {
        for (const [j, u] of process.env.HOLD.split(",").map(Number).entries()) {
          await p.evaluate((u) => { window.__gameTest.live().ledgeHold = u; }, u);
          await p.waitForTimeout(1800);
          await p.screenshot({ path: `${OUT}/${kind}-u${j}.png` });
        }
        await p.evaluate(() => { window.__gameTest.live().ledgeHold = null; });
      }
    }
    if (st.k) { seen.push(st.k + ":" + st.u.toFixed(2) + ":" + st.y.toFixed(2)); if (n < 4) { await p.screenshot({ path: `${OUT}/${kind}-${n}.png` }); n++; } }
    if (process.env.DBG && !started) console.log('dbg', JSON.stringify(await p.evaluate(async () => { const L = await import('/src/game/world3d/ledgeClimb.ts'); const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), sp: +l.speed.toFixed(2), g: l.grounded, ct: L.climbTopAt(l.x, l.z), n: L.climbRects().length }; })));
    if (started && !st.k) break;
    await p.waitForTimeout(st.k ? 60 : 120);
  }
  await p.evaluate(() => window.__controlsTest.setKeys([]));
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${OUT}/${kind}-top.png` });
  const end = await p.evaluate(() => { const l = window.__gameTest.live(); return { y: l.y, grounded: l.grounded }; });
  report.push({ kind, rise, startY: info.y, top: info.top, endY: end.y, onTop: Math.abs(end.y - info.top) < 0.05, frames: seen.length, first: seen[0], last: seen[seen.length - 1] });
  // walk back off the ledge: put him back where he started for the next test
  await p.evaluate((i) => { const l = window.__gameTest.live(); l.x = i.x; l.z = i.z; l.y = i.y; l.yaw = i.yaw; }, info);
  await p.waitForTimeout(800);
}
// too tall: 3.1 m must stay a wall
const tall = await p.evaluate(async () => {
  const L = await import("/src/game/world3d/ledgeClimb.ts");
  const l = window.__gameTest.live(); L.clearClimbRects("test:");
  const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); const cx = l.x + fx * 2.85, cz = l.z + fz * 2.85;
  L.setClimbRect({ id: "test:tall", x0: cx - 1.25, x1: cx + 1.25, z0: cz - 1.25, z1: cz + 1.25, top: l.y + 3.1, show: true, base: l.y });
  return { y: l.y };
});
await p.evaluate(() => window.__controlsTest.setKeys(["KeyW"]));
await p.waitForTimeout(3000);
await p.evaluate(() => window.__controlsTest.setKeys([]));
const tallEnd = await p.evaluate(() => { const l = window.__gameTest.live(); return { y: l.y, ledge: Boolean(l.ledge) }; });
report.push({ kind: "tall-3.1", startY: tall.y, endY: tallEnd.y, stayedDown: Math.abs(tallEnd.y - tall.y) < 0.3 });
await p.evaluate(async () => { const L = await import("/src/game/world3d/ledgeClimb.ts"); L.clearClimbRects("test:"); });
console.log(JSON.stringify(report, null, 1));
console.log("errors", errs.length, errs.slice(0, 2).join(" | "));
await b.close();
