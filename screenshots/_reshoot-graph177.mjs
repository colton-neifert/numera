import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run177/dungeons/graph";
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.URL || "http://127.0.0.1:8080/?gfx=low";
const R = (i) => 16 - i * 64;
const SHOTS = [
  ["crater", "chicane", 4, 0, 14, Math.PI],
  ["crater", "bridge", 7, 0, 22, Math.PI],
  ["crater", "forge", 3, -42, 0, -Math.PI / 2],
  ["marsh", "reed", 5, -8, 0, Math.PI / 2], // looking at west lane from deck
  ["marsh", "dock", 1, 42, 0, Math.PI / 2],
];
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
for (const [W, label, room, x, zOff, yaw] of SHOTS) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 700 } });
  page.setDefaultTimeout(90000);
  const ev = (f, a) => page.evaluate(f, a);
  await page.addInitScript(() => {
    const Real = window.WebSocket;
    class Mute { constructor() { this.readyState = 0; } addEventListener() {} removeEventListener() {} send() {} close() {} }
    window.WebSocket = function (url, proto) { if (String(proto).includes("vite-hmr")) return new Mute(); return new Real(url, proto); };
    window.WebSocket.prototype = Real.prototype; window.WebSocket.OPEN = 1; window.WebSocket.CLOSED = 3; window.WebSocket.CONNECTING = 0;
  });
  try {
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
    await ev(() => window.__gameTest.boot());
    await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
    await page.addStyleTag({ content: "button.bg-black{display:none!important}" });
    await ev((w) => {
      const g = window.__gameTest;
      g.set({ hp: 40, hasSword: true, hasShield: true, hasLantern: true, hasHeatSuit: true, hasWaterSuit: true,
        quests: { leftTown: 1, wayMet: 3, heard_marsh: 1, heard_cavern: 1, rootsOpen: 1 },
        metNpcs: ["crater-open", "marsh-open", "cavern-open"] });
      const l = g.live(); l.god = true; l.paused = false; l.story = null; l.storyCue = null; l.cine = null;
      g.enter(w);
    }, W);
    await ev(async (w) => { const H = await import("/src/game/heroOutfits.ts"); const need = H.outfitNeeded(w, null, true); if (need) window.__gameTest.set({ heroOutfit: need, wearSuit: "" }); }, W).catch(() => {});
    await page.waitForFunction((w) => window.__gameTest.get().world === w && !window.__gameTest.live().roomWarp, W, { timeout: 60000 });
    const calm = () => ev(() => { const l = window.__gameTest.live(); l.paused = false; l.story = null; l.storyCue = null; l.cine = null; l.listen = ""; });
    for (let i = 0; i < 4; i++) { await calm(); await page.keyboard.press("Space"); await page.waitForTimeout(200); }
    await calm(); await page.waitForTimeout(1200);
    await ev(({ x, z, yaw }) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = yaw; }, { x, z: R(room) + zOff, yaw });
    await page.waitForTimeout(2800); await calm();
    await ev((yaw) => { window.__gameTest.live().yaw = yaw; }, yaw);
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `${OUT}/${W}-${label}.png` });
    console.log("ok", W, label);
  } catch (e) {
    console.log("FAIL", W, label, String(e.message || e).slice(0, 160));
  }
  await page.close();
}
await browser.close();
