// Run 108: chest reveal framing candidates. Opens the axe chest, waits for the hold-aloft pose, then renders the
// same frame from candidate cameras (angle a from behind him, distance, height, look height) set by hand.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; window.__controlsTest.qaForgetChest("maxe"); l.warpTo = { x: -19.4, z: 9.35 }; });
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; });
await page.waitForTimeout(800);
await L(() => { const l = window.__gameTest.live(); let v = null; Object.defineProperty(l, "getItem", { configurable: true, get: () => (l.chestOpen && l.chestOpen.t > 0.05 ? (window.__aloft || "axe") : v), set: (x) => { v = x; } }); });
await L(() => window.__controlsTest.qaUnlockChest("maxe"));
const C = JSON.parse(process.argv[2] || "[[1.65,3.6,1.89,1.05,0.45],[2.2,4.0,1.75,1.3,1]]");
const out = await L(async (C) => {
  const st = window.__three, l = window.__gameTest.live();
  for (let i = 0; i < 400; i++) { await new Promise((r) => requestAnimationFrame(r)); if (l.chestOpen && l.chestOpen.t > 1.3) break; }
  const ch = l.chestOpen; const res = [];
  for (const items of [["axe"], ["compass"], ["ocarina"], ["heart"]]) {
    window.__aloft = items[0];
    for (let k = 0; k < 3; k++) await new Promise((r) => requestAnimationFrame(r));
    for (const [a, d, h, ly, kk] of C) {
      const dx = ch.x - l.x, dz = ch.z - l.z, len = Math.hypot(dx, dz) || 1, bx = -dx / len, bz = -dz / len;
      const ox = bx * Math.cos(a) + bz * Math.sin(a), oz = -bx * Math.sin(a) + bz * Math.cos(a);
      st.camera.position.set(l.x + ox * d, l.y + h, l.z + oz * d);
      st.camera.lookAt((l.x + ch.x) * 0.5 * (1 - kk) + l.x * kk, l.y + ly, (l.z + ch.z) * 0.5 * (1 - kk) + l.z * kk);
      st.gl.render(st.scene, st.camera);
      res.push(st.gl.domElement.toDataURL("image/jpeg", 0.8));
    }
  }
  return { res, t: ch.t, hero: [l.x, l.z, l.yaw], chest: [ch.x, ch.z] };
}, C);
out.res.forEach((u, i) => fs.writeFileSync(`screenshots/run108/cc-${i}.jpg`, Buffer.from(u.split(",")[1], "base64")));
console.log(JSON.stringify({ t: out.t, hero: out.hero, chest: out.chest, n: out.res.length }));
await browser.close();
