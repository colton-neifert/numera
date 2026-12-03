// Run 402: photograph ridden-horse dust on snow (run 401 gap). SwiftShader Low, HUD hidden.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run402/dust";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto("http://127.0.0.1:8080/?quality=low&enemies=0&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 90000 });
await page.evaluate(() => { const T = window.__gameTest; T.set({ hasHorse: true, horseName: "Bramble" }); T.live().cine = null; });
for (let i = 0; i < 5; i++) { const sk = page.getByRole("button", { name: /skip/i }).first(); if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {}); await page.waitForTimeout(150); }
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, button, [data-act], .talk-prompt, [data-testid=place-reveal], [data-testid=minimap], .oot-hearts, .oot-magic, .oot-kite, .oot-banner { opacity: 0 !important; visibility: hidden !important; }` });
const AT = { x: Number(process.env.X || 100), z: Number(process.env.Z || 70) };
await page.evaluate(({ x, z }) => { const L = window.__gameTest.live(); L.house = null; L.paused = false; L.cine = null; L.speed = 0; L.yaw = 0; L.warpTo = { x, z }; }, AT);
await page.waitForFunction(({ x, z }) => { const L = window.__gameTest.live(); return Math.hypot(L.x - x, L.z - z) < 4 && !L.warpTo; }, AT, { timeout: 30000 }).catch(() => console.log("warp slow"));
await page.waitForTimeout(2000);
await page.evaluate(() => { const L = window.__gameTest.live(); L.mounted = true; L.rideKind = "horse"; L.horseX = L.x; L.horseZ = L.z; });
// keep it moving: nudge position each 50ms so the dust sees speed
await page.evaluate(() => { const L = window.__gameTest.live(); window.__mv = setInterval(() => { L.horseX += Math.sin(L.yaw) * -0.5; L.horseZ += Math.cos(L.yaw) * -0.5; L.x = L.horseX; L.z = L.horseZ; }, 50); });
for (let i = 0; i < 6; i++) {
  await page.waitForTimeout(500);
  await page.evaluate(() => { const L = window.__gameTest.live(); L.shotCam = { x: L.x + 2.5, y: L.y + 1.6, z: L.z + 4.5, lx: L.x, ly: L.y + 0.8, lz: L.z }; });
  await page.screenshot({ path: `${out}/d${i}.png` });
  console.log(JSON.stringify(await page.evaluate(() => { const L = window.__gameTest.live(); return [L.x.toFixed(1), L.z.toFixed(1), L.mounted]; })));
}
await browser.close();
