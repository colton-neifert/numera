// Run 148: tree lineup. Every lush tree kind (2 variants each) planted in a row at LX,LZ under the game's own light, rendered
// from eye height (wide) and as close-ups. GFX=high|low picks the builders (iPad = low). -> screenshots/<DIR>/line_<TAG>_<gfx>_<i>.jpg
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const GFX = process.env.GFX || "high", TAG = process.env.TAG || "v", DIR = process.env.DIR || "run148", W = 1200, H = 640;
const LX = +(process.env.LX || 60), LZ = +(process.env.LZ || -30);
const { browser, page, L } = await boot(GFX, { width: 640, height: 480 });
await L(async () => { const f = await import("/src/game/world3d/field.ts"); window.__H = f.heightAt; });
await L(([x, z]) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; window.__hold = [x, z];
  const f = () => { const h = window.__hold; const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.day = 0.42; l.speed = 0; requestAnimationFrame(f); }; f(); }, [LX, LZ - 26]);
for (let i = 0; i < 40; i++) { await page.waitForTimeout(1000); const ok = await L(([x, z]) => { const c = window.__three.camera.position; return Math.hypot(c.x - x, c.z - z) < 16; }, [LX, LZ - 26]); if (ok && i > 5) break; }
await page.waitForTimeout(2000);
const KINDS = [["oak", 0], ["oak", 1], ["wide", 0], ["tall", 0], ["crooked", 0], ["short", 0], ["young", 0], ["birch", 0], ["birch", 1], ["pine", 0], ["pine", 1], ["bush", 0]];
// shots: [camX offset from row start, camDist, camHeight, lookIndexFrom, lookIndexTo]
const SHOTS = [[-1, 30, 1.7, 0, 11], [-1, 11, 2.0, 0, 1], [-1, 11, 2.0, 2, 4], [-1, 11, 2.0, 7, 8], [-1, 12, 2.0, 9, 10], [-1, 9, 1.6, 5, 6], [-1, 6, 0.9, 0, 0]];
const SP = 9;
let k = 0;
for (const [, dist, h, a, b] of SHOTS) {
  const url = await L(async ([LX, LZ, KINDS, SP, dist, h, a, b, W, H]) => {
    const THREE = await import("/node_modules/.vite/deps/three.js");
    const T = await import("/src/game/world3d/lush/trees.tsx");
    const { gl, scene } = window.__three; const Hf = window.__H;
    let g = window.__lineup;
    if (!g) {
      g = new THREE.Group(); g.name = "lineup";
      KINDS.forEach(([kind, v], i) => { const x = LX + i * SP, z = LZ; const m = new THREE.Mesh(T.treeGeo(kind, v), T.treeMaterial()); m.position.set(x, Hf(x, z) - 0.12 * 1.5, z); m.scale.setScalar(1.5); m.rotation.y = i * 1.3; g.add(m); });
      scene.add(g); window.__lineup = g;
    }
    const xa = LX + a * SP, xb = LX + b * SP, cx = (xa + xb) / 2;
    const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 1500);
    const tz = LZ, ez = LZ - dist;
    cam.position.set(cx, Hf(cx, ez) + h, ez); cam.lookAt(cx, Hf(cx, tz) + (dist > 20 ? 3.5 : h < 1.2 ? 1.2 : 3.6), tz); cam.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(W, H); rt.texture.colorSpace = THREE.SRGBColorSpace;
    gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null);
    const buf = new Uint8Array(W * H * 4); gl.readRenderTargetPixels(rt, 0, 0, W, H, buf); rt.dispose();
    const c = document.createElement("canvas"); c.width = W; c.height = H; const ctx = c.getContext("2d"); const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    ctx.putImageData(img, 0, 0); return c.toDataURL("image/jpeg", 0.9);
  }, [LX, LZ, KINDS, SP, dist, h, a, b, W, H]);
  const name = `screenshots/${DIR}/line_${TAG}_${GFX}_${k++}.jpg`;
  fs.writeFileSync(name, Buffer.from(url.split(",")[1], "base64")); console.log(name);
}
// Tri counts per kind for perf notes.
const tris = await L(async (KINDS) => { const T = await import("/src/game/world3d/lush/trees.tsx"); return KINDS.map(([k, v]) => `${k}${v}:${T.treeGeo(k, v).getAttribute("position").count / 3}`).join(" "); }, KINDS);
console.log("tris", GFX, tris);
await browser.close();
