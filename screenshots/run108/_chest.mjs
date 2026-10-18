// Run 108: open a real chest (meadow "maxe", the axe, at (-19.4, 8.2), 1.15 m south of it) and record the opening
// through the game camera: frames every ~0.25 game s, chestOpen.t, getItem, cheerT, sfx counters.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "before";
const { browser, page, L, errors } = await boot("high", { width: 1024, height: 768 });
// The lock is a math question in the game; the QA hooks forget the axe chest and unlock it directly.
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; window.__controlsTest.qaForgetChest("maxe"); l.warpTo = { x: -19.4, z: 9.35 }; });
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; window.__sfxCount = {}; });
await page.waitForTimeout(800);
console.log("chests", JSON.stringify(await L(() => window.__controlsTest.getChests().filter((c) => c.id === "maxe"))));
// The item card (and getItem) is cleared after 3 s of REAL time; the box runs ~1/50 speed, so it would vanish at
// chest t ~0.6. Hold getItem the way it is at real speed (set from the open to the end of the chest).
await L(() => { const l = window.__gameTest.live(); let v = null; Object.defineProperty(l, "getItem", { configurable: true, get: () => (l.chestOpen && l.chestOpen.t > 0.05 ? "axe" : v), set: (x) => { v = x; } }); });
await L(() => window.__controlsTest.qaUnlockChest("maxe"));
const r = await L(async () => {
  const st = window.__three, l = window.__gameTest.live(); const log = [], frames = []; let last = -1;
  for (let i = 0; i < 70; i++) {
    await new Promise((res) => requestAnimationFrame(res));
    const c = l.chestOpen; const t = c ? c.t : null;
    if (i > 5 && !c && last > 0) break;
    if (c && t - last >= 0.22) { last = t; st.gl.render(st.scene, st.camera); frames.push(st.gl.domElement.toDataURL("image/jpeg", 0.82));
      log.push({ t: +t.toFixed(2), item: l.getItem ? String(l.getItem.item ?? l.getItem.kind ?? JSON.stringify(l.getItem)).slice(0, 30) : null, cheer: +(l.cheerT || 0).toFixed(2), sfx: JSON.stringify(window.__sfxCount || {}) }); }
  }
  return { log, frames };
});
r.frames.forEach((u, i) => fs.writeFileSync(`screenshots/run108/${TAG}-chest-${i}.jpg`, Buffer.from(u.split(",")[1], "base64")));
fs.writeFileSync(`screenshots/run108/${TAG}-chest.json`, JSON.stringify(r.log));
for (const e of r.log) console.log(JSON.stringify(e));
console.log("frames", r.frames.length, "errors", errors.slice(0, 3));
await browser.close();
