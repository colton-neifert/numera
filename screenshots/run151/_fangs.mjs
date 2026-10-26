import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L, errors } = await boot("high", { width: 1024, height: 768 }, false);
const W = (ms) => page.waitForTimeout(ms);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: 33, z: 22 }; l.day = 0.35; });
await W(6000);
await L(() => { const t = window.__three; const gl = t.gl; const r = gl.render.bind(gl);
  gl.render = (sc, cam) => { const s = window.__sx9; if (s && cam === t.get().camera) { cam.position.set(s.x, s.y, s.z); cam.lookAt(s.tx, s.ty, s.tz); cam.fov = 35; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); } r(sc, cam); }; });
const foes = await L(() => { const l = window.__gameTest.live(); return Object.entries(l.foeTrack).map(([id, p]) => [id, p.x, p.z, Math.hypot(p.x - l.x, p.z - l.z)]).sort((a, b) => a[3] - b[3]).slice(0, 6); });
console.log(JSON.stringify(foes));
let i = 0;
for (const [id, x, z] of foes.slice(0, 4)) {
  await L(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x: x + 4.5, z }; }, [x, z]);
  await W(2500);
  for (let f = 0; f < 6; f++) { await L((id) => { const p = window.__gameTest.live().foeTrack[id]; const y = window.__gameTest.live().y; window.__sx9 = { x: p.x + 0.6, y: y + 1.3, z: p.z + 3.2, tx: p.x, ty: y + 0.9, tz: p.z }; }, id); await W(50); }
  await page.screenshot({ path: `/workspace/numera/screenshots/run151/fang-${i++}.jpg`, quality: 80 });
}
// aggro + wide view to catch flips/speeds
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: 37, z: 21 }; });
await W(2500);
for (let k = 0; k < 6; k++) { await L(() => { const l = window.__gameTest.live(); window.__sx9 = { x: l.x + 1, y: l.y + 7, z: l.z + 11, tx: l.x, ty: l.y, tz: l.z - 3 }; }); await W(650); await page.screenshot({ path: `/workspace/numera/screenshots/run151/fang-aggro-${k}.jpg`, quality: 70 }); }
console.log(errors.slice(0, 3).join("\n")); await browser.close();
