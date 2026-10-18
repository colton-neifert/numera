// Run 107: gameplay camera at iPad size (1024x768). Per spot: hero height as a share of the frame, and what the
// camera->hero sight lines hit before the hero (raycast vs the scene), plus the frame. ENV TAG.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "before";
const { browser, page, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; });
const well = await L(async () => { const F = await import("/src/game/world3d/field.ts"); return F.WELL_AT; }).catch(() => ({ x: -38, z: -98 }));
const spots = [
  { name: "spawn", x: 14, z: -58, yaw: null },
  { name: "well", x: well.x + 0.5, z: well.z + 3.2, yaw: 0 },
  { name: "tuck", x: 6, z: -67.8, yaw: 0 },
  { name: "field", x: 60, z: -30, yaw: 0.8 },
  { name: "oak-street", x: 2, z: -112, yaw: Math.PI },
];
const out = [];
for (const s of spots) {
  await L((s) => { const l = window.__gameTest.live(); l.warpTo = { x: s.x, z: s.z }; }, s);
  await page.waitForTimeout(4000);
  if (s.yaw != null) await L((y) => { const l = window.__gameTest.live(); l.yaw = y; }, s.yaw);
  // Let the follow camera settle (game time; the box runs slow).
  const p0 = await L(() => window.__gameTest.live().playT);
  for (let w = 0; w < 90; w++) { await page.waitForTimeout(1000); if ((await L(() => window.__gameTest.live().playT)) - p0 > 2.5) break; }
  await L(() => { window.__gameTest.live().paused = true; });
  await page.waitForTimeout(1500);
  const m = await L(() => {
    const cam = window.__cam, hero = window.__hero.current || window.__hero, scene = window.__scene;
    const V = cam.position.constructor;
    hero.updateMatrixWorld(true);
    let minY = 1e9, maxY = -1e9; const v = new V();
    hero.traverse((o) => { if (!o.isMesh || !o.visible) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() > 0.9) return; const pa = o.geometry.attributes.position; if (!pa) return; for (let i = 0; i < pa.count; i += 7) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld); const p = v.clone().project(cam); if (p.z < 1) { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); } } });
    const frac = (maxY - minY) / 2;
    const l = window.__gameTest.live();
    return { frac: +frac.toFixed(3), camDist: +Math.hypot(cam.position.x - l.x, cam.position.z - l.z).toFixed(2), camUp: +(cam.position.y - l.y).toFixed(2) };
  });
  // Sight lines: three's Raycaster from the page bundle.
  const occ = await L(async () => {
    const mod = await import("/node_modules/.vite/deps/three.js");
    const cam = window.__cam, hero = window.__hero.current || window.__hero, scene = window.__scene, l = window.__gameTest.live();
    const inHero = (o) => { for (let p = o; p; p = p.parent) if (p === hero) return true; return false; };
    const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const res = [];
    for (const [nm, h] of [["head", 1.45], ["chest", 0.95], ["feet", 0.2]]) {
      const to = new mod.Vector3(l.x, l.y + h, l.z); const from = cam.position.clone();
      const dir = to.clone().sub(from); const len = dir.length(); dir.normalize();
      const rc = new mod.Raycaster(from, dir, 0.05, len - 0.35); rc.camera = cam;
      const hits = rc.intersectObjects(scene.children, true).filter((h) => h.object.isMesh && !inHero(h.object) && vis(h.object) && !(h.object.material?.transparent && h.object.material.opacity < 0.5));
      const f = hits[0];
      res.push(f ? { line: nm, blocked: true, at: +f.distance.toFixed(2), of: +len.toFixed(2), what: `${f.object.geometry.type}|${f.object.material?.color ? "#" + f.object.material.color.getHexString() : f.object.material?.type}|${f.object.name || f.object.parent?.name || ""}` } : { line: nm, blocked: false });
    }
    return res;
  });
  const u = await L(() => { const st = window.__three; st.gl.render(st.scene, st.camera); return st.gl.domElement.toDataURL("image/jpeg", 0.85); });
  fs.writeFileSync(`screenshots/run107/cam/${TAG}-${s.name}.jpg`, Buffer.from(u.split(",")[1], "base64"));
  await L(() => { window.__gameTest.live().paused = false; });
  const r = { ...s, ...m, occ };
  out.push(r);
  console.log(s.name, JSON.stringify({ frac: m.frac, camDist: m.camDist, camUp: m.camUp, blocked: occ.filter((o) => o.blocked).map((o) => `${o.line}:${o.what}@${o.at}/${o.of}`) }));
}
fs.writeFileSync(`screenshots/run107/cam-${TAG}.json`, JSON.stringify(out, null, 1));
await browser.close();
