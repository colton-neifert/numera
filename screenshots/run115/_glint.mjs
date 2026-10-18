// Run 115/119: are the tell glints shown (named foeTellGlint, found each frame)? Per frame: visible glints (and their distance to the hero), tell/growl counts.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const [name, fx, fz] = JSON.parse(process.argv[2] || '["grayfang",-92,-130]');
const { browser, page, L, errors } = await boot("high", { width: 480, height: 360 });
await L(([x, z]) => { window.__gameTest.set({ hasSword: true }); const l = window.__gameTest.live(); l.day = 0.4; l.god = false; l.warpTo = { x: x + 3.5, z }; }, [fx, fz]);
await page.waitForTimeout(4000);
const r = await L(async ([fx, fz]) => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live(); const raf = () => new Promise((r) => requestAnimationFrame(r));
  const find = () => { const gl = []; s.traverse((o) => { if (o.name === "foeTellGlint") gl.push(o); }); return gl; };
  const log = [], frames = []; window.__tells = []; const c0 = { ...(window.__sfxCount || {}) }; let n = 0;
  for (let i = 0; i < 70; i++) { l.speed = 0; await raf(); const c0x = window.__sfxCount || {}; const c = { tell: (c0x.tell || 0) - (c0.tell || 0), growl: (c0x.growl || 0) - (c0.growl || 0) }; const gl = find(); n = gl.length; s.updateMatrixWorld(true);
    const vis = gl.filter((g) => { let o = g; while (o) { if (!o.visible) return false; o = o.parent; } return true; }).map((g) => { const p = g.getWorldPosition(g.position.clone()); return +Math.hypot(p.x - l.x, p.z - l.z).toFixed(1); });
    const own = gl.map((g) => { let o = g, k = 0; while (o && o.visible) { o = o.parent; k++; } const p = g.getWorldPosition(g.position.clone()); return (g.visible ? "V" : "h") + (o ? "x" + k + (o.type || "") : "") + "@" + Math.round(Math.hypot(p.x - l.x, p.z - l.z)) + "s" + g.scale.x.toFixed(2); }).join(" ");
    log.push([+l.playT.toFixed(2), c.tell || 0, c.growl || 0, vis.join("/"), own]);
    if (vis.length && frames.length < 12) { const g = gl.find((g) => { let o = g; while (o) { if (!o.visible) return false; o = o.parent; } return true; }); const p = g.getWorldPosition(g.position.clone()); const cam = st.camera.clone(); cam.position.set(p.x + 2.2, p.y + 0.4, p.z + 2.2); cam.lookAt(p.x, p.y - 0.7, p.z); cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); frames.push([i, st.gl.domElement.toDataURL("image/jpeg", 0.85)]); }
  }
  return { n, log, frames, tells: window.__tells };
}, [fx, fz]);
r.frames.forEach(([i, u]) => fs.writeFileSync(`screenshots/run115/glint-${name}-${String(i).padStart(2, "0")}.jpg`, Buffer.from(u.split(",")[1], "base64")));
console.log(name, "glints", r.n, "tells", JSON.stringify(r.tells)); console.log("log [t, tell, growl, visible glint dist]", JSON.stringify(r.log));
console.log("errors", errors.slice(0, 2));
await browser.close();
