// Run 149: Night Grave gravestones (biome.tsx GraveBits, near the entry). Enters "grave", holds the hero at the spawn and
// renders fixed cameras (overview + four close pairs) -> screenshots/<DIR>/grave_<TAG>_<i>.jpg
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "v", DIR = process.env.DIR || "run149", W = 960, H = 640;
const { browser, page, L } = await boot(process.env.GFX || "high", { width: 640, height: 480 });
await L(() => { window.__gameTest.enter("grave"); return true; });
await page.waitForTimeout(8000);
await L(() => { const l = window.__gameTest.live(); l.god = true; window.__hold = [0, 16];
  const f = () => { const h = window.__hold; const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.speed = 0; requestAnimationFrame(f); }; f(); return true; });
await page.waitForTimeout(8000);
console.log("ys", JSON.stringify(await L(async () => { const f = await import("/src/game/world3d/field.ts"); return [[-6, 4], [4, 5], [11, 9], [0, 16]].map(([x, z]) => +f.heightAt(x, z).toFixed(2)); })));
if (process.env.FIND) console.log("find", JSON.stringify(await L(() => { const out = []; window.__three.scene.traverse((o) => { const p = o.geometry && o.geometry.parameters; if (o.isMesh && p && ((p.width === 0.8 && p.height === 0.96) || (p.width === 0.7 && p.height === 0.24) || (p.radiusTop === 0.085 && p.height === 1.42) || (p.width === 0.12 && p.height === 1.3))) { o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements; out.push([+e[12].toFixed(1), +e[13].toFixed(1), +e[14].toFixed(1)]); } }); return out; })));
console.log("state", JSON.stringify(await L(() => { const l = window.__gameTest.live(); return { world: window.__gameTest.get().world, x: l.x, z: l.z }; })));
const CAMS = process.env.CAMS ? JSON.parse(process.env.CAMS) : [[[0, 1.7, 15], [0, 0.5, 2]], [[-4, 1.3, 9.5], [-5, 0.6, 4.5]], [[5.5, 1.2, 8], [5.5, 0.6, 3.5]], [[-10, 1.3, 11.5], [-11, 0.6, 7.5]], [[9, 1.2, 12.5], [10.5, 0.6, 8.5]]];
let k = 0;
for (const [p, t] of CAMS) {
  const url = await L(async ([p, t, W, H]) => {
    const THREE = await import("/node_modules/.vite/deps/three.js");
    const { gl, scene } = window.__three;
    const cam = new THREE.PerspectiveCamera(55, W / H, 0.05, 400);
    cam.position.set(...p); cam.lookAt(...t); cam.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(W, H); rt.texture.colorSpace = THREE.SRGBColorSpace;
    gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null);
    const buf = new Uint8Array(W * H * 4); gl.readRenderTargetPixels(rt, 0, 0, W, H, buf); rt.dispose();
    const c = document.createElement("canvas"); c.width = W; c.height = H; const ctx = c.getContext("2d"); const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    ctx.putImageData(img, 0, 0); return c.toDataURL("image/jpeg", 0.9);
  }, [p, t, W, H]);
  const name = `screenshots/${DIR}/grave_${TAG}_${k++}.jpg`; fs.writeFileSync(name, Buffer.from(url.split(",")[1], "base64")); console.log(name);
}
await browser.close();
