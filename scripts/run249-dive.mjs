import { chromium } from "playwright";
import { mkdirSync } from "fs";
const out = "screenshots/run249"; mkdirSync(out, { recursive: true });
const flip = process.argv[2] !== "none";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 680 } });
const errs = [];
page.on("pageerror", (e) => { errs.push(e.message); console.log("PAGE", e.message.slice(0, 300)); });
page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
await page.goto("http://127.0.0.1:8080/?gfx=high&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(1400);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 30000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(3000);
await page.evaluate((f) => { const g = window.__gameTest; const q = { ...(g.get().quests || {}) }; if (f) q.flippers = 1; g.set({ quests: q }); const l = g.live(); l.god = true; l.warpTo = { x: -104 + 3, z: -176 + 2 }; }, flip);
await page.waitForTimeout(3000);
const st = () => page.evaluate(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2), swim: l.swim, under: l.under, hint: l.hint, h: window.__controlsTest.getHeight?.(l.x, l.z) }; });
console.log("surface", JSON.stringify(await st()));
if (process.argv[3] === "hud") { await page.screenshot({ path: `${out}/hud-${flip ? "flip" : "none"}.jpg`, type: "jpeg", quality: 82 }); }
await page.addStyleTag({ content: `body *:not(canvas):not(:has(canvas)) { opacity: 0 !important; }` });
// close side shot of the feet at the surface
await page.evaluate(() => { const l = window.__gameTest.live(); l.shotCam = { x: l.x + 2.2, y: l.y + 1.3, z: l.z + 1.4, lx: l.x, ly: l.y - 0.1, lz: l.z }; });
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/swim-${flip ? "flippers" : "none"}.jpg`, type: "jpeg", quality: 85 });
await page.evaluate(() => { window.__gameTest.live().shotCam = null; });
await page.keyboard.down("KeyF");
for (let i = 0; i < 6; i++) { await page.waitForTimeout(800); console.log("dive", i, JSON.stringify(await st())); }
// swim toward the pond centre while diving
await page.keyboard.down("KeyW");
await page.waitForTimeout(1200);
await page.keyboard.up("KeyW");
console.log("deep", JSON.stringify(await st()));
await page.screenshot({ path: `${out}/dive-${flip ? "flippers" : "none"}.jpg`, type: "jpeg", quality: 85 });
await page.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: -104, z: -176 }; });
await page.waitForTimeout(3500);
console.log("centre", JSON.stringify(await st()), "coins", await page.evaluate(() => window.__gameTest.get().coins));
await page.keyboard.up("KeyF");
for (let i = 0; i < 3; i++) { await page.waitForTimeout(700); console.log("rise", i, JSON.stringify(await st())); }
console.log("errors", errs.length, errs.slice(0, 5));
await browser.close();
