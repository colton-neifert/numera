// Run 151: clutter census + gameplay shots. SPOTS=[[name,x,z],...]. For each spot: hold the hero there, 4 facings
// (gameplay camera, screenshot each), then list visible meshes whose bounds lie within R m of the hero and are small
// (radius < 3), grouped by geometry type + colour: singles count and instanced count (instances within R).
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const S = JSON.parse(process.env.SPOTS), TAG = process.env.TAG || "v", R = +(process.env.R || 25), FACE = JSON.parse(process.env.FACE || "[0,1.57,3.14,4.71]");
const DAY = +(process.env.DAY || 0.42);
const { browser, page, L } = await boot(process.env.GFX || "low", { width: 1024, height: 768 });
const all = {};
for (const [name, x, z] of S) {
  for (let k = 0; k < FACE.length; k++) {
    await L(([x, z, yaw, day]) => { window.__hold = [x, z, yaw, day];
      if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.yaw = h[2]; l.day = h[3]; l.speed = 0; requestAnimationFrame(f); }; f(); } }, [x, z, FACE[k], DAY]);
    await page.waitForTimeout(k === 0 ? 9000 : 4000);
    await page.screenshot({ path: `screenshots/run151/cz_${TAG}_${name}_${k}.jpg`, type: "jpeg", quality: 80 });
  }
  const c = await L((R) => {
    const l = window.__gameTest.live(); const T = window.__three; const groups = {}; const m4 = new T.camera.matrixWorld.constructor(); const v = new T.camera.position.constructor();
    T.scene.traverse((o) => {
      if (!o.isMesh) return; for (let p = o; p; p = p.parent) if (!p.visible) return; if (!o.layers.isEnabled(0)) return;
      const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const col = o.material?.color ? "#" + o.material.color.getHexString() : "-";
      const key = (o.name ? o.name + "|" : "") + g.type + "|" + col + "|" + (g.boundingSphere?.radius ?? 0).toFixed(2);
      if (o.isInstancedMesh) { let n = 0; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld); v.setFromMatrixPosition(m4); if (Math.hypot(v.x - l.x, v.z - l.z) < R) n++; } if (n) { groups[key] = groups[key] || { single: 0, inst: 0 }; groups[key].inst += n; } return; }
      const s = g.boundingSphere.clone().applyMatrix4(o.matrixWorld); if (s.radius > 3) return; if (Math.hypot(s.center.x - l.x, s.center.z - l.z) > R) return;
      groups[key] = groups[key] || { single: 0, inst: 0 }; groups[key].single++;
    });
    return Object.entries(groups).sort((a, b) => b[1].single + b[1].inst - (a[1].single + a[1].inst)).slice(0, 40);
  }, R);
  all[name] = c;
  console.log("==", name, x, z); for (const [k, v] of c) console.log(`${String(v.single).padStart(4)} ${String(v.inst).padStart(5)}  ${k}`);
}
fs.writeFileSync(`screenshots/run151/census_${TAG}.json`, JSON.stringify(all));
await browser.close();
