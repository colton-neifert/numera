// Run 110: villager review on the Oakstead street (2,-112) and the spawn yard. For every npc-* group within 30 m:
// lowest solid vertex vs the ground under it (cm, feet), local width across the shoulders (m; a T-pose is > 1.1),
// motion over 1 game s (an idle should move a little: max vertex shift of the head region, cm). Then talk to the
// nearest one (talkNpc + talking set directly; the quiz UI is skipped) from three sides and record its facing error.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
const TAG = process.argv[2] || "before";
const SPOT = JSON.parse(process.argv[3] || '{"x":2,"z":-112}');
const { browser, page, L, errors } = await boot("high", { width: 1024, height: 768 });
await L(async (S) => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__field = await import(pick("/src/game/world3d/field.ts"));
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: S.x, z: S.z };
}, SPOT);
await page.waitForTimeout(4000);
const r = await L(async () => {
  const st = window.__three, s = st.scene, l = window.__gameTest.live(), H = window.__field.heightAt;
  const raf = () => new Promise((r) => requestAnimationFrame(r));
  for (let i = 0; i < 4; i++) await raf();
  const npcs = []; s.traverse((o) => { if (o.name && o.name.startsWith("npc-") && o.visible) { const e = o.matrixWorld.elements; if (Math.hypot(e[12] - l.x, e[14] - l.z) < 30) npcs.push(o); } });
  const meas = (o) => {
    o.updateMatrixWorld(true); const inv = o.matrixWorld.clone().invert(); let low = { y: Infinity }, minX = Infinity, maxX = -Infinity, top = -Infinity; const v = new o.position.constructor();
    o.traverse((q) => { if (!q.isMesh || !q.visible) return; let p = q.parent, vis = true; while (p && p !== o) { if (!p.visible) vis = false; p = p.parent; } if (!vis) return;
      const m = q.material; if (!m || m.transparent || q.geometry.type === "PlaneGeometry" || q.geometry.type === "CircleGeometry") return;
      const pos = q.geometry.attributes.position; if (!pos) return; const step = Math.max(1, Math.floor(pos.count / 60));
      for (let k = 0; k < pos.count; k += step) { v.fromBufferAttribute(pos, k).applyMatrix4(q.matrixWorld); if (v.y < low.y) low = { y: v.y, x: v.x, z: v.z };
        const lv = v.clone().applyMatrix4(inv); if (lv.y > 0.9 && lv.y < 1.6) { minX = Math.min(minX, lv.x); maxX = Math.max(maxX, lv.x); } top = Math.max(top, lv.y); } });
    return { feet: Math.round((low.y - H(low.x, low.z)) * 100), width: +(maxX - minX).toFixed(2), top: +top.toFixed(2) };
  };
  const out = [];
  for (const o of npcs) out.push({ id: o.name.slice(4), ...meas(o), x: +o.matrixWorld.elements[12].toFixed(1), z: +o.matrixWorld.elements[14].toFixed(1) });
  // idle motion: hand/head of each npc over ~1 s
  const snap = () => npcs.map((o) => { const b = new (st.scene.position.constructor)(); const h = []; o.traverse((q) => { if (q.isMesh && h.length < 400) { const e = q.matrixWorld.elements; h.push(e[12], e[13], e[14]); } }); return h; });
  const a = snap(); const t0 = l.playT; while (l.playT - t0 < 1.0) await raf(); const b = snap();
  const ex = (o) => { const e = o.matrixWorld.elements; return [e[12], e[14]]; };
  npcs.forEach((o, i) => { let m = 0; const p0 = a[i], p1 = b[i]; const dx = ex(o); for (let k = 0; k < Math.min(p0.length, p1.length); k += 3) m = Math.max(m, Math.hypot(p1[k] - p0[k] - 0, p1[k + 1] - p0[k + 1], p1[k + 2] - p0[k + 2])); out[i].move = Math.round(m * 100); });
  // talk facing: nearest adult that is standing
  out.sort((p, q) => Math.hypot(p.x - l.x, p.z - l.z) - Math.hypot(q.x - l.x, q.z - l.z));
  const shots = [];
  st.gl.render(s, st.camera); shots.push(["street", st.gl.domElement.toDataURL("image/jpeg", 0.8)]);
  const talk = [];
  for (const who of out.slice(0, 2)) {
    for (const ang of [0, 2.1, 4.2]) {
      const P = live2pos(who.id); if (!P) continue;
      l.x = P.x + Math.sin(ang) * 1.6; l.z = P.z + Math.cos(ang) * 1.6; l.yaw = Math.atan2(l.x - P.x, l.z - P.z); l.speed = 0;
      l.talkNpc = who.id; l.talking = true;
      const t1 = l.playT; while (l.playT - t1 < 1.2) await raf();
      const Q = l.npcPos[who.id]; const want = Math.atan2(-(l.x - Q.x), -(l.z - Q.z)); let err = Q.yaw - want; err -= Math.round(err / (2 * Math.PI)) * 2 * Math.PI;
      talk.push({ id: who.id, ang, yawErrDeg: Math.round(err * 57.3) });
      const cam = st.camera.clone(); cam.position.set(l.x + Math.sin(ang) * 2.2 + Math.cos(ang) * 1.2, l.y + 1.7, l.z + Math.cos(ang) * 2.2 - Math.sin(ang) * 1.2); cam.lookAt(Q.x, l.y + 1.1, Q.z); cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      st.gl.render(s, cam); shots.push([`talk ${who.id} ${ang}`, st.gl.domElement.toDataURL("image/jpeg", 0.8)]);
      l.talking = false; l.talkNpc = null; const t2 = l.playT; while (l.playT - t2 < 0.3) await raf();
    }
  }
  function live2pos(id) { return l.npcPos[id]; }
  // close-ups of up to 6 npcs (idle)
  for (const who of out.slice(0, 6)) { const Q = l.npcPos[who.id]; if (!Q) continue; const cam = st.camera.clone(); const fx = -Math.sin(Q.yaw), fz = -Math.cos(Q.yaw); cam.position.set(Q.x + fx * 3 + fz * 1, H(Q.x, Q.z) + 1.4, Q.z + fz * 3 - fx * 1); cam.lookAt(Q.x, H(Q.x, Q.z) + 0.8, Q.z); cam.fov = 45; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(s, cam); shots.push([`idle ${who.id} feet ${who.feet}`, st.gl.domElement.toDataURL("image/jpeg", 0.8)]); }
  return { out, talk, shots };
});
r.shots.forEach(([lab, u], k) => fs.writeFileSync(`screenshots/run110/${TAG}-npc-${k}.jpg`, Buffer.from(u.split(",")[1], "base64")));
fs.writeFileSync(`screenshots/run110/${TAG}-npc.json`, JSON.stringify({ npcs: r.out, talk: r.talk, labels: r.shots.map((s) => s[0]) }));
for (const n of r.out) console.log(JSON.stringify(n));
console.log("talk", JSON.stringify(r.talk));
console.log("errors", errors.slice(0, 3));
await browser.close();
