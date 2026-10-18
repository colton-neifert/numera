// Run 109: gameplay camera at 1024x768 in the tight spots and on horseback. Per shot: camera distance/height,
// and whether the hero->camera line passes through anything (camera behind a wall). ENV TAG.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "before";
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const { browser, page, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { window.__gameTest.set({ hasHorse: true }); const l = window.__gameTest.live(); l.god = true; l.day = 0.4; });
const H = await L(async () => { const m = await import("/src/game/world3d/house.tsx"); return m.HOUSES.filter((h) => (h.world ?? "meadow") === "meadow" && !h.locked).map((h) => ({ id: h.id, x: h.x, z: h.z, d: h.d, hx: h.hx, hz: h.hz })); });
const settle = async (s = 2.2) => { const p0 = await L(() => window.__gameTest.live().playT); for (let w = 0; w < 120; w++) { await page.waitForTimeout(700); if ((await L(() => window.__gameTest.live().playT)) - p0 > s) break; } };
const out = [];
const shot = async (name) => {
  await L(() => { window.__gameTest.live().paused = true; });
  await page.waitForTimeout(600);
  const m = await L(async () => {
    const mod = await import("/node_modules/.vite/deps/three.js");
    const cam = window.__cam, hero = window.__hero.current || window.__hero, scene = window.__scene, l = window.__gameTest.live();
    const inHero = (o) => { for (let p = o; p; p = p.parent) if (p === hero) return true; return false; };
    const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    const from = new mod.Vector3(l.x, l.y + 1.3, l.z); const dir = cam.position.clone().sub(from); const len = dir.length(); dir.normalize();
    const rc = new mod.Raycaster(from, dir, 0.3, len); rc.camera = cam;
    const f = rc.intersectObjects(scene.children, true).find((h) => h.object.isMesh && !h.object.isInstancedMesh && !inHero(h.object) && vis(h.object) && !(h.object.material?.transparent));
    return { camDist: +Math.hypot(cam.position.x - l.x, cam.position.z - l.z).toFixed(2), camUp: +(cam.position.y - l.y).toFixed(2), house: l.house, mounted: l.mounted, wall: f ? `${f.object.material?.color ? "#" + f.object.material.color.getHexString() : f.object.material?.type}@${f.distance.toFixed(2)}/${len.toFixed(2)} r${(f.object.geometry.boundingSphere?.radius * f.object.matrixWorld.getMaxScaleOnAxis()).toFixed(1)} parts${f.object.userData.parts ?? "-"} ${f.object.parent?.name || f.object.parent?.type}` : null };
  });
  const u = await L(() => { const st = window.__three; st.gl.render(st.scene, st.camera); return st.gl.domElement.toDataURL("image/jpeg", 0.85); });
  fs.writeFileSync(`screenshots/run109/${TAG}-${name}.jpg`, Buffer.from(u.split(",")[1], "base64"));
  await L(() => { window.__gameTest.live().paused = false; });
  out.push({ name, ...m }); console.log(name, JSON.stringify(m));
};
const want = (n) => !ONLY || ONLY.includes(n);
// Ride: field run, then a hard turn.
if (want("ride")) {
  await L(() => { const l = window.__gameTest.live(); l.house = null; l.warpTo = { x: 60, z: -30 }; });
  await page.waitForTimeout(3000);
  await L(() => { const l = window.__gameTest.live(); l.horseX = l.x; l.horseZ = l.z; l.mounted = true; l.mountT = 1; l.speed = 0; l.horseStam = 1; l.yaw = 0.8; });
  await settle(1.5);
  await shot("ride-idle");
  await page.keyboard.down("w"); await settle(2.5); await shot("ride-run");
  await page.keyboard.down("a"); await settle(1.0); await shot("ride-turn"); await page.keyboard.up("a");
  await page.keyboard.up("w"); await settle(1.0);
  await L(() => { const l = window.__gameTest.live(); l.mounted = false; l.mountT = 0; });
}
// Doorways and rooms: home and two Oakstead cottages.
for (const id of ["home", "oak0", "smith"]) {
  const h = H.find((x) => x.id === id); if (!h) { console.log("no house", id); continue; }
  if (want("door")) {
    await L((h) => { const l = window.__gameTest.live(); l.house = null; l.doorUse = null; l.warpTo = { x: h.x, z: h.z + h.d / 2 + 1.0 }; }, h);
    await page.waitForTimeout(3000); await L(() => { window.__gameTest.live().yaw = 0; }); await settle(); await shot(`door-${id}`);
  }
  if (want("room")) {
    await L((h) => { const l = window.__gameTest.live(); l.house = null; l.warpTo = { x: h.x, z: h.z + h.d / 2 + 2.2 }; }, h);
    await page.waitForTimeout(2500);
    await L((h) => { window.__gameTest.live().doorUse = { id: h.id, t: 0, dir: "in", opened: true }; }, h);
    const ok = await page.waitForFunction((id) => window.__gameTest.live().house === id && !window.__gameTest.live().doorUse, h.id, { timeout: 90000 }).then(() => true).catch(() => false);
    if (!ok) { console.log(id, "NOT ENTERED"); continue; }
    await settle(); await shot(`room-${id}`);
    await L(() => { const l = window.__gameTest.live(); l.yaw = Math.PI / 2; }); await settle(); await shot(`room-${id}-side`);
    await L(() => { const l = window.__gameTest.live(); l.house = null; l.doorUse = null; });
  }
}
fs.writeFileSync(`screenshots/run109/tight-${TAG}.json`, JSON.stringify(out, null, 1));
await browser.close();
