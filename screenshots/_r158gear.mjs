// In-game gear check: sword + shield equipped, default follow camera, plus sword drawn. node screenshots/_r158gear.mjs tag
import { chromium } from "playwright";
const tag = process.argv[2] ?? "before";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.evaluate(() => { const s = window.__gameTest.store(); s.grantSword?.(); s.grantShield?.(); window.__gameTest.set({ hasShield: true }); });
for (let k = 0; k < 2; k++) { await page.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 20, z: -40 }; l.yaw = 0; }); await page.waitForTimeout(2500); }
await page.screenshot({ path: `/tmp/gear-${tag}-back.png`, clip: { x: 200, y: 150, width: 400, height: 450 } });
await page.evaluate(() => { const l = window.__gameTest.live(); l.swordDrawn = true; l.hasShield = true; });
await page.keyboard.down("KeyV"); await page.waitForTimeout(40); await page.keyboard.up("KeyV"); await page.waitForTimeout(900);
await page.screenshot({ path: `/tmp/gear-${tag}-drawn.png`, clip: { x: 200, y: 150, width: 400, height: 450 } });
console.log(JSON.stringify(await page.evaluate(() => { const l = window.__gameTest.live(); return { sword: l.hasSword, shield: l.hasShield, drawn: l.swordDrawn }; })));
await browser.close();
