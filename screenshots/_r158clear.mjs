// Run 158: find the nearest open yard spot to a point (clear of houses, trunks, water, paths). node screenshots/_r158clear.mjs x z
import { chromium } from "playwright";
const [X, Z] = [+process.argv[2], +process.argv[3]];
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 480, height: 360 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 90000 });
await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [X, Z]);
await page.waitForTimeout(4000);
await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [X, Z]);
await page.waitForTimeout(8000);
const R = await page.evaluate(async ([X, Z]) => {
  const f = await import("/src/game/world3d/field.ts");
  const h = await import("/src/game/world3d/house.tsx");
  const huts = h.HOUSES.filter((q) => q.world === "meadow").map((q) => ({ ...q, ...h.houseSize(q) }));
  const trees = [...window.__treeSolids.values()].flat();
  const hutD = (x, z) => Math.min(...huts.map((q) => { const dx = Math.max(0, Math.abs(x - q.x) - q.w / 2), dz = Math.max(0, Math.abs(z - q.z) - q.d / 2); return Math.hypot(dx, dz); }));
  const inHut = (x, z) => hutD(x, z) === 0;
  // Run 158: anything else built there (walls, props, stalls): bounding spheres of visible non-hero meshes.
  const V = window.__cam.position.constructor; const c = new V(); const props = [];
  window.__scene.updateMatrixWorld(true);
  window.__scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    for (let a = o; a; a = a.parent) { if (!a.visible) return; if (a.name && a.name.startsWith("hero")) return; }
    const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
    const r = g.boundingSphere.radius * Math.max(o.matrixWorld.getMaxScaleOnAxis(), 0.01);
    if (r < 0.6 || r > 12) return;
    c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld);
    if (Math.hypot(c.x - X, c.z - Z) < 40) props.push({ x: c.x, z: c.z, r });
  });
  const propD = (x, z) => Math.min(99, ...props.map((p) => Math.hypot(p.x - x, p.z - z) - p.r));
  const best = [];
  for (let r = 0; r <= 30; r += 1) for (let a = 0; a < 24; a++) {
    const x = X + Math.cos((a / 24) * 6.283) * r, z = Z + Math.sin((a / 24) * 6.283) * r;
    const hd = hutD(x, z), td = Math.min(...trees.map((t) => Math.hypot(t.x - x, t.z - z) - t.r));
    const pd = propD(x, z);
    const ok = hd > 3 && td > 2.5 && pd > 1.2 && !f.standingInWater(x, z) && f.pathU(x, z) < 0.2;
    if (ok) best.push({ x: +x.toFixed(1), z: +z.toFixed(1), r, hd: +hd.toFixed(1), td: +td.toFixed(1), pd: +pd.toFixed(1) });
    if (best.length > 4) break;
    if (r === 8 && a % 3 === 0) best.push({ dbg: 1, x: +x.toFixed(1), z: +z.toFixed(1), hd: +hd.toFixed(1), td: +td.toFixed(1), pd: +pd.toFixed(1), w: f.standingInWater(x, z), p: +f.pathU(x, z).toFixed(2) });
  }
  return { here: { inHut: inHut(X, Z), hd: hutD(X, Z) }, best: best.slice(0, 14) };
}, [X, Z]);
console.log(JSON.stringify(R));
await browser.close();
