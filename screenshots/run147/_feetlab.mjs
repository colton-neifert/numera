import { chromium } from "playwright";
const TAG = process.argv[2] || "fl";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
for (const anim of (process.env.ANIMS||"idle,walk,run").split(",")) {
  const p = await b.newPage({ viewport: { width: 400, height: 400 } });
  await p.goto(`http://127.0.0.1:8080/charlab?who=hero&anim=${anim}&cam=custom&p=${process.env.P||"2.2,0.3,0"}&t=${process.env.T||"0,0.3,0"}&fov=30`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => document.querySelector("canvas"), null, { timeout: 120000 });
  await p.waitForTimeout(9000);
  for (let i = 0; i < 4; i++) {
    const r = await p.evaluate(() => { const s = window.__scene; if (!s) return "noscene"; const legs = ["heroLegL", "heroLegR"].map((n) => s.getObjectByName(n)); if (!legs[0]) return "nolegs"; let root = legs[0]; while (root.parent && root.parent !== s) root = root.parent; const v = legs[0].position.clone(); return { rootY: root.position.y, rot: legs.map((g) => +g.rotation.x.toFixed(2)), min: legs.map((g) => { g.updateWorldMatrix(true, true); let m = 9; g.traverseVisible((o) => { if (!o.isMesh) return; const pa = o.geometry.attributes.position; for (let k = 0; k < pa.count; k++) { v.fromBufferAttribute(pa, k).applyMatrix4(o.matrixWorld); m = Math.min(m, v.y); } }); return +m.toFixed(3); }) }; });
    console.log(anim, i, JSON.stringify(r));
    await p.screenshot({ path: `feet-${TAG}-${anim}${i}.jpg`, quality: 85 }); await p.waitForTimeout(130);
  }
  await p.close();
}
await b.close();
