// Run 177 DUNGEON_ID: entrance + main-room shots for every temple. Usage: node screenshots/_dungeonshots177.mjs before|after [world,...]
import { chromium } from "playwright";
import fs from "fs";
const PHASE = process.argv[2] || "before";
const ALL = ["crater", "marsh", "cavern", "grove", "lake", "grave", "waste", "echo", "ridge", "spire", "fen", "hollow", "vault"];
const WORLDS = process.argv[3] ? process.argv[3].split(",") : ALL;
const OUT = `screenshots/run177/dungeons/${PHASE}`;
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.URL || "http://127.0.0.1:8080/?gfx=low";
const R = (i) => 16 - i * 64;
// main room per temple: [room index, x, z offset, yaw] chosen to show the room's signature space
const MAIN = { crater: 2, marsh: 4, cavern: 2, grove: 2, lake: 2, grave: 2, waste: 2, echo: 2, ridge: 2, spire: 2, fen: 2, hollow: 2, vault: 2 };
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const info = {};
async function shoot(W) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 700 } });
  page.setDefaultTimeout(90000);
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e.message || e).slice(0, 160)));
  const ev = (f, a) => page.evaluate(f, a);
  // Shared dev server: other agents' edits trigger Vite HMR reloads mid-probe. Give Vite a socket that never connects.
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
      g.set({ hp: 40, hasSword: true, hasShield: true, hasLantern: true, hasHeatSuit: true, hasWaterSuit: true, quests: { leftTown: 1, wayMet: 3, heard_marsh: 1, heard_cavern: 1, rootsOpen: 1 }, metNpcs: ["crater-open","grove-open","lake-open","grave-open","waste-open","echo-open","ridge-open","spire-open","fen-open","hollow-open","vault-open","marsh-open","cavern-open"] });
      const l = g.live(); l.god = true; l.paused = false; l.story = null; l.storyCue = null; l.cine = null;
      g.enter(w);
    }, W);
    await ev(async (w) => { const H = await import("/src/game/heroOutfits.ts"); const need = H.outfitNeeded(w, null, true); if (need) window.__gameTest.set({ heroOutfit: need, wearSuit: "" }); }, W).catch((e) => console.log("outfit", String(e).slice(0, 120)));
    await page.waitForFunction((w) => window.__gameTest.get().world === w && !window.__gameTest.live().roomWarp, W, { timeout: 60000 });
    const calm = () => ev(() => { const l = window.__gameTest.live(); l.paused = false; l.story = null; l.storyCue = null; l.cine = null; l.listen = ""; });
    for (let i = 0; i < 4; i++) { await calm(); await page.keyboard.press("Space"); await page.waitForTimeout(300); }
    await calm();
    await page.waitForTimeout(2500);
    await calm();
    await page.screenshot({ path: `${OUT}/${W}-entrance.png` });
    const m = MAIN[W] ?? 2;
    await ev((z) => { window.__gameTest.live().warpTo = { x: 0, z }; }, R(m) + 22);
    await page.waitForTimeout(3500);
    await calm();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${OUT}/${W}-main.png` });
    // the signature room (room 3, from its key door looking south)
    await ev(() => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: -124.5 }; });
    await page.waitForTimeout(3000);
    await calm();
    await ev(() => { window.__gameTest.live().yaw = 0; });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/${W}-sig.png` });
    info[W] = { ok: true, errs: errs.slice(0, 3) };
    console.log("shot", W, errs.length ? errs[0] : "");
  } catch (e) {
    info[W] = { ok: false, err: String(e.message || e).slice(0, 200), errs };
    console.log("FAIL", W, String(e.message || e).slice(0, 200));
    await page.screenshot({ path: `${OUT}/${W}-error.png` }).catch(() => {});
  }
  await page.close();
}
for (const W of WORLDS) { await shoot(W); if (!info[W]?.ok) await shoot(W); }
fs.writeFileSync(`${OUT}/shots.json`, JSON.stringify(info, null, 2));
await browser.close();
