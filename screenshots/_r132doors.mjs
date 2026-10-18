// Run 129: free-camera close-up of each dungeon's first door. WORLDS=a,b TAG=x -> screenshots/run132/door_<TAG>_<world>.jpg
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const WORLDS = (process.env.WORLDS || "cavern,marsh,grove,crater,lake,grave,waste,echo,ridge,spire,fen,hollow,vault").split(",");
const TAG = process.env.TAG || "a";
const { browser, page, L, errors } = await boot("high", { width: 480, height: 360 });
for (const w of WORLDS) {
  await L((w) => window.__gameTest.enter(w), w);
  await page.waitForFunction((w) => window.__gameTest.get().currentWorld === w, w, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(7000);
  const url = await L(async (w) => {
    const ent = performance.getEntriesByType("resource").map((e) => e.name);
    const pz = await import(ent.filter((n) => n.includes("/src/game/world3d/puzzles.ts")).pop());
    const d = pz.PUZZLES[w]?.doors?.[0]; if (!d) return null;
    const THREE = await import("/node_modules/.vite/deps/three.js");
    const { gl, scene } = window.__three; const W = 720, H = 540; const cam = new THREE.PerspectiveCamera(50, W / H, 5, 300);
    cam.position.set(d.x + 1.5, 2.6, d.z + 12); cam.lookAt(d.x, 1.9, d.z); cam.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(W, H); rt.texture.colorSpace = THREE.SRGBColorSpace;
    gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null);
    const buf = new Uint8Array(W * H * 4); gl.readRenderTargetPixels(rt, 0, 0, W, H, buf); rt.dispose();
    const c = document.createElement("canvas"); c.width = W; c.height = H; const ctx = c.getContext("2d"); const img = ctx.createImageData(W, H);
    for (let yy = 0; yy < H; yy++) img.data.set(buf.subarray((H - 1 - yy) * W * 4, (H - yy) * W * 4), yy * W * 4);
    ctx.putImageData(img, 0, 0); return c.toDataURL("image/jpeg", 0.82);
  }, w);
  if (url) fs.writeFileSync(`screenshots/run132/door_${TAG}_${w}.jpg`, Buffer.from(url.split(",")[1], "base64"));
  console.log(w, url ? "ok" : "no door");
}
console.log("errors", errors.length, JSON.stringify(errors.slice(0, 2)));
await browser.close();
