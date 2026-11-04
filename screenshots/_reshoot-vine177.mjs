// Run 177 DUNGEON_GRAPH i: Vine Climb + Canopy Walk evidence shots (v3 — set y with warp)
import { chromium } from "playwright";
import fs from "fs";
const OUT = "screenshots/run177/dungeons/graph";
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.URL || "http://127.0.0.1:8080/?gfx=low";
const R = (i) => 16 - i * 64;
// [world, label, room, x, zOff, yaw, y, camLift]
const SHOTS = [
  ["cavern", "vine", 3, 4.0, 8, Math.PI / 2, 0, 4.2],
  ["cavern", "vine-top", 3, 14.2, 8, -Math.PI / 2, 3.3, 1.4],
  ["cavern", "canopy", 8, -5.2, 8, Math.PI, 1.5, 3.0],
  ["cavern", "canopy-side", 8, 10.5, 2, -Math.PI / 2, 0, 3.4],
];
const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const info = {};
for (const [W, label, room, x, zOff, yaw, y, camLift] of SHOTS) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 700 } });
  page.setDefaultTimeout(90000);
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e.message || e).slice(0, 160)));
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
      const l = g.live(); l.god = true; l.paused = false; l.story = null; l.storyCue = null; l.cine = null; l.listen = "";
      g.enter(w);
    }, W);
    await page.waitForFunction((w) => window.__gameTest.get().world === w && !window.__gameTest.live().roomWarp, W, { timeout: 60000 });
    const calm = () => ev(() => { const l = window.__gameTest.live(); l.paused = false; l.story = null; l.storyCue = null; l.cine = null; l.listen = ""; });
    for (let i = 0; i < 5; i++) { await calm(); await page.keyboard.press("Space"); await page.waitForTimeout(180); }
    await calm(); await page.waitForTimeout(800);
    // pin position + height in one tick so climb-rect eject doesn't fire
    await ev(({ x, z, yaw, y, camLift }) => {
      const l = window.__gameTest.live();
      l.warpTo = null;
      l.x = x; l.z = z; l.yaw = yaw;
      l.y = y; l.grounded = true; l.speed = 0; l.vx = 0; l.vy = 0;
      l.ledge = null; l.climbing = null; l.listen = ""; l.hint = "";
      l.camLift = camLift;
      l.god = true;
    }, { x, z: R(room) + zOff, yaw, y, camLift });
    for (let i = 0; i < 12; i++) {
      await ev(({ x, z, yaw, y, camLift }) => {
        const l = window.__gameTest.live();
        l.x = x; l.z = z; l.yaw = yaw; l.y = Math.max(l.y, y); l.grounded = true;
        l.speed = 0; l.vx = 0; l.vy = 0; l.ledge = null; l.listen = ""; l.camLift = camLift;
      }, { x, z: R(room) + zOff, yaw, y, camLift });
      await page.waitForTimeout(80);
    }
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${OUT}/${W}-${label}.png` });
    const pos = await ev(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), y: +l.y.toFixed(2), z: +l.z.toFixed(2) }; });
    info[`${W}-${label}`] = { ok: true, pos, errs: errs.slice(0, 3) };
    console.log("ok", W, label, pos);
  } catch (e) {
    info[`${W}-${label}`] = { ok: false, err: String(e.message || e).slice(0, 200) };
    console.log("FAIL", W, label, String(e.message || e).slice(0, 160));
  }
  await page.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/shots-vine.json`, JSON.stringify(info, null, 2));
console.log("done");
