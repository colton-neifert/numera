// node screenshots/_clawtrail.mjs — creature tracks: lead to a grotto rock, sit on dry ground, can be crossed and jumped on without snagging
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const ev = (f, a) => page.evaluate(f, a);
let fails = 0;
const rec = (n, ok, i) => { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(i)); };
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
// node screenshots/_wadeprobe.mjs — shallow-water walking: stride-synced plants throw speckles, droplets and rings
const place = (x, z, yaw) => ev(([x, z, yaw]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.y = 6; l.speed = 0; l.yaw = yaw; }, [x, z, yaw]);
const G = () => ev(() => window.__gameTest.live().playT);
const waitG = async (sec) => { const a = await G(); const t0 = Date.now(); while ((await G()) - a < sec && Date.now() - t0 < 60000) await page.waitForTimeout(50); };
const stats = () => ev(async () => { const l = window.__gameTest.live(); return { ...(l.wfx || {}), plants: l.waterPlantN, stir: +(l.waterStir||0).toFixed(2), sp: +l.speed.toFixed(1), x: +l.x.toFixed(1), z: +l.z.toFixed(1), wet: l.wetT > 0 }; });
while ((await G()) < 1) await page.waitForTimeout(300);
for (let k = 0; k < 6; k++) { await place(89, -80, Math.PI); await page.waitForTimeout(1500); const p = await ev(() => window.__gameTest.live().x); if (Math.abs(p - 89) < 1) break; }
await ev(() => { window.__gameTest.live().yaw = Math.PI; }); await page.waitForTimeout(500);
const s0 = await stats(); console.log("s0", JSON.stringify(s0));
await page.keyboard.down("w"); await waitG(0.9); await page.screenshot({ path: "screenshots/water/r19-wade-walk.png" });
await waitG(0.6); await page.screenshot({ path: "screenshots/water/r19-wade-walk2.png" });
await page.keyboard.up("w");
const s1 = await stats(); console.log("s1", JSON.stringify(s1));
await waitG(0.5); const s2 = await stats(); await page.screenshot({ path: "screenshots/water/r19-wade-settle.png" });
await waitG(2.5); const s3 = await stats(); console.log("s2", s2.stir, "s3", s3.stir);
rec("foot plants threw water", s1.plants - (s0.plants || 0) >= 2, { plants: s1.plants });
rec("speckles+drops spawned per plant", (s1.parts - s0.parts) / Math.max(1, s1.plants - (s0.plants||0)) >= 15, { parts: s1.parts - s0.parts, drops: s1.drops - s0.drops });
rec("drops make secondary mini-ripples", s1.splashRings > s0.splashRings, { r: s1.splashRings - s0.splashRings });
rec("water settles gradually (stir decays, not instantly)", s2.stir > s3.stir && s2.stir > 0.02, { s2: s2.stir, s3: s3.stir });
rec("pools never exceed caps", s3.peakP <= 520 && s3.peakR <= 72, { p: s3.peakP, r: s3.peakR });
rec("no page errors", errs.length === 0, errs);
console.log(fails ? "SOME FAIL" : "ALL PASS");
await browser.close();
