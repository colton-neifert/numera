// Run 105: the landing squash held at landSquash = 1 (and 0.5), standing still: lowest leg point vs the standing
// pose (cm, < 0 = into the ground), for a few leg-bend / body-drop settings (TEMP tunable __landT, probe only).
import { boot } from "../_r26lib.mjs";
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(3000);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0;
  const s = window.__three.scene; const legs = ["heroLegL", "heroLegR"].map((n) => s.getObjectByName(n));
  window.__low = () => { let m = Infinity; for (const o of legs) { o.updateWorldMatrix(true, true); o.traverse((q) => { if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, e = q.matrixWorld.elements;
    for (let k = 0; k < p.count; k++) { const wy = e[1] * p.getX(k) + e[5] * p.getY(k) + e[9] * p.getZ(k) + e[13]; if (wy < m) m = wy; } }); } return m - l.y; };
  window.__SQ = 0; Object.defineProperty(l, "landSquash", { configurable: true, get: () => window.__SQ, set: () => {} });
});
const settle = () => L(async () => { for (let n = 0; n < 14; n++) await new Promise((r) => requestAnimationFrame(r)); });
await page.waitForTimeout(1000); await settle();
const base = await L(() => window.__low());
const V = JSON.parse(process.env.V || "[[0,0.5,0.08,0.08],[0,0.5,0,0],[0.4,0.8,0.04,0],[0.4,0.8,0.06,0],[0.5,1,0.06,0],[0.3,0.6,0.03,0]]");
for (const v of V) {
  const r = [];
  for (const sq of [1, 0.5]) { await L(([v, sq]) => { globalThis.__landT = v; window.__SQ = sq; }, [v, sq]); await settle(); r.push(await L((b) => +((window.__low() - b) * 100).toFixed(1), base)); }
  console.log(JSON.stringify(v), "sq1", r[0], "sq0.5", r[1]);
}
await browser.close();
