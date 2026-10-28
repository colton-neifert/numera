// Run 158: list big meshes (bbox > 30 m) with their material type / flatShading and parent chain.
import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 640, height: 480 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene);
await p.waitForTimeout(8000);
const r = await p.evaluate(() => {
  const out = []; const l = window.__gameTest.live(); out.push(`hero ${l.x.toFixed(1)},${l.z.toFixed(1)}`);
  window.__scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox;
    const s = new (bb.max.constructor)(); o.getWorldScale(s);
    const w = Math.max((bb.max.x - bb.min.x) * s.x, (bb.max.z - bb.min.z) * s.z);
    if (w < 30) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const wp = new (bb.max.constructor)(); o.getWorldPosition(wp);
    const chain = []; for (let q = o.parent; q && chain.length < 4; q = q.parent) chain.push(q.name || q.type);
    out.push(`${g.type} w=${w | 0} h=${((bb.max.y - bb.min.y) * s.y) | 0} at=${wp.x | 0},${wp.z | 0} ${m.type} flat=${m.flatShading} vc=${m.vertexColors} obc=${m.customProgramCacheKey?.() ?? ""} col=#${m.color?.getHexString()} v=${o.visible} tris=${(g.index ? g.index.count : g.attributes.position.count) / 3 | 0} ${chain.join("<")}`);
  });
  return out;
});
console.log(r.join("\n"));
await b.close();
