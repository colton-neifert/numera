// Run 115: are the tell glints shown? Per frame: visible glints (and their distance to the hero), tell/growl counts.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const [name, fx, fz] = JSON.parse(process.argv[2] || '["grayfang",-92,-130]');
const { browser, page, L, errors } = await boot("high", { width: 480, height: 360 });
await L(([x, z]) => { window.__gameTest.set({ hasSword: true }); const l = window.__gameTest.live(); l.day = 0.4; l.god = false; l.warpTo = { x: x + 3.5, z }; }, [fx, fz]);
await page.waitForTimeout(4000);
const r = await L(async ([fx, fz]) => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live(); const raf = () => new Promise((r) => requestAnimationFrame(r));
  const gl = []; s.traverse((o) => { if (o.isGroup && o.children.length === 4 && o.children[3].geometry?.type === "OctahedronGeometry" && o.children[0].geometry?.type === "PlaneGeometry") gl.push(o); });
  const log = [], frames = [];
  for (let i = 0; i < 70; i++) { l.speed = 0; await raf(); const c = window.__sfxCount || {};
    const vis = gl.filter((g) => { let o = g; while (o) { if (!o.visible) return false; o = o.parent; } return true; }).map((g) => { const p = g.getWorldPosition(g.position.clone()); return +Math.hypot(p.x - l.x, p.z - l.z).toFixed(1); });
    log.push([+l.playT.toFixed(2), c.tell || 0, c.growl || 0, vis.join("/")]);
    if (vis.length && frames.length < 12) { const g = gl.find((g) => g.visible); const p = g.getWorldPosition(g.position.clone()); const cam = st.camera.clone(); cam.position.set(p.x + 2.2, p.y + 0.4, p.z + 2.2); cam.lookAt(p.x, p.y - 0.7, p.z); cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); frames.push([i, st.gl.domElement.toDataURL("image/jpeg", 0.85)]); }
  }
  return { n: gl.length, log, frames };
}, [fx, fz]);
r.frames.forEach(([i, u]) => fs.writeFileSync(`screenshots/run115/glint-${name}-${String(i).padStart(2, "0")}.jpg`, Buffer.from(u.split(",")[1], "base64")));
console.log(name, "glints", r.n, JSON.stringify(r.log));
console.log("errors", errors.slice(0, 2));
await browser.close();
