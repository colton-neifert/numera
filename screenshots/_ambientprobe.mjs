// node screenshots/_ambientprobe.mjs — falling leaves near trees, daytime dust motes, dawn mist over water (pooled, sparse)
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
const G = () => ev(() => window.__gameTest.live().playT);
const waitG = async (sec) => { const a = await G(); const t0 = Date.now(); while ((await G()) - a < sec && Date.now() - t0 < 120000) await page.waitForTimeout(60); };
const A = () => ev(() => { const l = window.__gameTest.live(); return { leaves: l.ambLeaves, motes: l.ambMotes, mist: l.ambMist }; });
while ((await G()) < 1) await page.waitForTimeout(300);
await ev(() => { window.__gameTest.live().day = 0.42; });
let peak = { leaves: 0, motes: 0, mist: 0 };
for (let i = 0; i < 10; i++) { await waitG(0.5); const a = await A(); for (const k in a) peak[k] = Math.max(peak[k], a[k]); }
await page.screenshot({ path: "screenshots/grass/r19-ambient-day.png" });
console.log("day", JSON.stringify(peak));
rec("dust motes in daylight", peak.motes >= 5, peak);
rec("no mist at midday", peak.mist === 0, peak);
rec("sparse (pool cap 96)", peak.leaves + peak.motes + peak.mist <= 96, peak);
// Dawn at the creek.
for (let k = 0; k < 4; k++) { await ev(() => { const l = window.__gameTest.live(); l.x = 92; l.z = -86; l.y = 8; l.yaw = Math.PI * 0.85; l.day = 0.02; }); await waitG(0.4); if (Math.abs((await ev(() => window.__gameTest.live().x)) - 92) < 2) break; }
let mist = 0; for (let i = 0; i < 14; i++) { await waitG(0.5); mist = Math.max(mist, (await A()).mist); }
await page.screenshot({ path: "screenshots/water/r19-dawn-mist.png" });
rec("dawn mist over water", mist >= 2, { mist });
await ev(() => { window.__gameTest.live().day = 0.42; }); let lv = 0; for (let i = 0; i < 6; i++) { await waitG(0.5); lv = Math.max(lv, (await A()).leaves); }
await page.screenshot({ path: "screenshots/grass/r19-ambient-leaves.png" });
rec("leaves fall near trees (creek woods)", lv >= 2, { lv });
await ev(() => { window.__gameTest.live().day = 0.7; }); await waitG(1.5);
const night = await A();
rec("no motes at night", night.motes <= 3, night);
rec("no page errors", errs.length === 0, errs);
console.log(fails ? "SOME FAIL" : "ALL PASS");
await browser.close();
