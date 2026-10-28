// Run 158 b29: walk a gate's wall path (steering along its centre line), trace the auto-walk + fade, shots.
// node screenshots/_r158wallpath.mjs gateId tag dir(in|out) [mounted] ; URL env
import { chromium } from "playwright";
import fs from "fs";
const GID = process.argv[2] ?? "village", TAG = process.argv[3] ?? "a", DIR = process.argv[4] ?? "in", MOUNT = process.argv[5] === "mounted";
const D = process.env.OUT || `/tmp/wp-${TAG}`; fs.mkdirSync(D, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
page.setDefaultTimeout(180000);
const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
await page.goto((process.env.URL || "http://127.0.0.1:8080/") + "?gfx=low", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest);
await page.waitForTimeout(2500);
const start = await page.evaluate(async ([gid, dir]) => {
  const m = await import("/src/game/world3d/wallPath.ts");
  const f = m.pathFrames().find((q) => q.g.id === gid);
  const u = dir === "in" ? 1 : f.len - 1;
  const p = m.pointAt(f, u);
  const w = m.toWorld(f, p.s, p.r);
  return w;
}, [GID, DIR]);
for (let k = 0; k < 2; k++) { await page.evaluate((w) => { const l = window.__gameTest.live(); l.warpTo = w; l.speed = 0; }, start); await page.waitForTimeout(2500); }
if (MOUNT) {
  await page.evaluate(() => { window.__gameTest.set({ hasHorse: true }); const l = window.__gameTest.live(); l.horseX = l.x; l.horseZ = l.z; l.mounted = true; l.mountT = 1; });
  await page.waitForTimeout(800);
}
const steer = () => page.evaluate(async ([gid, dir]) => {
  const m = await import("/src/game/world3d/wallPath.ts");
  const l = window.__gameTest.live();
  const f = m.pathFrames().find((q) => q.g.id === gid);
  if (!l.wallPath) {
    const loc = m.toLocal(f, l.x, l.z);
    const n = m.nearestOn(f, loc.s, loc.r);
    const p = m.pointAt(f, n.u + (dir === "in" ? 2.2 : -2.2));
    const w = m.toWorld(f, p.s, p.r);
    l.yaw = Math.atan2(-(w.x - l.x), -(w.z - l.z));
    if (l.mounted) l.horseYaw = l.yaw;
  }
  return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), wp: l.wallPath ? l.wallPath.phase : "", fade: +(l.sleepFade ?? 0).toFixed(2), region: l.region, m: l.mounted };
}, [GID, DIR]);
await steer();
await page.keyboard.down("w");
const out = []; const t0 = Date.now(); let shots = 0, lastWp = "", done = false, sawWp = false;
for (let i = 0; i < 160 && Date.now() - t0 < 90000; i++) {
  await page.waitForTimeout(120);
  const s = await steer();
  out.push({ i, t: Date.now() - t0, ...s });
  if (s.wp) sawWp = true;
  const key = s.wp + (s.fade > 0.45 && s.fade < 0.6 ? "mid" : "");
  if ((i % 6 === 0 && shots < 14) || key !== lastWp) { await page.screenshot({ path: `${D}/${GID}-${DIR}${MOUNT ? "-m" : ""}-${String(i).padStart(3, "0")}.png` }); shots++; }
  lastWp = key;
  if (sawWp && !s.wp) { if (done) break; done = true; await page.keyboard.up("w"); await page.waitForTimeout(600); await page.screenshot({ path: `${D}/${GID}-${DIR}${MOUNT ? "-m" : ""}-end.png` }); }
}
await page.keyboard.up("w");
fs.writeFileSync(`${D}/${GID}-${DIR}${MOUNT ? "-m" : ""}.json`, JSON.stringify(out));
for (const o of out.filter((_, k) => k % 3 === 0 || _.wp)) console.log(JSON.stringify(o));
console.log("sawWp", sawWp, "errors", errs.length, errs.slice(0, 2).join(" | "));
await browser.close();
