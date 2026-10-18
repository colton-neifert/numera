// Run 108: sword swings in game, per rendered frame: swingU, kind, the sfx counters (swing whoosh, material
// impact), hitStop, and the blade tip's direction around the hero (deg, 0 = straight ahead, + = his right).
// A: in open air at the start spot (3 cuts). B: facing the meadow stone mb from 1.0 m (the tip strikes stone).
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "before";
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
const tap = async (k, ms = 80) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.hasSword = true; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(3000);
await tap("Digit1", 120); await page.waitForTimeout(1200);
const rec = (n) => L(async (n) => {
  const s = window.__three.scene, l = window.__gameTest.live(); const out = [];
  for (let i = 0; i < n; i++) {
    await new Promise((r) => requestAnimationFrame(r)); s.updateMatrixWorld(true);
    const b = s.getObjectByName("heroBlade"); let tip = null;
    if (b && b.visible) { const e = b.matrixWorld.elements; const tx = e[12] + e[4] * 0.7, tz = e[14] + e[6] * 0.7; const dx = tx - l.x, dz = tz - l.z;
      const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw), rx = Math.cos(l.yaw), rz = -Math.sin(l.yaw); tip = Math.round(Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz) * 57.3); }
    const c = window.__sfxCount || {};
    out.push({ i, u: l.swinging ? +l.swingU.toFixed(2) : null, k: l.swingKind, sw: c.swing || 0, mat: Object.entries(c).filter(([k]) => k.startsWith("mat")).map(([k, v]) => `${k}${v}`).join(","), hs: +l.hitStop.toFixed(2), tip, t: +l.playT.toFixed(3) });
  }
  return out;
}, n);
const res = {};
await L(() => { window.__sfxCount = {}; });
const pA = rec(40); for (let i = 0; i < 3; i++) { await tap("KeyV"); await page.waitForTimeout(350); } res.air = await pA;
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: -87.4, z: 42.75 }; }); await page.waitForTimeout(3000);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; window.__sfxCount = {}; }); await page.waitForTimeout(600);
const pB = rec(25); await tap("KeyV"); res.stone = await pB;
fs.writeFileSync(`screenshots/run108/${TAG}-swing.json`, JSON.stringify(res));
for (const k of ["air", "stone"]) console.log(k, res[k].filter((e) => e.u !== null || e.hs > 0).map((e) => `[u${e.u} k${e.k} sw${e.sw} ${e.mat} hs${e.hs} tip${e.tip}]`).join(" "));
await browser.close();
