// Run 249: close look at the flippers on the feet (surface + under). Quick framing check.
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const errs = [];
page.on("pageerror", (e) => errs.push("PAGE " + e.message.slice(0, 200)));
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const st = () => page.evaluate(() => { const l = window.__gameTest.live(); return { y: +l.y.toFixed(2), swim: l.swim, under: l.under }; });
await page.evaluate(() => { const g = window.__gameTest; g.set({ quests: { ...g.get().quests, flippers: 1 }, hasSword: true, hasShield: true }); const l = g.live(); l.god = true; l.warpTo = { x: -99.4, z: -172.6 }; l.yaw = Math.PI * 0.75; });
for (let i = 0; i < 20; i++) { await page.waitForTimeout(1000); if (Math.abs((await st()).y - 3.48) < 0.05) break; }
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
const cam = (side, back, up) => page.evaluate(([side, back, up]) => { const l = window.__gameTest.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); l.shotCam = { x: l.x - fx * back + fz * side, y: l.y + up, z: l.z - fz * back - fx * side, lx: l.x - fx * 0.4, ly: l.y + 0.1, lz: l.z - fz * 0.4 }; }, [side, back, up]);
await cam(1.9, 0.6, 1.4); await page.waitForTimeout(2200);
await page.screenshot({ path: "screenshots/run249/feet-surface-side.jpg", type: "jpeg", quality: 85 });
await cam(0.3, 2.4, 1.5); await page.waitForTimeout(1800);
await page.screenshot({ path: "screenshots/run249/feet-surface-back.jpg", type: "jpeg", quality: 85 });
await page.evaluate(() => { window.__gameTest.live().shotCam = null; window.__controlsTest.setKeys(["KeyF"]); });
for (let i = 0; i < 14; i++) { await page.waitForTimeout(1000); }
console.log("deep", JSON.stringify(await st()));
await cam(1.9, 0.6, 0.5); await page.waitForTimeout(2200);
await page.screenshot({ path: "screenshots/run249/feet-under-side.jpg", type: "jpeg", quality: 85 });
console.log("errors", errs);
await browser.close();
