// Run 157 (village shrink): start point args 7/8. Run 156 WALL_AUDIT: sweep the meadow surface; at each grid point try 8 short moves through the real collision.
// A move that gets stopped with no solid-looking mesh within reach (rays at knee, chest and head height) is an
// "invisible wall" candidate. Clusters are printed and the worst get a screenshot.
import { chromium } from "playwright";
import fs from "fs";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
page.on("pageerror", (e) => console.log("ERR", e.message));
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 60000 });
await page.waitForTimeout(2500);
const L = (f, a) => page.evaluate(f, a);
for (let k = 0; k < 2; k++) { await L(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [+(process.argv[7] ?? 0), +(process.argv[8] ?? 60)]); await page.waitForTimeout(2000); }
await page.waitForTimeout(2000);
const X0 = +(process.argv[2] ?? -260), X1 = +(process.argv[3] ?? 260), Z0 = +(process.argv[4] ?? -330), Z1 = +(process.argv[5] ?? 230), STEP = +(process.argv[6] ?? 5), SX0 = +(process.argv[7] ?? 0), SZ0 = +(process.argv[8] ?? 60);
// Phase 1: which grid points can the hero actually walk to from the field? (flood fill through real collision)
const reach = await L(([X0, X1, Z0, Z1, S, SX, SZ]) => {
  const key = (x, z) => `${x},${z}`;
  const seen = new Set();
  const sx = Math.round(SX / S) * S, sz = Math.round(SZ / S) * S;
  const q = [[sx, sz]];
  seen.add(key(sx, sz));
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (q.length) {
    const [x, z] = q.pop();
    for (const [dx, dz] of D) {
      const nx = x + dx * S, nz = z + dz * S;
      if (nx < X0 || nx > X1 || nz < Z0 || nz > Z1 || seen.has(key(nx, nz))) continue;
      const r = window.__collide(x, z, nx, nz);
      if (Math.hypot(r.x - nx, r.z - nz) > 0.5) continue;
      seen.add(key(nx, nz));
      q.push([nx, nz]);
    }
  }
  return [...seen];
}, [X0, X1, Z0, Z1, STEP, SX0, SZ0]);
console.log("reachable", reach.length);
await L(() => { window.__three.scene.traverse((o) => { if (o.isInstancedMesh) { o.computeBoundingSphere(); o.computeBoundingBox?.(); } }); });
const found = [];
const byX = new Map();
for (const k of reach) { const [x, z] = k.split(",").map(Number); if (!byX.has(x)) byX.set(x, []); byX.get(x).push(z); }
for (const [x, zs] of byX) {
  const col = await L(([x, zs]) => {
    const st = window.__three;
    const THREE_V = st.camera.position.constructor;
    const rc = st.raycaster;
    const scene = st.scene;
    const out = [];
    const solid = (h) => {
      const m = h.object.material;
      const mm = Array.isArray(m) ? m[0] : m;
      if (!mm || mm.visible === false || mm.colorWrite === false) return false;
      if (mm.transparent && mm.opacity < 0.15) return false;
      if (h.object.type === "Points" || h.object.type === "Line" || h.object.type === "Sprite") return false;
      return true;
    };
    for (const z of zs) {
      rc.far = 400;
      rc.set(new THREE_V(x, 200, z), new THREE_V(0, -1, 0));
      const gh = rc.intersectObject(scene, true).find(solid);
      if (!gh) continue;
      const gy = gh.point.y;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const dx = Math.sin(a), dz = Math.cos(a);
        const r = window.__collide(x, z, x + dx * 0.6, z + dz * 0.6);
        const moved = (r.x - x) * dx + (r.z - z) * dz;
        if (moved > 0.3) continue;
        let seen = false;
        for (const hy of [0.25, 0.7, 1.3, 2.0]) {
          rc.far = 1.6;
          rc.set(new THREE_V(x - dx * 0.2, gy + hy, z - dz * 0.2), new THREE_V(dx, 0, dz));
          if (rc.intersectObject(scene, true).some(solid)) { seen = true; break; }
        }
        if (!seen) {
          rc.far = 400;
          rc.set(new THREE_V(x + dx * 0.9, 200, z + dz * 0.9), new THREE_V(0, -1, 0));
          const g2 = rc.intersectObject(scene, true).find(solid);
          if (g2 && Math.abs(g2.point.y - gy) > 0.6) seen = true;
        }
        if (!seen) out.push({ x, z, k, tags: r.tags });
      }
    }
    return out;
  }, [x, zs]);
  found.push(...col);
}
// Cluster.
const cl = [];
for (const p of found) {
  const c = cl.find((c) => Math.hypot(c.x - p.x, c.z - p.z) < STEP * 2.5);
  if (c) { c.n++; c.pts.push(p); } else cl.push({ x: p.x, z: p.z, n: 1, pts: [p] });
}
cl.sort((a, b) => b.n - a.n);
fs.writeFileSync(process.argv[9] ?? "/tmp/walls.json", JSON.stringify(cl, null, 1));
console.log("blocked-unseen", found.length, "clusters", cl.length);
for (const c of cl.slice(0, 25)) console.log(c.x, c.z, c.n, [...new Set(c.pts.flatMap((p) => p.tags || []))].slice(0, 6).join(" "));
await browser.close();
