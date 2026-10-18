// Run 108: a real staged push on the meadow stone "mb" (-87.4, 41.6). Hero 1.15 m south of it facing it (-z),
// holds the grab (touch talkHeld = F) and pushes (stick up) for ~90 frames. Per frame: game time, brace/pushing,
// pushU, the stone's z (grid check), scrape/thud counts, hands' gap to the stone box (cm, - = inside), lowest leg
// vs ground (cm). Side frames through the brace, surges and pauses.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "before";
const N = +(process.argv[3] || 90);
const { browser, page, L, errors } = await boot("high", { width: 800, height: 600 });
page.on("crash", () => console.log("PAGE CRASHED"));
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__inp = await import(pick("/src/game/input.ts")); window.__field = await import(pick("/src/game/world3d/field.ts"));
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: -87.4, z: 42.75 };
});
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; window.__sfxCount = {}; });
await page.waitForTimeout(1200);
const r = await L(async (N) => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live(), ts = window.__inp.touchState;
  const g = (n) => s.getObjectByName(n);
  const legs = ["heroLegL", "heroLegR"].map(g);
  const gnd = () => Math.min(...legs.map((o) => { let m = { y: Infinity }; o.traverse((q) => { if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, e = q.matrixWorld.elements;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const wy = e[1] * x + e[5] * y + e[9] * z + e[13]; if (wy < m.y) m = { y: wy, x: e[0] * x + e[4] * y + e[8] * z + e[12], z: e[2] * x + e[6] * y + e[10] * z + e[14] }; } });
    return m.y - window.__field.heightAt(m.x, m.z); }));
  s.updateMatrixWorld(true); const gbase = gnd();
  const P = (o) => { const e = o.matrixWorld.elements; return [e[12], e[13], e[14]]; };
  let box = null; s.traverse((o) => { if (o.isMesh && o.geometry.type === "BoxGeometry" && Math.abs(o.geometry.parameters.width - 0.9) < 1e-6 && Math.hypot(o.position.x - l.x, o.position.z - l.z) < 2) box = o; });
  const BP = () => { const v = box.getWorldPosition(new box.position.constructor()); return v; };
  const gap = (p) => { const b = BP(); const dx = Math.max(0, Math.abs(p[0] - b.x) - 0.45), dy = Math.max(0, Math.abs(p[1] - b.y) - 0.45), dz = Math.max(0, Math.abs(p[2] - b.z) - 0.45);
    const out = Math.hypot(dx, dy, dz); if (out > 0) return +(out * 100).toFixed(0); return -Math.round(Math.min(0.45 - Math.abs(p[0] - b.x), 0.45 - Math.abs(p[1] - b.y), 0.45 - Math.abs(p[2] - b.z)) * 100); };
  ts.talkHeld = true;
  const log = [], frames = []; const t0 = l.playT;
  for (let i = 0; i < N; i++) {
    ts.stickY = i < 3 ? 0 : -0.7;
    await new Promise((res) => requestAnimationFrame(res));
    s.updateMatrixWorld(true);
    const sc = window.__sfxCount || {};
    log.push({ i, t: +(l.playT - t0).toFixed(3), brace: !!l.pushBrace, push: !!l.pushing, u: +(l.pushU || 0).toFixed(2), steps: l.pushSteps, bz: box ? +BP().z.toFixed(3) : null, hz: +l.z.toFixed(2),
      scrape: sc["scrape-stone"] || 0, thud: sc.thud || 0, grip: box ? ["heroHandL", "heroHandR"].map((n) => gap(P(g(n)))) : null, soil: +((gnd() - gbase) * 100).toFixed(1), hint: l.hint || "" });
    if (frames.length < 12 && i % 6 === 2) { const cam = st.camera.clone(); cam.position.set(l.x + 3.4, l.y + 1.1, l.z - 0.6); cam.lookAt(l.x, l.y + 0.7, l.z - 0.6); cam.fov = 45; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); frames.push([i, st.gl.domElement.toDataURL("image/jpeg", 0.85)]); }
  }
  ts.talkHeld = false; ts.stickY = 0;
  return { log, frames, box: !!box };
}, N);
r.frames.forEach(([i, u], k) => fs.writeFileSync(`screenshots/run108/${TAG}-push-${k}.jpg`, Buffer.from(u.split(",")[1], "base64")));
fs.writeFileSync(`screenshots/run108/${TAG}-push.json`, JSON.stringify({ log: r.log, frames: r.frames.map((f) => f[0]) }));
for (const e of r.log.filter((e, i) => i % 3 === 0)) console.log(JSON.stringify(e));
console.log("box", r.box, "errors", errors.slice(0, 3));
await browser.close();
