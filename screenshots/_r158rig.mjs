// Hero rig audit in the Character Viewer: each anim from front and back. node screenshots/_r158rig.mjs <tag>
import { chromium } from "playwright";
const tag = process.argv[2] ?? "before";
const A = (process.argv[3] ?? "idle,walk,jump,fall,swing,block,bow").split(",");
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 520, height: 900 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.evaluate(() => { const l = window.__gameTest.live(); l.charView = true; l.viewerAnim = "idle"; l.viewerWire = false; });
await page.waitForTimeout(3000);
for (const a of A) for (const [v, yaw] of [["front", 0], ["back", Math.PI], ["side", Math.PI / 2]]) {
  await page.evaluate(([a, yaw]) => { const l = window.__gameTest.live(); l.viewerAnim = a; l.viewerYaw = 0; window.__viewerTurn = -yaw; l.yaw = 0; l.viewerPitch = 0.08; l.viewerDist = 5.4; l.viewerLookY = (a === "jump" || a === "fall") ? 1.5 : 0.62; }, [a, yaw]);
  await page.waitForTimeout(a === "walk" || a === "swing" ? 700 : 1200);
  await page.screenshot({ path: `/tmp/rig-${tag}-${a}-${v}.png`, clip: { x: 0, y: 30, width: 520, height: 560 } });
}
await browser.close();
