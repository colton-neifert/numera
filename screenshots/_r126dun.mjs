// Run 126: each dungeon's entrance room (game camera at spawn) + a free-camera close view of its push blocks.
// WORLDS=a,b TAG=x -> screenshots/run126/dun_<TAG>_<world>.jpg and blk_<TAG>_<world>.jpg; logs spawn, block spots, draw calls.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const WORLDS = (process.env.WORLDS || "cavern,marsh,grove,crater,lake,grave,waste,echo,ridge,spire,fen,hollow,vault").split(",");
const TAG = process.env.TAG || "a";
const { browser, page, L, errors } = await boot("high", { width: 640, height: 480 });
for (const w of WORLDS) {
  await L((w) => window.__gameTest.enter(w), w);
  await page.waitForFunction((w) => window.__gameTest.get().currentWorld === w, w, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(9000);
  const info = await L(async (w) => {
    const ent = performance.getEntriesByType("resource").map((e) => e.name);
    const pz = await import(ent.filter((n) => n.includes("/src/game/world3d/puzzles.ts")).pop());
    const l = window.__gameTest.live(); const r = window.__three.gl.info.render;
    return { x: +l.x.toFixed(1), z: +l.z.toFixed(1), y: +(l.y ?? 0).toFixed(1), blocks: (pz.PUZZLES[w]?.blocks ?? []).map((b) => [b.x, b.z, b.color ?? null]), calls: r.calls };
  }, w);
  console.log(w, JSON.stringify(info));
  await page.screenshot({ path: `screenshots/run126/dun_${TAG}_${w}.jpg`, quality: 70 });
  if (process.env.WIDE) {
    const wide = await L(async ([y]) => {
      const THREE = await import("/node_modules/.vite/deps/three.js");
      const { gl, scene } = window.__three; const W = 960, H = 640; const cam = new THREE.PerspectiveCamera(60, W / H, 0.1, 400);
      cam.position.set(14, y + 6, 22); cam.lookAt(-4, y + 4, -14); cam.updateMatrixWorld();
      const rt = new THREE.WebGLRenderTarget(W, H); rt.texture.colorSpace = THREE.SRGBColorSpace;
      gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null);
      const buf = new Uint8Array(W * H * 4); gl.readRenderTargetPixels(rt, 0, 0, W, H, buf); rt.dispose();
      const c = document.createElement("canvas"); c.width = W; c.height = H; const ctx = c.getContext("2d"); const img = ctx.createImageData(W, H);
      for (let yy = 0; yy < H; yy++) img.data.set(buf.subarray((H - 1 - yy) * W * 4, (H - yy) * W * 4), yy * W * 4);
      ctx.putImageData(img, 0, 0); return c.toDataURL("image/jpeg", 0.82);
    }, [info.y]);
    fs.writeFileSync(`screenshots/run126/wide_${TAG}_${w}.jpg`, Buffer.from(wide.split(",")[1], "base64"));
  }
  if (!info.blocks.length) continue;
  const [bx, bz] = info.blocks[0];
  // Find the block meshes' current spot (they may have moved) and frame both from the room side.
  const url = await L(async ([bx, bz, y]) => {
    const THREE = await import("/node_modules/.vite/deps/three.js");
    const { gl, scene } = window.__three; scene.updateMatrixWorld(true);
    let by = y; scene.traverse((o) => { if (o.isMesh && o.geometry?.parameters?.width === 0.9 && o.geometry.parameters.height === 0.9) { const p = new THREE.Vector3(); o.getWorldPosition(p); if (Math.hypot(p.x - bx, p.z - bz) < 1) by = p.y; } });
    const W = 960, H = 640; const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 400);
    const cx = bx + 2.6, cz = bz;
    cam.position.set(cx + (bx < 0 ? 5 : -5), by + 2.4, cz + 5.5); cam.lookAt(cx, by, cz); cam.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(W, H); rt.texture.colorSpace = THREE.SRGBColorSpace;
    gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null);
    const buf = new Uint8Array(W * H * 4); gl.readRenderTargetPixels(rt, 0, 0, W, H, buf); rt.dispose();
    const c = document.createElement("canvas"); c.width = W; c.height = H; const ctx = c.getContext("2d"); const img = ctx.createImageData(W, H);
    for (let yy = 0; yy < H; yy++) img.data.set(buf.subarray((H - 1 - yy) * W * 4, (H - yy) * W * 4), yy * W * 4);
    ctx.putImageData(img, 0, 0); return c.toDataURL("image/jpeg", 0.82);
  }, [bx, bz, info.y]);
  fs.writeFileSync(`screenshots/run126/blk_${TAG}_${w}.jpg`, Buffer.from(url.split(",")[1], "base64"));
}
console.log("errors", errors.length, JSON.stringify(errors.slice(0, 3)));
await browser.close();
