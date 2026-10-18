// Run 129: why is the Clock Tower entrance black? Camera/hero position, what blocks the camera->hero ray, fog/bg/lights, a few pixels.
import { boot } from "./_r26lib.mjs";
const W = process.env.W || "spire";
const { browser, page, L, errors } = await boot("high", { width: 640, height: 480 });
if (process.env.PREV) { await L((w) => window.__gameTest.enter(w), process.env.PREV); await page.waitForTimeout(9000); }
await L((w) => window.__gameTest.enter(w), W);
await page.waitForTimeout(12000);
const r = await L(async () => {
  const THREE = await import("/node_modules/.vite/deps/three.js");
  const { camera, scene, gl } = window.__three; const l = window.__gameTest.live();
  const c = camera.position.clone(); const h = new THREE.Vector3(l.x, (l.y ?? 0) + 1.2, l.z);
  const rc = new THREE.Raycaster(c, h.clone().sub(c).normalize(), 0, c.distanceTo(h)); scene.updateMatrixWorld(true);
  const all = []; scene.traverse((o) => { if (!o.isMesh) return; try { rc.intersectObject(o, false, all); } catch {} }); all.sort((a, b) => a.distance - b.distance);
  const up = new THREE.Raycaster(new THREE.Vector3(l.x, -0.5, l.z), new THREE.Vector3(0, 1, 0), 0, 60); const ups = []; scene.traverse((o) => { if (!o.isMesh) return; try { up.intersectObject(o, false, ups); } catch {} }); ups.sort((a, b) => a.distance - b.distance);
  const upHits = ups.slice(0, 5).map((x) => ({ y: +x.point.y.toFixed(2), geo: x.object.geometry.type, params: x.object.geometry.parameters, col: x.object.material?.color?.getHexString?.(), side: x.object.material?.side, inst: !!x.object.isInstancedMesh }));
  const hits = all.filter((x) => x.object.visible).slice(0, 4).map((x) => ({ d: +x.distance.toFixed(2), geo: x.object.geometry.type, params: x.object.geometry.parameters, col: x.object.material?.color?.getHexString?.(), side: x.object.material?.side, name: x.object.name, inst: !!x.object.isInstancedMesh }));
  const lights = []; scene.traverse((o) => { if (o.isLight) lights.push([o.type, +o.intensity.toFixed(2), o.color.getHexString(), o.visible]); });
  return { upHits, world: window.__gameTest.get().currentWorld, hero: [l.x, l.y, l.z].map((v) => +(+v).toFixed(2)), cam: [c.x, c.y, c.z].map((v) => +v.toFixed(2)), hits, fog: scene.fog ? [scene.fog.color.getHexString(), scene.fog.near, scene.fog.far] : null, bg: scene.background?.getHexString?.(), lights, calls: gl.info.render.calls };
});
console.log(JSON.stringify(r, null, 0));
await page.screenshot({ path: `screenshots/run129/spawn_${process.env.TAG || "a"}_${W}.jpg`, quality: 70 });
if (process.env.WALK) {
  await page.keyboard.down("w"); await page.waitForTimeout(3000); await page.keyboard.up("w"); await page.waitForTimeout(1500);
  console.log("after walk", JSON.stringify(await L(() => { const l = window.__gameTest.live(); const c = window.__three.camera.position; return { hero: [l.x, l.y, l.z].map((v) => +(+v).toFixed(2)), cam: [c.x, c.y, c.z].map((v) => +v.toFixed(2)) }; })));
  await page.screenshot({ path: `screenshots/run129/walk_${process.env.TAG || "a"}_${W}.jpg`, quality: 70 });
}
console.log("errors", errors.length, JSON.stringify(errors.slice(0, 3)));
await browser.close();
