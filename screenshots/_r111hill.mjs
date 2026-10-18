// Run 111: the follow camera inside hillsides / cliff faces. Per spot (run107 tour lands, yaw 0.6): settle,
// then list what the hero->camera line passes through (radius, colour, parents), camera clearance over heightAt,
// and a 1024x768 frame. ENV TAG, ONLY.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "before";
const { browser, page, L } = await boot("high", { width: 1024, height: 768 });
await L(async () => { const f = await import("/src/game/world3d/field.ts"); window.__H = f.heightAt; const l = window.__gameTest.live(); l.god = true; l.day = 0.4; });
// The run107 tour put the hero there with l.x/l.z and shot after ~0.4 s of game time: the camera was still
// flying in from 800 m away. Same placement here, but the shot waits for 2.5 s of game time.
// Those land spots are outside the meadow: the hero gets clamped into the boulder rim (a probe artifact).
// Real hillsides: the steepest walkable meadow slopes, hero facing downhill so the camera sits uphill behind him.
const steep = await L(() => {
  const H = window.__H, c = [];
  for (let x = -180; x <= 180; x += 6) for (let z = -180; z <= 180; z += 6) {
    const gx = (H(x + 1, z) - H(x - 1, z)) / 2, gz = (H(x, z + 1) - H(x, z - 1)) / 2, g = Math.hypot(gx, gz);
    // uphill direction (gx,gz); hero faces downhill: forward = (-sin yaw, -cos yaw) = -(gx,gz)/g
    if (g > 0.35 && g < 1.2) c.push({ x, z, g: +g.toFixed(2), yaw: Math.atan2(gx, gz) });
  }
  c.sort((a, b) => b.g - a.g); const pick = [];
  for (const p of c) if (pick.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 40)) { pick.push(p); if (pick.length >= 5) break; }
  return pick;
});
console.log("steep", JSON.stringify(steep));
const spots = [...steep.map((p, i) => ({ name: `slope${i}`, ...p })), { name: "vale", x: 6, z: -102, yaw: 0.6 }]
  .filter((s) => !process.env.ONLY || process.env.ONLY.split(",").includes(s.name));
const out = [];
for (const s of spots) {
  await L((s) => { const l = window.__gameTest.live(); l.x = s.x; l.z = s.z; l.yaw = s.yaw; l.camYaw = s.yaw; l.speed = 0; }, s);
  await page.waitForTimeout(4000);
  await L((y) => { window.__gameTest.live().yaw = y; }, s.yaw);
  const p0 = await L(() => window.__gameTest.live().playT);
  for (let w = 0; w < 120; w++) { await page.waitForTimeout(700); if ((await L(() => window.__gameTest.live().playT)) - p0 > 2.5) break; }
  await L(() => { window.__gameTest.live().paused = true; });
  await page.waitForTimeout(500);
  const m = await L(async () => {
    const mod = await import("/node_modules/.vite/deps/three.js");
    const cam = window.__cam, hero = window.__hero.current || window.__hero, sc = window.__scene, l = window.__gameTest.live();
    const inHero = (o) => { for (let p = o; p; p = p.parent) if (p === hero) return true; return false; };
    const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const from = new mod.Vector3(l.x, l.y + 1.3, l.z); const dir = cam.position.clone().sub(from); const len = dir.length(); dir.normalize();
    const rc = new mod.Raycaster(from, dir, 0.3, len); rc.camera = cam;
    const hits = rc.intersectObjects(sc.children, true).filter((h) => h.object.isMesh && !inHero(h.object) && vis(h.object)).slice(0, 4).map((h) => {
      const o = h.object; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const ch = []; for (let p = o; p && ch.length < 5; p = p.parent) ch.push(p.name || p.type);
      return `${h.distance.toFixed(2)}/${len.toFixed(2)} r${(o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis()).toFixed(0)} ${o.geometry.type} #${o.material?.color?.getHexString?.() ?? ""} inst${!!o.isInstancedMesh} ${ch.join("<")} ud${JSON.stringify(o.userData).slice(0, 60)}`;
    });
    return { at: [+l.x.toFixed(1), +l.z.toFixed(1)], heroOverH: +(l.y - window.__H(l.x, l.z)).toFixed(2), camDist: +Math.hypot(cam.position.x - l.x, cam.position.z - l.z).toFixed(2), camOverH: +(cam.position.y - window.__H(cam.position.x, cam.position.z)).toFixed(2), region: l.region, hits };
  });
  const u = await L(() => { const st = window.__three; st.gl.render(st.scene, st.camera); return st.gl.domElement.toDataURL("image/jpeg", 0.85); });
  fs.writeFileSync(`screenshots/run111/${TAG}-hill-${s.name}.jpg`, Buffer.from(u.split(",")[1], "base64"));
  await L(() => { window.__gameTest.live().paused = false; });
  out.push({ ...s, ...m }); console.log(s.name, JSON.stringify(m, null, 0));
}
fs.writeFileSync(`screenshots/run111/hill-${TAG}.json`, JSON.stringify(out, null, 1));
await browser.close();
