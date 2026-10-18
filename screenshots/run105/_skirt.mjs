// Run 102: does any thigh poke out through the (longer, Run 99) tunic skirt? Each frame, every vertex of both
// thigh meshes is taken into the skirt mesh's own lathe space (so the skirt's swing, the 0.96/0.74 oval and all
// parent transforms count) and compared with the skirt profile radius at that height. Reports the worst
// protrusion (cm, > 0 = through the cloth) per clip, plus side frames. walk = half stick, run = W; sit and ride
// are pinned flags (no chair / horse under him).
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "check";
const CLIPS = (process.env.CLIPS || "idle,walk,run,sit,ride").split(",");
const { browser, page, L, errors } = await boot("high", { width: 800, height: 600 });
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__inp = await import(pick("/src/game/input.ts"));
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4;
});
const home = async () => { await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: 14, z: -58 }; }); await page.waitForTimeout(2500); await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; }); await page.waitForTimeout(600); };
const sample = (n, gap) => L(async ([n, gap]) => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live();
  const PROF = [[0.2, 0.11], [0.226, 0.1], [0.232, 0.03], [0.236, 0.004], [0.262, -0.025], [0.272, -0.07], [0.282, -0.13], [0.288, -0.175]];
  const R = (y) => { for (let i = 0; i < PROF.length - 1; i++) { const [r0, y0] = PROF[i], [r1, y1] = PROF[i + 1]; if (y <= y0 && y >= y1) return r0 + ((y0 - y) / (y0 - y1)) * (r1 - r0); } return null; };
  let skirt = null; s.traverse((o) => { if (!skirt && o.isMesh && o.geometry.type === "LatheGeometry" && o.geometry.parameters.points.length === 10 && Math.abs(o.geometry.parameters.points[0].x - 0.26) < 1e-6) skirt = o; });
  if (!skirt) return { err: "no skirt" };
  const thighs = ["heroLegL", "heroLegR"].map((nm) => s.getObjectByName(nm).children.find((c) => c.isMesh));
  const out = { frames: [], worst: [] };
  const M = new skirt.matrixWorld.constructor(), V = new (thighs[0].position.constructor)();
  for (let f = 0; f < n; f++) {
    await new Promise((r) => setTimeout(r, gap)); await new Promise((r) => requestAnimationFrame(r));
    s.updateMatrixWorld(true);
    M.copy(skirt.matrixWorld).invert();
    let worst = -1, cnt = 0;
    for (const t of thighs) { const p = t.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i).applyMatrix4(t.matrixWorld).applyMatrix4(M); const rr = R(V.y); if (rr === null) continue;
        const d = Math.hypot(V.x, V.z) - rr; if (d > worst) worst = d; if (d > 0.002) cnt++; } }
    // local units -> world-ish cm (skirt x scale 0.96 * hero 1.1; close enough for a report)
    out.worst.push({ cm: +(worst * 100 * 1.05).toFixed(1), n: cnt });
    const cam = st.camera.clone(); const rx = Math.cos(l.yaw), rz = -Math.sin(l.yaw);
    cam.position.set(l.x + rx * 2.6, l.y + 0.7, l.z + rz * 2.6); cam.lookAt(l.x, l.y + 0.45, l.z); cam.fov = 40; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    st.gl.render(s, cam); out.frames.push(st.gl.domElement.toDataURL("image/jpeg", 0.85));
  }
  return out;
}, [n, gap]);
const pin = (o) => L((o) => { const l = window.__gameTest.live(); for (const [k, v] of Object.entries(o)) Object.defineProperty(l, k, { configurable: true, get: () => v, set: () => {} }); }, o);
const unpin = (o) => L((o) => { const l = window.__gameTest.live(); for (const [k, v] of Object.entries(o)) Object.defineProperty(l, k, { configurable: true, writable: true, value: v }); }, o);
const clips = {
  idle: [async () => {}, async () => {}],
  walk: [async () => { await L(() => { window.__inp.touchState.stickY = -0.45; }); await page.waitForTimeout(1200); }, async () => L(() => { window.__inp.touchState.stickY = 0; })],
  run: [async () => { await page.keyboard.down("KeyW"); await page.waitForTimeout(1200); }, async () => page.keyboard.up("KeyW")],
  sit: [async () => { await pin({ sit: true }); await page.waitForTimeout(1500); }, async () => unpin({ sit: false })],
  ride: [async () => { await pin({ mounted: true }); await page.waitForTimeout(1500); }, async () => unpin({ mounted: false })],
};
const res = {};
for (const c of CLIPS) {
  await home(); await clips[c][0]();
  const r = await sample(6, 150);
  await clips[c][1]();
  if (r.err) { console.log(c, r.err); continue; }
  r.frames.forEach((u, i) => fs.writeFileSync(`screenshots/run105/${TAG}-skirt-${c}-${i}.jpg`, Buffer.from(u.split(",")[1], "base64")));
  res[c] = r.worst;
  console.log(c.padEnd(5), "worst cm through skirt per frame:", r.worst.map((w) => `${w.cm}(${w.n})`).join(" "));
}
fs.writeFileSync(`screenshots/run105/${TAG}-skirt.json`, JSON.stringify(res, null, 1));
console.log("errors", errors.slice(0, 3));
await browser.close();
