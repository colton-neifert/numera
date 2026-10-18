// Run 106: a real pull on the meadow stone "mb" (-87.4, 41.6). The hero stands 1.0 m south of it facing it (-z),
// holds the grab (touch talkHeld, = F) and backs off (stick down). Per frame: pulling/pushing flags, hero speed,
// hands' height above the ground and distance in front of the chest along the facing (cm), torso lean (deg, + =
// back), lowest leg point vs standing (cm); side frames. Watches for a page crash.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "before";
const { browser, page, L, errors } = await boot("high", { width: 800, height: 600 });
page.on("crash", () => console.log("PAGE CRASHED"));
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__inp = await import(pick("/src/game/input.ts")); window.__field = await import(pick("/src/game/world3d/field.ts"));
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: -87.4, z: 42.75 };
});
await page.waitForTimeout(3500);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; });
await page.waitForTimeout(1200);
if (process.env.PL) await L((v) => { globalThis.__pl = v; }, JSON.parse(process.env.PL));
const r = await L(async () => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live(), ts = window.__inp.touchState;
  const g = (n) => s.getObjectByName(n);
  const legs = ["heroLegL", "heroLegR"].map(g);
  const low = () => { let m = Infinity; for (const o of legs) o.traverse((q) => { if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, e = q.matrixWorld.elements;
    for (let k = 0; k < p.count; k++) { const wy = e[1] * p.getX(k) + e[5] * p.getY(k) + e[9] * p.getZ(k) + e[13]; if (wy < m) m = wy; } }); return m - l.y; };
  const gnd = () => Math.min(...legs.map((o) => { let m = { y: Infinity }; o.traverse((q) => { if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, e = q.matrixWorld.elements;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const wy = e[1] * x + e[5] * y + e[9] * z + e[13]; if (wy < m.y) m = { y: wy, x: e[0] * x + e[4] * y + e[8] * z + e[12], z: e[2] * x + e[6] * y + e[10] * z + e[14] }; } });
    return m.y - window.__field.heightAt(m.x, m.z); }));
  s.updateMatrixWorld(true); const base = low(); const gbase = gnd();
  const P = (o) => { const e = o.matrixWorld.elements; return [e[12], e[13], e[14]]; };
  let box = null; s.traverse((o) => { if (o.isMesh && o.geometry.type === "BoxGeometry" && Math.abs(o.geometry.parameters.width - 0.9) < 1e-6 && Math.hypot(o.position.x - l.x, o.position.z - l.z) < 2) box = o; });
  const gap = (p) => { const b = box.position; const dx = Math.max(0, Math.abs(p[0] - b.x) - 0.45), dy = Math.max(0, Math.abs(p[1] - b.y) - 0.45), dz = Math.max(0, Math.abs(p[2] - b.z) - 0.45);
    const out = Math.hypot(dx, dy, dz); if (out > 0) return +(out * 100).toFixed(0); return -Math.round(Math.min(0.45 - Math.abs(p[0] - b.x), 0.45 - Math.abs(p[1] - b.y), 0.45 - Math.abs(p[2] - b.z)) * 100); };
  ts.talkHeld = true;
  const log = [], frames = [];
  for (let i = 0; i < 70; i++) {
    ts.stickY = i < 4 ? 0 : 0.6;
    await new Promise((res) => requestAnimationFrame(res));
    s.updateMatrixWorld(true);
    const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw); const ch = P(g("heroTorso"));
    const hands = ["heroHandL", "heroHandR"].map((n) => { const p = P(g(n)); return [+(((p[0] - ch[0]) * fx + (p[2] - ch[2]) * fz) * 100).toFixed(0), +((p[1] - l.y) * 100).toFixed(0)]; });
    const t = g("heroTorso"); const up = [t.matrixWorld.elements[4], t.matrixWorld.elements[5], t.matrixWorld.elements[6]];
    const lean = Math.atan2(-(up[0] * fx + up[2] * fz), up[1]) * 57.3;
    log.push({ i, pull: !!l.pulling, push: !!l.pushing, brace: !!l.pushBrace, sp: +l.speed.toFixed(2), yaw: +l.yaw.toFixed(2), z: +l.z.toFixed(2), hands, grip: box ? ["heroHandL", "heroHandR"].map((n) => gap(P(g(n)))) : null, lean: +lean.toFixed(0), low: +((low() - base) * 100).toFixed(1), soil: +((gnd() - gbase) * 100).toFixed(1) });
    if (l.pulling && frames.length < 8 && i % 3 === 0) { const cam = st.camera.clone(); cam.position.set(l.x + 3.2, l.y + 1.0, l.z - 0.5); cam.lookAt(l.x, l.y + 0.6, l.z - 0.5); cam.fov = 42; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); frames.push(st.gl.domElement.toDataURL("image/jpeg", 0.85)); }
  }
  ts.talkHeld = false; ts.stickY = 0;
  return { log, frames };
});
r.frames.forEach((u, i) => fs.writeFileSync(`screenshots/run106/${TAG}-pull-${i}.jpg`, Buffer.from(u.split(",")[1], "base64")));
fs.writeFileSync(`screenshots/run106/${TAG}-pull.json`, JSON.stringify(r.log));
for (const e of r.log.filter((e, i) => i % 4 === 0)) console.log(JSON.stringify(e));
console.log("pull frames", r.log.filter((e) => e.pull).length, "errors", errors.slice(0, 3));
await browser.close();
