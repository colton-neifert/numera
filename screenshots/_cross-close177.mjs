import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run177/dungeons/graph";
const URL = process.env.URL || "http://127.0.0.1:8080/?gfx=low";
const R = (i) => 16 - i * 64;
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 1024, height: 700 } });
page.setDefaultTimeout(90000);
const ev = (f, a) => page.evaluate(f, a);
await page.addInitScript(() => {
  const Real = window.WebSocket;
  class Mute { constructor() { this.readyState = 0; } addEventListener() {} removeEventListener() {} send() {} close() {} }
  window.WebSocket = function (url, proto) { if (String(proto).includes("vite-hmr")) return new Mute(); return new Real(url, proto); };
  window.WebSocket.prototype = Real.prototype; window.WebSocket.OPEN = 1; window.WebSocket.CLOSED = 3; window.WebSocket.CONNECTING = 0;
});
await page.goto(URL, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.addStyleTag({ content: "button.bg-black{display:none!important}" });
await ev(() => {
  const g = window.__gameTest;
  g.set({
    hp: 40, hasSword: true, hasShield: true, hasLantern: true, hasHeatSuit: true, hasWaterSuit: true,
    heroOutfit: "fire", wearSuit: "heat",
    quests: { leftTown: 1, wayMet: 3, heard_marsh: 1, heard_cavern: 1, rootsOpen: 1 },
    metNpcs: ["crater-open", "marsh-open", "cavern-open"],
  });
  const l = g.live(); l.god = true; l.paused = false; l.story = null; l.storyCue = null; l.cine = null; l.listen = "";
  g.enter("crater");
});
await page.waitForFunction(() => window.__gameTest.get().world === "crater" && !window.__gameTest.live().roomWarp, null, { timeout: 60000 });
const calm = () => ev(() => { const l = window.__gameTest.live(); l.paused = false; l.story = null; l.storyCue = null; l.cine = null; l.listen = ""; l.hint = ""; });
for (let i = 0; i < 5; i++) { await calm(); await page.keyboard.press("Space"); await page.waitForTimeout(180); }
await calm(); await page.waitForTimeout(600);
// stand just south of orange gap (-5.2, -42): z=-48+10=-38, look north; also side view of red
await ev(({ z }) => { const l = window.__gameTest.live(); l.warpTo = { x: -5.2, z }; l.yaw = Math.PI; l.y = 0; }, { z: R(1) + 10 });
await page.waitForTimeout(2800); await calm();
await ev(() => { const l = window.__gameTest.live(); l.yaw = Math.PI; l.camPitch = 0.55; l.hint = "Stone Crossing! Push each coloured stone onto its plate."; });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${OUT}/crater-crossing-gap.png` });
console.log("ok gap");
await ev(({ z }) => { const l = window.__gameTest.live(); l.warpTo = { x: 5.2, z }; l.yaw = Math.PI; l.camPitch = 0.55; }, { z: R(1) + 0 });
await page.waitForTimeout(2800); await calm();
await ev(() => { const l = window.__gameTest.live(); l.yaw = Math.PI; l.camPitch = 0.55; l.hint = "Stone Crossing! Matching colour fills the lava."; });
await page.waitForTimeout(900);
await page.screenshot({ path: `${OUT}/crater-crossing-red.png` });
console.log("ok red");
await browser.close();
