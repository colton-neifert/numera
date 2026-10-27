// Run 158 speed/launch probe. node screenshots/_r158walk.mjs x z yaw [shotTag]
import { chromium } from "playwright";
const [SX, SZ, YAW] = [+(process.argv[2] ?? 45), +(process.argv[3] ?? -125), +(process.argv[4] ?? 0)];
const TAG = process.argv[5] ?? "";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.mouse.click(400, 250).catch(() => {});
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest && window.__cam, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const L = (fn, a) => page.evaluate(fn, a);
const warp = async () => { await L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = yaw; l.speed = 0; }, [SX, SZ, YAW]); await page.waitForTimeout(1800); await L((yaw) => { window.__gameTest.live().yaw = yaw; }, YAW); };
for (const run of (process.env.ONE ? [false, true] : [false, false, true])) {
  await warp();
  if (run) await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  const S = []; const t0 = Date.now();
  while (Date.now() - t0 < 9000) { await page.waitForTimeout(120); S.push(await L(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, y: l.y, sp: l.speed, gs: l.groundSpeed, t: l.playT, g: l.grounded, cl: l.climbing, vy: l.airVy }; })); if (S.length > 2 && S.at(-1).y - S.at(-2).y > 1) { console.log('RISE', JSON.stringify(S.at(-2)), JSON.stringify(S.at(-1))); await page.screenshot({ path: `/tmp/rise-${YAW}-${S.length}.png` }); } if (TAG && S.length === 12) await page.screenshot({ path: `/tmp/air-${TAG}-${run ? "run" : "walk"}.png` }); }
  await page.keyboard.up("w"); if (run) await page.keyboard.up("Shift");
  const mid = S.slice(8); const T = mid.at(-1).t - mid[0].t; const D = Math.hypot(mid.at(-1).x - mid[0].x, mid.at(-1).z - mid[0].z);
  console.log("  steady", (D / T).toFixed(2), "m/s over", T.toFixed(2), "s game time");
  let peak = 0, dy = 0;
  for (let i = 4; i < S.length; i++) { const a = S[i - 1], b = S[i]; const dt = b.t - a.t; if (dt > 0.02) peak = Math.max(peak, Math.hypot(b.x - a.x, b.z - a.z) / dt); dy = Math.max(dy, b.y - a.y); }
  const sp = Math.max(...S.map((s) => Math.abs(s.sp ?? 0)));
  console.log(run ? "run " : "walk", "game-time m/s", peak.toFixed(2), "live.speed max", sp.toFixed(2), "max rise/sample", dy.toFixed(2), "moved", Math.hypot(S.at(-1).x - S[0].x, S.at(-1).z - S[0].z).toFixed(1));
}
await browser.close();
