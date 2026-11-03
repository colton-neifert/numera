// Run 176: document foot speed (keyboard like _r158walk). Caps are stick-tilt walkCap 4.6 / runCap 11.5.
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run176/ootfeel"; fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.mouse.click(400, 250).catch(() => {});
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(2500);
const L = (fn, a) => page.evaluate(fn, a);
const SX = -10, SZ = -120, YAW = 0;
await L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = yaw; l.speed = 0; }, [SX, SZ, YAW]);
await page.waitForTimeout(1800);
await page.keyboard.down("w");
const S = []; const t0 = Date.now();
while (Date.now() - t0 < 5000) {
  await page.waitForTimeout(100);
  S.push(await L(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, y: l.y, sp: l.speed, gs: l.groundSpeed, t: l.playT, g: l.grounded }; }));
}
await page.keyboard.up("w");
const mid = S.slice(10);
const T = mid.at(-1).t - mid[0].t;
const D = Math.hypot(mid.at(-1).x - mid[0].x, mid.at(-1).z - mid[0].z);
const peak = Math.max(...S.slice(5).map((s, i, a) => {
  if (i === 0) return 0;
  const dt = s.t - a[i - 1].t;
  return dt > 0.02 ? Math.hypot(s.x - a[i - 1].x, s.z - a[i - 1].z) / dt : 0;
}));
const spMax = Math.max(...S.map((s) => Math.abs(s.sp ?? 0)));
const gsMax = Math.max(...S.map((s) => Math.abs(s.gs ?? 0)));
const report = {
  measured: { steady_mps: +(D / T).toFixed(2), peak_mps: +peak.toFixed(2), liveSpeedMax: +spMax.toFixed(2), groundSpeedMax: +gsMax.toFixed(2), samples: S.length },
  codeCaps: { walkCap: 4.6, runCap: 11.5, historicalWas: "walk 6.4 / run 16.5 (Run 158 PACE ~30% slower)", unusedConsts: "WALK=14.2 RUN=21" },
  decision: spMax > 13 ? "RETUNE: still clearly faster than OoT jog" : "NO RETUNE: full-stick ~runCap 11.5 already OoT-like; not sluggish"
};
fs.writeFileSync(`${OUT}/speed-probe.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
