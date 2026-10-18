// Run 122: balloon park spot survives save → reload → Continue; mid-ride / wet / missing spots go home (148,-40).
import { chromium } from "playwright";
const BASE = `http://127.0.0.1:${process.env.PORT || 8096}/`;
const out = []; const log = (m) => { out.push(m); console.log(m); };
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await b.newPage({ viewport: { width: 900, height: 600 } });
page.on("pageerror", (e) => log("PAGE " + e.message));
async function open() {
  await page.goto(BASE + "?gfx=low", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForTimeout(400);
  const skip = page.getByRole("button", { name: /skip/i }).first();
  if (await skip.count()) await skip.click({ force: true }).catch(() => {});
  await page.waitForFunction(() => Boolean(window.__gameTest?.resume), null, { timeout: 60000 });
}
const inWorld = () => page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
const bal = () => page.evaluate(() => { const l = window.__gameTest.live(); return { x: +l.balloonX.toFixed(2), z: +l.balloonZ.toFixed(2), ride: l.balloonRide }; });
const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("numera-files-v2"))[0].data.balloon ?? null);
let fails = 0; const check = (n, ok, i) => { if (!ok) fails++; log(`${ok ? "ok  " : "FAIL"} ${n} ${JSON.stringify(i)}`); };
await open(); await page.evaluate(() => localStorage.clear()); await open();
await page.evaluate(() => window.__gameTest.newGame("Ada", "girl"));
await inWorld(); await page.waitForTimeout(2000);
const fresh = await bal();
check("new game: balloon at home", Math.hypot(fresh.x - 148, fresh.z + 40) < 0.01, fresh);
// Park it far away (as after a landing) on dry field, save, reload, continue.
await page.evaluate(() => { const l = window.__gameTest.live(); l.balloonX = 60; l.balloonZ = -30; l.warpTo = { x: 64, z: -30 }; });
await page.waitForTimeout(2500);
await page.evaluate(() => window.__gameTest.save());
check("save holds the parked spot", JSON.stringify(await saved()) === JSON.stringify({ x: 60, z: -30 }), await saved());
await open(); await page.evaluate(() => window.__gameTest.resume(0)); await inWorld(); await page.waitForTimeout(2000);
const back = await bal();
check("reload: balloon where it was parked", Math.hypot(back.x - 60, back.z + 30) < 0.01 && !back.ride, back);
// Mid-ride save → home.
await page.evaluate(() => { const l = window.__gameTest.live(); l.balloonRide = true; l.balloonX = 10; l.balloonZ = 10; window.__gameTest.save(); l.balloonRide = false; l.balloonX = 10; l.balloonZ = 10; });
check("mid-ride save stores no spot", (await saved()) === null, await saved());
// Wet / out-of-field spot in the file → home.
await open();
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("numera-files-v2")); s[0].data.balloon = { x: 26, z: 96 }; localStorage.setItem("numera-files-v2", JSON.stringify(s)); window.__gameTest.resume(0); });
await inWorld(); await page.waitForTimeout(2000);
const wet = await bal();
check("moat spot falls back home", Math.hypot(wet.x - 148, wet.z + 40) < 0.01, wet);
// Old file without the field → home.
await open();
await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("numera-files-v2")); delete s[0].data.balloon; localStorage.setItem("numera-files-v2", JSON.stringify(s)); window.__gameTest.resume(0); });
await inWorld(); await page.waitForTimeout(2000);
const old = await bal();
check("old save (no field) → home", Math.hypot(old.x - 148, old.z + 40) < 0.01, old);
log(fails ? `RESULT FAIL ${fails}` : "RESULT ok");
const fs = await import("fs"); fs.mkdirSync("screenshots/run122", { recursive: true }); fs.writeFileSync("screenshots/run122/balloon-save.txt", out.join("\n") + "\n");
await b.close();
