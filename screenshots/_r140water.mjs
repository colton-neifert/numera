// Run 140: water sweep. Every flat water-coloured mesh in the meadow: compare its world vertices (shore edge) with fieldHeight.
// float = water above ground at that vertex (a visible gap/edge over grass), buried = ground above water (hidden under the bank).
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("low", { width: 480, height: 360 });
await page.waitForFunction(() => window.__gameTest && window.__three, null, { timeout: 90000 });
await L(() => window.__gameTest.enter("meadow"));
await page.waitForTimeout(12000);
await L(([a, d]) => { window.__r140all = a; window.__r140maxdy = d; }, [!!process.env.ALL, +(process.env.MAXDY || 0.6)]);
const r = await L(async () => {
  const ent = performance.getEntriesByType("resource").map((e) => e.name);
  const f = await import(ent.filter((n) => n.includes("/src/game/world3d/field.ts")).pop());
  const { scene } = window.__three; const THREE_V = scene.position.constructor;
  const out = []; const v = new THREE_V();
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes?.position) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m) return;
    const ALL = !!window.__r140all; const c = m.color || { r: 0, g: 0, b: 1, getHexString: () => "shader" };
    const isW = /water|pond|lake|river|moat|sea/i.test((o.name || "") + (m.name || "") + (o.parent?.name || "")) || (m.color && c.b > c.r * 1.05 && c.b >= c.g * 0.85 && c.b - c.r > 0.06) || !m.color;
    if (!isW && !ALL) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    const dy = bb.max.y - bb.min.y, dx = bb.max.x - bb.min.x, dz = bb.max.z - bb.min.z;
    if (dy > (window.__r140maxdy || 0.6) || Math.max(dx, dz) < (ALL ? 6 : 3)) return;
    const p = o.geometry.attributes.position; const n = p.count; const step = Math.max(1, Math.floor(n / 400));
    let fl = 0, fl3 = 0, bur = 0, cnt = 0, maxF = 0;
    for (let i = 0; i < n; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const gy = f.fieldHeight(v.x, v.z); const d = v.y - gy; cnt++;
      if (d > 0.1) fl++; if (d > 0.3) fl3++; if (d < -0.05) bur++; maxF = Math.max(maxF, d); }
    out.push({ name: (o.name || "") + ":" + m.type, col: "#" + c.getHexString(), op: +(m.opacity ?? 1).toFixed(2), cx: +((bb.min.x + bb.max.x) / 2).toFixed(0), cz: +((bb.min.z + bb.max.z) / 2).toFixed(0), size: +Math.max(dx, dz).toFixed(0), y: +bb.max.y.toFixed(2), verts: cnt, float: +(fl / cnt).toFixed(2), float30: +(fl3 / cnt).toFixed(2), buried: +(bur / cnt).toFixed(2), maxFloat: +maxF.toFixed(2) });
  });
  return out.sort((a, b) => b.float30 * b.size - a.float30 * a.size);
});
const lines = r.map((w) => `${String(w.cx).padStart(6)},${String(w.cz).padStart(6)} size ${String(w.size).padStart(5)} y ${w.y} ${w.col} op ${w.op} verts ${w.verts} float>0.1 ${w.float} float>0.3 ${w.float30} buried ${w.buried} maxFloat ${w.maxFloat} ${w.name}`);
fs.writeFileSync(process.env.OUT || "screenshots/run140/water-sweep.txt", lines.join("\n") + "\n");
console.log(lines.join("\n"));
await browser.close();
