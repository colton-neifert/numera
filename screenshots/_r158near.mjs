// Run 158: list meshes / instances drawn near given points (bug hunting). node screenshots/_r158near.mjs x z [r]
import { chromium } from "playwright";
const [X, Z, RR] = [+process.argv[2], +process.argv[3], +(process.argv[4] ?? 7)];
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene, null, { timeout: 60000 });
await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [X, Z]);
await page.waitForTimeout(7000);
const R = await page.evaluate(([X, Z, RR]) => {
  const out = [];
  const V = window.__cam.position.constructor;
  const M = window.__cam.matrixWorld.constructor;
  window.__scene.updateMatrixWorld(true);
  const p = new V(), m = new M();
  window.__scene.traverse((o) => {
    if (!o.isMesh) return;
    let vis = true; for (let a = o; a; a = a.parent) if (!a.visible) { vis = false; break; }
    if (!vis) return;
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    const col = o.material?.color?.getHexString?.() ?? "";
    const path = []; for (let a = o; a && path.length < 4; a = a.parent) if (a.name) path.push(a.name);
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); p.setFromMatrixPosition(m);
        const d = Math.hypot(p.x - X, p.z - Z);
        if (d < RR) out.push({ inst: 1, t: g.type, d: +d.toFixed(1), at: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), col, path: path.join("<") });
      }
    } else {
      p.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
      const d = Math.hypot(p.x - X, p.z - Z);
      if (d < RR && g.boundingSphere.radius < 30) out.push({ t: g.type, d: +d.toFixed(1), at: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), r: +g.boundingSphere.radius.toFixed(2), col, path: path.join("<") });
    }
  });
  return out.sort((a, b) => a.d - b.d).slice(0, 80);
}, [X, Z, RR]);
for (const r of R) console.log(JSON.stringify(r));
await browser.close();
