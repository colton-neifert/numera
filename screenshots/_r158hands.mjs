// Close-ups in the Character Viewer: hands (front/back) and the back gear. node screenshots/_r158hands.mjs tag
import { chromium } from "playwright";
const tag = process.argv[2] ?? "before";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 520, height: 900 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.evaluate(() => { const l = window.__gameTest.live(); l.charView = true; l.viewerAnim = "idle"; });
await page.waitForTimeout(3000);
const shots = [["hands-front", 0, 0.3, 1.3], ["hands-back", Math.PI, 0.3, 1.3], ["back-gear", Math.PI, 0.8, 2.2], ["front-gear", 0, 0.8, 2.2], ["right-side", Math.PI / 2, 0.6, 2.4], ["left-side", -Math.PI / 2, 0.6, 2.4]];
for (const [n, yaw, ly, d] of shots) {
  await page.evaluate(([yaw, ly, d]) => { const l = window.__gameTest.live(); l.viewerAnim = "idle"; l.viewerYaw = 0; window.__viewerTurn = -yaw; l.viewerPitch = 0.05; l.viewerDist = d; l.viewerLookY = ly; }, [yaw, ly, d]);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `/tmp/hand-${tag}-${n}.png`, clip: { x: 0, y: 30, width: 520, height: 560 } });
}
await browser.close();
