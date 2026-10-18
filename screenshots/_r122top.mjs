// Run 122: top-down orthographic tiles of the meadow (hero parked at each tile centre so near-only content mounts).
// TILES=[[cx,cz,size]] PX=px TAG=name -> screenshots/run122/top_<TAG>_<cx>_<cz>.jpg
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const T = JSON.parse(process.env.TILES);
const PX = +(process.env.PX || 1000), TAG = process.env.TAG || "t";
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
for (const [cx, cz, size] of T) {
  await L(([x, z]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; window.__hold = [x, z, 0];
    if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; if (h) { const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.speed = 0; } requestAnimationFrame(f); }; f(); } }, [cx, cz]);
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(1000); const ok = await L(([x, z]) => { const c = window.__three.camera.position; return Math.hypot(c.x - x, c.z - z) < 12; }, [cx, cz]); if (ok && i > 5) break; }
  await page.waitForTimeout(2000);
  const url = await L(async ([cx, cz, size, PX]) => {
    const THREE = await import("/node_modules/.vite/deps/three.js");
    const { gl, scene } = window.__three;
    const h = size / 2;
    const cam = new THREE.OrthographicCamera(-h, h, h, -h, 1, 900);
    cam.position.set(cx, 400, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, cz); cam.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(PX, PX);
    const fog = scene.fog; scene.fog = null;
    gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null);
    scene.fog = fog;
    const buf = new Uint8Array(PX * PX * 4); gl.readRenderTargetPixels(rt, 0, 0, PX, PX, buf); rt.dispose();
    const c = document.createElement("canvas"); c.width = c.height = PX; const ctx = c.getContext("2d"); const img = ctx.createImageData(PX, PX);
    for (let y = 0; y < PX; y++) img.data.set(buf.subarray((PX - 1 - y) * PX * 4, (PX - y) * PX * 4), y * PX * 4);
    ctx.putImageData(img, 0, 0);
    ctx.fillStyle = "#fff"; ctx.font = "16px sans-serif"; ctx.fillText(`(${cx},${cz}) ${size}m  north(-z) up`, 6, 18);
    return c.toDataURL("image/jpeg", 0.8);
  }, [cx, cz, size, PX]);
  fs.writeFileSync(`screenshots/run122/top_${TAG}_${cx}_${cz}.jpg`, Buffer.from(url.split(",")[1], "base64"));
  console.log("tile", cx, cz);
}
await browser.close();
