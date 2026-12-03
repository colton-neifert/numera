// Run 399 FIRE_LOOK (WT=wall age, RAIN=1 for the rain-douse): cast the Fire Ring on grass; shoot the force field of flame. SwiftShader Low, HUD hidden.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = process.env.OUT || "screenshots/run399/fire";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1100, height: 640 } });
page.on("pageerror", (e) => console.log("PAGEERR", e.message));
await page.goto((process.env.NUMERA_URL || "http://127.0.0.1:8080") + "/?quality=" + (process.env.Q || "low") + "&enemies=0&t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), { timeout: 90000 });
await page.evaluate(() => { const T = window.__gameTest; T.store().setQuest("onyxFieldSwoop", 1); T.store().setQuest("magic", 1); T.store().setQuest("skill_fire", 1); T.live().cine = null; });
for (let i = 0; i < 5; i++) { const sk = page.getByRole("button", { name: /skip/i }).first(); if ((await sk.count()) > 0) await sk.click({ force: true }).catch(() => {}); await page.waitForTimeout(150); }
await page.addStyleTag({ content: `.pointer-events-none, .pointer-events-auto, button, [data-act], .talk-prompt, [data-testid=place-reveal], [data-testid=minimap], .oot-hearts, .oot-magic, .oot-kite, .oot-banner { opacity: 0 !important; visibility: hidden !important; }` });
await page.evaluate(() => { for (const el of document.querySelectorAll("button, p, label, span")) if ((el.textContent || "").trim() === "Cheats") { el.style.display = "none"; if (el.parentElement) el.parentElement.style.display = "none"; } });
const AT = { x: Number(process.env.X || 100), z: Number(process.env.Z || 70) };
await page.evaluate(({ x, z }) => { const L = window.__gameTest.live(); L.house = null; L.paused = false; L.cine = null; L.speed = 0; L.yaw = 0; L.warpTo = { x, z }; }, AT);
await page.waitForFunction(({ x, z }) => { const L = window.__gameTest.live(); return Math.hypot(L.x - x, L.z - z) < 4 && !L.warpTo; }, AT, { timeout: 30000 }).catch(() => console.log("warp slow"));
await page.waitForTimeout(3000);
const st = () => page.evaluate(() => { const L = window.__gameTest.live(), G = window.__grassFire; return { x: +L.x.toFixed(1), z: +L.z.toFixed(1), wall: L.fireWall ? +L.fireWall.t.toFixed(2) : null, burns: G.fireState.burns.length, lit: G.fireState.lit }; });
console.log("start", JSON.stringify(await st()));
await page.evaluate(() => { const L = window.__gameTest.live(); L.fireRing = { x: L.x, z: L.z, y: L.y, t: 0 }; L.fireWall = { x: L.x, z: L.z, y: L.y, t: 0 }; });
const cams = JSON.parse(process.env.CAMS || '{"a":[0,2.2,9.5,1.2],"b":[7,3.0,7,1.0],"c":[-6,1.6,6,1.2]}');
let k = 0;
for (const [name, [dx, dy, dz, ly]] of Object.entries(cams)) {
  await page.evaluate(({ dx, dy, dz, ly, WT, RAIN }) => { const L = window.__gameTest.live(); const w = L.fireWall; if (w) w.t = WT; if (RAIN) L.rainT = 30; L.shotCam = { x: L.x + dx, y: L.y + dy, z: L.z + dz, lx: L.x, ly: L.y + ly, lz: L.z }; }, { dx, dy, dz, ly, WT: Number(process.env.WT || 2.0), RAIN: Boolean(process.env.RAIN) });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log("SHOT", name, JSON.stringify(await st()));
}
await browser.close();
