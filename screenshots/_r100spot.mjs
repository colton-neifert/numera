// Run 100: is a spot clear? Raycasts down on a 9 m disc and lists anything standing above the ground; plus a still.
import { boot } from "./_r26lib.mjs";
import { appModule, place } from "./_r94lib.mjs";
import fs from "fs";
const SP = process.env.SP.split(";").map((s) => s.split(",").map(Number));
const { browser, page, L } = await boot("high", { width: 1024, height: 700 });
await L(async (u) => { window.__grid = await import(u); }, await appModule(L, "/src/game/world3d/lush/grid.ts"));
await L(() => { window.__gameTest.live().god = true; });
for (const [x, z] of SP) {
  await place(L, x, z + 14, 0);
  await page.waitForTimeout(9000);
  const r = await L(([x, z]) => {
    const T = window.__three; const THREE = T.camera.constructor; // not used
    const rc = new (Object.getPrototypeOf(T.raycaster).constructor)();
    const hits = {};
    for (let a = 0; a < 16; a++) for (const rr of [0, 2, 4, 6, 8, 10]) {
      const px = x + Math.cos(a / 16 * 6.283) * rr, pz = z + Math.sin(a / 16 * 6.283) * rr;
      rc.set(new T.camera.position.constructor(px, 80, pz), new T.camera.position.constructor(0, -1, 0)); rc.camera = T.camera;
      const g = window.__grid.sampleH(px, pz);
      for (const h of rc.intersectObjects(T.scene.children, true)) {
        if (h.point.y < g + 0.9) break;
        let o = h.object, n = o.name || o.type; let p = o.parent; let path = n; for (let k = 0; k < 3 && p; k++) { path = (p.name || p.type) + "/" + path; p = p.parent; }
        if (!h.object.visible) continue;
        const key = path + " y" + (h.point.y - g).toFixed(1);
        hits[key] = (hits[key] || 0) + 1; break;
      }
    }
    return hits;
  }, [x, z]);
  console.log("spot", x, z, JSON.stringify(r));
  const url = await L(([x, z]) => { const st = window.__three; const cam = st.camera.clone(); const g = window.__grid.sampleH(x, z); cam.position.set(x + 14, g + 7, z + 14); cam.lookAt(x, g + 2, z); cam.updateMatrixWorld(); st.gl.render(st.scene, cam); return st.gl.domElement.toDataURL("image/jpeg", 0.85); }, [x, z]);
  fs.writeFileSync(`screenshots/run100/spot_${x}_${z}.jpg`, Buffer.from(url.split(",")[1], "base64"));
}
await browser.close();
