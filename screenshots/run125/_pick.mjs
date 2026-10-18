// Run 125: what mesh sits in front of an NPC's mouth? Raycast from the front view (as _views.mjs) through screen points.
import { boot } from "../_r26lib.mjs";
const ID = process.argv[2] || "cobb";
const { browser, page, L } = await boot("high", { width: 480, height: 480 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; l.noBlink = true; });
await page.waitForTimeout(6000);
console.log(JSON.stringify(await L((id) => {
  const st = window.__three, s = st.scene; const g = s.getObjectByName(`npc-${id}`); const p = g.position, yaw = g.rotation.y;
  const cam = st.camera.clone(); cam.position.set(p.x - Math.sin(yaw) * 3, p.y + 1.3, p.z - Math.cos(yaw) * 3); cam.lookAt(p.x, p.y + 1.0, p.z); cam.fov = 40; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const rc = st.raycaster; const out = [];
  for (const [nx, ny] of [[0, 0.33], [-0.05, 0.33], [0.05, 0.33], [0, 0.3], [0, 0.36]]) {
    rc.setFromCamera({ x: nx, y: ny }, cam); const h = rc.intersectObject(g, true)[0]; if (!h) { out.push(null); continue; }
    const m = h.object, chain = []; for (let o = m; o && o !== g && chain.length < 8; o = o.parent) chain.push((o.name || o.type) + (o.userData && Object.keys(o.userData).length ? JSON.stringify(o.userData).slice(0, 60) : ""));
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    out.push({ at: [nx, ny], d: +h.distance.toFixed(2), geo: m.geometry.type, params: m.geometry.parameters, color: mat?.color?.getHexString?.(), vc: !!m.geometry.attributes.color, faceCol: h.face && m.geometry.attributes.color ? [0,1,2].map((k)=>+m.geometry.attributes.color.array[h.face.a*m.geometry.attributes.color.itemSize+k].toFixed(2)) : null, chain, local: m.worldToLocal(h.point.clone()).toArray().map((v) => +v.toFixed(3)) });
  }
  return out;
}, ID)));
await browser.close();
