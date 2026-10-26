import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L } = await boot("high", { width: 800, height: 600 }, false);
const W = (ms) => page.waitForTimeout(ms);
await L(() => { window.__gameTest.set({ quests: { ...(window.__gameTest.store().quests ?? {}), tonic: 1, c1: 7 } }); window.__gameTest.live().warpTo = { x: 60, z: 20 }; }); await W(4500);
await L(() => { const t = window.__three; const gl = t.gl; const r = gl.render.bind(gl);
  gl.render = (sc, cam) => { const s = window.__sx9; const l = window.__gameTest.live(); if (s && cam === t.get().camera) { const a = l.yaw + s.a; cam.position.set(l.x - Math.sin(a) * s.d, l.y + s.h, l.z - Math.cos(a) * s.d); cam.lookAt(l.x, l.y + 0.8, l.z); cam.fov = 35; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); } r(sc, cam); }; });
await page.keyboard.press("Digit4"); await W(500);
await L(() => { window.__sx9 = { a: -0.9, d: 3.4, h: 1.2 }; });
for (const [n, q] of [["empty", { bottleIn: 0 }], ["heart", { bottleIn: 3 }], ["fish", { bottleIn: 2 }], ["drink", { bottleIn: 0, tonic: 2 }]]) {
  await L((q) => { window.__gameTest.set({ quests: { ...window.__gameTest.store().quests, tonic: 1, ...q } }); const l = window.__gameTest.live(); l.itemIdle = 0; l.itemsAway = false; }, q);
  await W(500);
  await page.screenshot({ path: `/workspace/numera/screenshots/run152/bottle-${n}.jpg`, quality: 80 });
}
await browser.close();
