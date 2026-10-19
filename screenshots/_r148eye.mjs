// Run 148: _r122eye with GFX=high|low (default high). Run 122: free-camera stills. VIEWS=[[tx,tz,dist,bearingDeg,height]]: eye `dist` m from target on bearing (0 = from -z/north... eye at target - (sin b, cos b)*dist), `height` m above ground, looking at target +1 m.
// Hero is parked 4 m beside the eye (out of frame) so near-only content mounts. -> screenshots/<DIR>/eye_<TAG>_<i>.jpg
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const V = JSON.parse(process.env.VIEWS);
const TAG = process.env.TAG || "v", DIR = process.env.DIR || "run122", W = 960, H = 640;
const { browser, page, L } = await boot(process.env.GFX || "high", { width: 640, height: 480 });
await L(async () => { const f = await import("/src/game/world3d/field.ts"); window.__H = f.heightAt; });
let k = 0;
for (const [tx, tz, d, bd, h, day] of V) {
  const b = (bd * Math.PI) / 180;
  const ex = tx - Math.sin(b) * d, ez = tz - Math.cos(b) * d;
  await L(([x, z, day]) => { const l = window.__gameTest.live(); l.god = true; l.day = day; window.__hold = [x, z, 0];
    if (!window.__holdOn) { window.__holdOn = true; const f = () => { const h = window.__hold; if (h) { const l = window.__gameTest.live(); l.x = h[0]; l.z = h[1]; l.day = h[3] ?? l.day; l.speed = 0; } requestAnimationFrame(f); }; f(); }
    window.__hold[3] = day; }, [ex + Math.cos(b) * 4, ez - Math.sin(b) * 4, day ?? 0.42]);
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(1000); const ok = await L(([x, z]) => { const c = window.__three.camera.position; return Math.hypot(c.x - x, c.z - z) < 14; }, [ex, ez]); if (ok && i > 5) break; }
  await page.waitForTimeout(2000);
  if (process.env.DEBUG) console.log('state', JSON.stringify(await L(() => { const l = window.__gameTest.live(); const s = window.__three.scene; return { x: l.x, z: l.z, day: l.day, region: l.region, house: l.house, dungeon: l.dungeon, fog: s.fog && [s.fog.near, s.fog.far, s.fog.color.getHexString()], bg: s.background && s.background.getHexString && s.background.getHexString() }; })));
  const url = await L(async ([ex, ez, tx, tz, h, W, H]) => {
    const THREE = await import("/node_modules/.vite/deps/three.js");
    const { gl, scene } = window.__three; const Hf = window.__H;
    const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 1500);
    cam.position.set(ex, Hf(ex, ez) + h, ez); cam.lookAt(tx, Hf(tx, tz) + 1, tz); cam.updateMatrixWorld();
    const rt = new THREE.WebGLRenderTarget(W, H); rt.texture.colorSpace = THREE.SRGBColorSpace;
    gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null);
    const buf = new Uint8Array(W * H * 4); gl.readRenderTargetPixels(rt, 0, 0, W, H, buf); rt.dispose();
    const c = document.createElement("canvas"); c.width = W; c.height = H; const ctx = c.getContext("2d"); const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(buf.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    ctx.putImageData(img, 0, 0);
    return c.toDataURL("image/jpeg", 0.82);
  }, [ex, ez, tx, tz, h, W, H]);
  const name = `screenshots/${DIR}/eye_${TAG}_${k++}.jpg`;
  fs.writeFileSync(name, Buffer.from(url.split(",")[1], "base64"));
  console.log(name, "target", tx, tz, "eye", ex.toFixed(1), ez.toFixed(1));
}
await browser.close();
