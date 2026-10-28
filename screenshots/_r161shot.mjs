// Run 161: gameplay-camera still. node screenshots/_r161shot.mjs out.png x z yaw [hour] [phone]
import { chromium } from "playwright";
const [out, xs, zs, yaws = "0", hours = "11", phone] = process.argv.slice(2);
const X = +xs, Z = +zs;
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const ctx = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } : { viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
page.setDefaultTimeout(180000);
await page.goto(`http://127.0.0.1:${process.env.PORT || 8080}/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 180000 });
await page.waitForTimeout(4000);
if (process.env.PRE) await page.evaluate(process.env.PRE);
let XX = X, ZZ = Z;
if (process.env.NPC) { await page.evaluate(() => { window.__gameTest.live().warpTo = { x: 0, z: -100 }; }); let p; for (let k = 0; k < 20 && !p; k++) { await page.waitForTimeout(1000); p = await page.evaluate((id) => window.__gameTest.live().npcPos[id], process.env.NPC); } console.log("npc at", JSON.stringify(p)); XX = p.x + X; ZZ = p.z + Z; }
for (let k = 0; k < 6; k++) {
  await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [XX, ZZ]);
  await page.waitForTimeout(2000);
  if (await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); return Math.hypot(l.x - x, l.z - z) < 3; }, [XX, ZZ])) break;
}
await page.evaluate(([y, h]) => { const l = window.__gameTest.live(); l.yaw = y; l.day = (((h - 6) % 24) + 24) % 24 / 24; }, [+yaws, +hours]);
await page.waitForTimeout(+(process.env.WAIT || 7000));
// Payton shots: hide the dev-only Cheats button (the live game never shows it).
await page.evaluate(() => { for (const b of document.querySelectorAll("button")) if (b.textContent?.trim() === "Cheats") b.style.display = "none"; });
await page.screenshot({ path: out });
await browser.close();
