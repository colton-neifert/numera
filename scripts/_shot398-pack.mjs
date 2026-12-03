// Run 398 PACKS: a small pack of the same kind of hopper. SwiftShader Low, HUD hidden. Hero stays 16 m off so they do not chase.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run398/pack";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto((process.env.NUMERA_URL || "http://127.0.0.1:8080") + "/?quality=low&island=1&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 150000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 150000 });
await page.evaluate(() => { const T = window.__gameTest; T.store().setQuest("onyxFieldSwoop", 1); T.live().cine = null; });
for (let i = 0; i < 5; i++) { const sk = page.getByRole("button", { name: /skip/i }).first(); if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {}); await page.waitForTimeout(150); }
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, button, [data-act], .talk-prompt, [data-testid=place-reveal], [data-testid=minimap], .oot-hearts, .oot-magic, .oot-kite, .oot-banner { opacity: 0 !important; visibility: hidden !important; }` });
await page.evaluate(() => { for (const el of document.querySelectorAll("button, p, label, span")) if ((el.textContent || "").trim() === "Cheats") { el.style.display = "none"; if (el.parentElement) el.parentElement.style.display = "none"; } });
const HOME = JSON.parse(process.env.HOME_AT || "[-140,925]");
const hero = { x: HOME[0] + 2, z: HOME[1] - 17 };
await page.evaluate(({ x, z }) => { const L = window.__gameTest.live(); L.house = null; L.paused = false; L.cine = null; L.speed = 0; L.yaw = Math.PI; L.warpTo = { x, z }; }, hero);
await page.waitForFunction(({ x, z }) => { const L = window.__gameTest.live(); return Math.hypot(L.x - x, L.z - z) < 5 && !L.warpTo; }, hero, { timeout: 40000 }).catch(() => console.log("warp slow"));
await page.waitForTimeout(6000);
const cams = JSON.parse(process.env.CAMS || '{"a":[-6,2.2,-7,0.7],"b":[5,1.6,-5,0.6],"c":[-3,3.5,-10,0.5]}');
for (const [name, [dx, dy, dz, ly]] of Object.entries(cams)) {
  await page.evaluate(({ HOME, dx, dy, dz, ly }) => { const L = window.__gameTest.live(); const gy = window.__controlsTest?.getHeight?.(HOME[0], HOME[1]) ?? L.y; L.shotCam = { x: HOME[0] + dx, y: gy + dy, z: HOME[1] + dz, lx: HOME[0] + 1, ly: gy + ly, lz: HOME[1] + 2 }; }, { HOME, dx, dy, dz, ly });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("SHOT", name, JSON.stringify(await page.evaluate(() => { const L = window.__gameTest.live(); return { x: +L.x.toFixed(1), z: +L.z.toFixed(1) }; })));
}
await browser.close();
