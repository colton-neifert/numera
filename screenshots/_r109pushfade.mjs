// Run 109: does the camera prop-fade touch the meadow push stone "mb" during a real push? Per frame: the stone's
// material transparent/opacity (fade = opacity 0.28) and the stone z. Same setup as run108/_push.mjs.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot("high", { width: 1024, height: 768 });
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__inp = await import(pick("/src/game/input.ts"));
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: -87.4, z: 42.75 };
});
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; });
await page.waitForTimeout(1200);
const r = await L(async () => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live(), ts = window.__inp.touchState;
  let box = null; s.traverse((o) => { if (o.isMesh && o.geometry.type === "BoxGeometry" && Math.abs(o.geometry.parameters.width - 0.9) < 1e-6 && Math.hypot(o.position.x - l.x, o.position.z - l.z) < 2) box = o; });
  if (!box) return { box: false };
  ts.talkHeld = true;
  let faded = 0, n = 0, pushF = 0, minOp = 1; const t0 = l.playT;
  for (let i = 0; i < 140; i++) {
    ts.stickY = i < 3 ? 0 : -0.7;
    await new Promise((res) => requestAnimationFrame(res));
    n++; if (l.pushing || l.pushBrace) pushF++;
    const m = box.material; if (m.transparent && m.opacity < 0.5) faded++; minOp = Math.min(minOp, m.opacity);
  }
  ts.talkHeld = false; ts.stickY = 0;
  // also: is ANY see-through camera fade within 2 m of the hero right now?
  let near = 0; s.traverse((o) => { if (o.isMesh && o.material && !Array.isArray(o.material) && o.material.transparent && Math.abs(o.material.opacity - 0.28) < 1e-3) { const p = o.getWorldPosition(o.position.clone()); if (Math.hypot(p.x - l.x, p.z - l.z) < 2) near++; } });
  return { box: true, frames: n, pushFrames: pushF, fadedFrames: faded, minOpacity: minOp, gameS: +(l.playT - t0).toFixed(2), bz: +box.getWorldPosition(box.position.clone()).z.toFixed(2), fadesNearHero: near };
});
console.log(JSON.stringify(r));
const u = await L(() => { const st = window.__three; st.gl.render(st.scene, st.camera); return st.gl.domElement.toDataURL("image/jpeg", 0.85); });
fs.writeFileSync("screenshots/run109/pushfade-after.jpg", Buffer.from(u.split(",")[1], "base64"));
fs.writeFileSync("screenshots/run109/pushfade-after.json", JSON.stringify(r));
await browser.close();
