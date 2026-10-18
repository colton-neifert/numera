// Run 111: look by eye at floating-prop candidates (run109/float-before.json). Per spot: warp near, then render
// the scene from a fixed camera 4 m off, 1.6 m up, looking at the candidate. ENV TAG, SPOTS (json [[x,z,name],...]).
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "before";
const SPOTS = process.env.SPOTS ? JSON.parse(process.env.SPOTS) : [[2, -88.8, "oak-cyl"], [-0.4, -95.6, "oak-cyl2"], [73.6, 537.7, "redbox"], [70, -108, "darkbox"], [54, -40, "darkbox2"], [-19.4, 7.4, "yellowbox"], [-63.4, -159.2, "sphere"], [4, -86, "brownbox"], [52.1, -173.8, "box-52"]];
const { browser, page, L } = await boot("high", { width: 800, height: 600 });
await L(async () => { const f = await import("/src/game/world3d/field.ts"); window.__H = f.heightAt; const l = window.__gameTest.live(); l.god = true; l.day = 0.4; });
for (const [x, z, name] of SPOTS) {
  await L(([x, z]) => { window.__gameTest.live().warpTo = { x: x + 5, z: z + 5 }; }, [x, z]);
  await page.waitForTimeout(3500);
  for (const [k, ox, oz] of [["a", 4, 2.5], ["b", -3, 3.5]]) {
    const u = await L(([x, z, ox, oz]) => {
      const st = window.__three; const cam = st.camera.clone(); const g = window.__H(x, z);
      cam.position.set(x + ox, g + 1.6, z + oz); cam.lookAt(x, g + 0.6, z); cam.fov = 55; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      st.gl.render(st.scene, cam); return st.gl.domElement.toDataURL("image/jpeg", 0.85);
    }, [x, z, ox, oz]);
    fs.writeFileSync(`screenshots/run111/${TAG}-${name}-${k}.jpg`, Buffer.from(u.split(",")[1], "base64"));
  }
  console.log("shot", name);
}
await browser.close();
