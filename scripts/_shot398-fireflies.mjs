// Run 398 FIRE_FIELD: cast the woods fireflies spread out. SwiftShader Low, HUD hidden.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run398/fireflies";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto((process.env.NUMERA_URL || "http://127.0.0.1:8080") + "/?quality=low&enemies=0&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 90000 });
await page.evaluate(() => { const T = window.__gameTest; T.store().setQuest("onyxFieldSwoop", 1); T.store().setQuest("magic", 1); T.store().setQuest("skill_fire", 1); T.live().cine = null; });
for (let i = 0; i < 5; i++) { const sk = page.getByRole("button", { name: /skip/i }).first(); if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {}); await page.waitForTimeout(150); }
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, button, [data-act], .talk-prompt, [data-testid=place-reveal], [data-testid=minimap], .oot-hearts, .oot-magic, .oot-kite, .oot-banner { opacity: 0 !important; visibility: hidden !important; }` });
await page.evaluate(() => { for (const el of document.querySelectorAll("button, p, label, span")) if ((el.textContent || "").trim() === "Cheats") { el.style.display = "none"; if (el.parentElement) el.parentElement.style.display = "none"; } });
const AT = { x: -60, z: -128 };
await page.evaluate(({ x, z }) => { const L = window.__gameTest.live(); L.house = null; L.paused = false; L.cine = null; L.speed = 0; L.yaw = 0; L.warpTo = { x, z }; L.day = 0.82; }, AT);
await page.waitForFunction(({ x, z }) => { const L = window.__gameTest.live(); return Math.hypot(L.x - x, L.z - z) < 4 && !L.warpTo; }, AT, { timeout: 30000 }).catch(() => console.log("warp slow"));
await page.evaluate(() => { const T = window.__gameTest; T.set({ quests: { ...(T.get().quests || {}), whistle: 1, mossFireflies: 1 } }); const L = T.live(); L.fireflyUntil = L.playT + 600; L.day = 0.82; });
await page.waitForTimeout(3000);
const cams = { a: [5, 2.2, 7, 1.4], b: [-6, 3.0, 6, 1.6] };
for (const [name, [dx, dy, dz, ly]] of Object.entries(cams)) {
  await page.evaluate(({ dx, dy, dz, ly }) => { const L = window.__gameTest.live(); L.day = 0.82; L.shotCam = { x: L.x + dx, y: L.y + dy, z: L.z + dz, lx: L.x, ly: L.y + ly, lz: L.z }; }, { dx, dy, dz, ly });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("SHOT", name);
}
await browser.close();
