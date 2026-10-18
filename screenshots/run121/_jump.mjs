// Run 121 (copy of run106/_jump.mjs): jump -> land, every rendered frame: lowest leg point vs the terrain height under the hero (field.ts
// heightAt), cm (< 0 = in the ground), plus grounded / landSquash. Real input (jumpQueued).
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "before";
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__inp = await import(pick("/src/game/input.ts")); window.__field = await import(pick("/src/game/world3d/field.ts"));
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 14, z: -58 };
});
await page.waitForTimeout(3000);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; });
await page.waitForTimeout(1000);
const r = await L(async () => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live();
  const legs = ["heroLegL", "heroLegR"].map((n) => s.getObjectByName(n));
  const low = () => { let m = Infinity; for (const o of legs) { o.updateWorldMatrix(true, true); o.traverse((q) => { if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, e = q.matrixWorld.elements;
    for (let k = 0; k < p.count; k++) { const wy = e[1] * p.getX(k) + e[5] * p.getY(k) + e[9] * p.getZ(k) + e[13]; if (wy < m) m = wy; } }); } return m; };
  const log = [], frames = [];
  window.__sole = null; window.__inp.touchState.jumpQueued = true;
  for (let i = 0; i < 45; i++) {
    await new Promise((res) => requestAnimationFrame(res));
    const g = window.__field.heightAt(l.x, l.z);
    const L0 = legs[0], sh = L0.children.find((c) => c.type === "Group" && c.children.length), rt = L0.parent;
    log.push({ i, cm: +((low() - g) * 100).toFixed(1), gr: !!l.grounded, sq: +l.landSquash.toFixed(2), h: +((l.y - g) * 100).toFixed(0),
      th: +L0.rotation.x.toFixed(2), sh: sh ? +sh.rotation.x.toFixed(2) : null, ry: +rt.position.y.toFixed(3), rx: +rt.rotation.x.toFixed(2), gsy: +rt.parent.scale.y.toFixed(3), sole: (window.__sole || []).map((v) => +(v * 100).toFixed(1)), ppy: +rt.parent.position.y.toFixed(3) });
    if (frames.length < 16 && i % 2 === 0) { const cam = st.camera.clone(); cam.position.set(l.x + 3, g + 0.8, l.z); cam.lookAt(l.x, g + 0.55, l.z); cam.fov = 40; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); frames.push(st.gl.domElement.toDataURL("image/jpeg", 0.85)); }
  }
  return { log, frames };
});
r.frames.forEach((u, i) => fs.writeFileSync(`screenshots/run121/${TAG}-jump-${i}.jpg`, Buffer.from(u.split(",")[1], "base64")));
fs.writeFileSync(`screenshots/run121/${TAG}-jump.json`, JSON.stringify(r.log));
console.log(r.log.slice(0, 45).map((e) => JSON.stringify(e)).join("\n"));
await browser.close();
