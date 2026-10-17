import { boot } from "../run55/_lib.mjs";
import fs from "node:fs";
const tag = process.argv[2] || "before";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 }, true);
await L(() => { window.__gameTest.live().warpTo = { x: 0, z: -100 }; });
await page.waitForTimeout(12000);
const CAM = { x: 10, y: 10, z: -76, lx: -2, ly: 2.5, lz: -112 };
await L((c) => { window.__gameTest.live().shotCam = c; }, CAM);
await page.waitForTimeout(15000);
await L(async () => { const m = await import('/src/game/world3d/house.tsx'); window.__HOUSES = m.HOUSES.filter((h) => h.world === 'meadow').map((h) => [h.id, h.x, h.z]); });
const one = () => page.evaluate(() => new Promise((res) => {
  const gl = window.__gl; const rbd = gl.renderBufferDirect.bind(gl); const seen = [];
  gl.renderBufferDirect = (c, s, g, m, o, gr) => { seen.push(o); return rbd(c, s, g, m, o, gr); };
  requestAnimationFrame(() => { seen.length = 0; gl.info.autoReset = false; gl.info.reset(); requestAnimationFrame(() => {
    gl.renderBufferDirect = rbd; const calls = gl.info.render.calls, tris = gl.info.render.triangles; gl.info.autoReset = true;
    const scene = window.__scene; const V = scene.position.constructor;
    const cl = {}; let npc = 0, merged = 0, saved = 0, house = 0;
    for (const o of seen) {
      if (o.userData.parts) { merged++; saved += o.userData.parts - 1; }
      let p = o, isNpc = false; const chain = []; while (p && p !== scene) { if (/^npc-/.test(p.name)) isNpc = true; chain.unshift(p); p = p.parent; }
      if (isNpc) { npc++; continue; }
      let hid = null; for (const q of chain) { if (q.type !== "Group") continue; const w = q.getWorldPosition(new V()); const h = window.__HOUSES.find((h) => Math.abs(h[1] - w.x) < 0.05 && Math.abs(h[2] - w.z) < 0.05); if (h) { hid = h[0]; break; } }
      if (hid) { const k = "house " + hid; cl[k] = (cl[k] || 0) + 1; house++; continue; }
      const a = chain[Math.min(3, chain.length - 1)]; const w = a.getWorldPosition(new V());
      const k = `d3 ${a.type}[${a.children.length}] @${Math.round(w.x)},${Math.round(w.z)}`; cl[k] = (cl[k] || 0) + 1;
    }
    res({ calls, tris, npc, house, merged, saved, top: Object.entries(cl).sort((a, b) => b[1] - a[1]).slice(0, 25) });
  }); });
}));
const s = []; for (let i = 0; i < 5; i++) { s.push(await one()); await page.waitForTimeout(500); }
const med = (f) => s.map(f).sort((a, b) => a - b)[2];
const r = { calls: med((x) => x.calls), tris: med((x) => x.tris), npc: med((x) => x.npc), house: med((x) => x.house), saved: med((x) => x.saved), samples: s.map((x) => x.calls), top: s[2].top };
console.log(JSON.stringify({ ...r, top: undefined }));
for (const t of r.top) console.log(" ", t[1], t[0]);
fs.writeFileSync(`screenshots/run69/${tag}-view.json`, JSON.stringify(r, null, 1));
await page.screenshot({ path: `screenshots/run69/${tag}-oakstead-view.png` });
console.log("ERR", errors.slice(0, 3));
await browser.close();
