// Run 106: which leg vertex is lowest (mesh, its position along facing / height vs l.y), with a pinned air pose.
import { boot } from "../_r26lib.mjs";
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(3000);
const probe = () => L(async () => {
  for (let n = 0; n < 15; n++) await new Promise((r) => requestAnimationFrame(r));
  const s = window.__three.scene, l = window.__gameTest.live(); const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw);
  const res = [];
  for (const nm of ["heroLegL", "heroLegR"]) { const o = s.getObjectByName(nm); o.updateWorldMatrix(true, true); let best = { y: Infinity };
    o.traverse((q) => { if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, e = q.matrixWorld.elements;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const wy = e[1] * x + e[5] * y + e[9] * z + e[13];
        if (wy < best.y) best = { y: wy, f: (e[0] * x + e[4] * y + e[8] * z + e[12] - l.x) * fx + (e[2] * x + e[6] * y + e[10] * z + e[14] - l.z) * fz, mesh: q.geometry.type + "/" + (q.parent?.name || q.parent?.type) + "/" + q.geometry.attributes.position.count }; } });
    res.push(`${nm} low ${((best.y - l.y) * 100).toFixed(1)} fwd ${(best.f * 100).toFixed(0)} ${best.mesh}`); }
  return res.join(" | ");
});
console.log("stand", await probe());
await L(() => { const l = window.__gameTest.live(); for (const [k, v] of Object.entries({ grounded: false, airVy: 2, jumpStretch: 0.5 })) Object.defineProperty(l, k, { configurable: true, get: () => v, set: () => {} }); });
for (const v of JSON.parse(process.env.V || "[[0.8,0.6,1.3,1.1]]")) { await L((v) => { globalThis.__tk = v; }, v); console.log(JSON.stringify(v), await probe()); }
await browser.close();
