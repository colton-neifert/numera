import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L, errors } = await boot("high", { width: 1024, height: 768 }, false);
const W = (ms) => page.waitForTimeout(ms);
const S = (n) => page.screenshot({ path: `/workspace/numera/screenshots/run152/${n}.jpg`, quality: 80 });
const st = () => L(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), hook: l.hook && l.hook.phase, wood: l.hook && l.hook.wood }; });
await L(() => { window.__gameTest.set({ quests: { ...(window.__gameTest.store().quests ?? {}), hook: 1, c0: 9 } }); const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: 62, z: 44 }; }); await W(5000);
await L(() => { const t = window.__three; const gl = t.gl; const r = gl.render.bind(gl);
  gl.render = (sc, cam) => { const s = window.__sx9; const l = window.__gameTest.live(); if (s && cam === t.get().camera) { cam.position.set(l.x + s.dx, l.y + s.h, l.z + s.dz); cam.lookAt(l.x + s.lx, l.y + 1.1, l.z + s.lz); cam.fov = 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); } r(sc, cam); }; });
await L(() => { window.__gameTest.live().yaw = 0; });
await page.keyboard.press("Digit3"); await W(500);
await L(() => { window.__gameTest.live().yaw = 0; window.__sx9 = { dx: 2.2, dz: 3.2, h: 2.0, lx: 0, lz: -4 }; }); await W(400);
console.log("aim post", await st()); await S("hook-1-aim-wood");
await page.keyboard.press("Digit3");
for (let i = 0; i < 10; i++) { await W(90); const s = await st(); if (i === 3) await S("hook-2-pull"); console.log("t", i, JSON.stringify(s)); }
await W(800); console.log("after pull", await st()); await S("hook-3-arrived");
// open field: no wood
await L(() => { window.__gameTest.live().yaw = Math.PI / 2; window.__sx9 = { dx: 3.2, dz: 2.2, h: 2.0, lx: -4, lz: 0 }; }); await W(400);
await S("hook-4-aim-nowood");
console.log("pt", await L(() => window.__gameTest.live().playT)); await page.keyboard.press("Digit3"); await W(150); await W(4000); console.log("open after", await L(() => JSON.stringify(window.__gameTest.live().hook)), await L(() => window.__gameTest.live().playT));
// foe
await L(() => { window.__sx9 = null; window.__gameTest.live().warpTo = { x: 56, z: -46 }; }); await W(5000);
const r = await L(() => { const l = window.__gameTest.live(); const p = l.foeTrack["meadow-e17"]; l.hook = null; l.foeHp["meadow-e17"] = 50; l.foeHitT["meadow-e17"] = -99; l.x = p.x + 7; l.z = p.z; l.yaw = Math.PI / 2; l.itemsAway = false; window.__sx9 = { dx: 1.5, dz: 3.5, h: 2.2, lx: -3.5, lz: 0 }; return p; });
await W(100); await page.keyboard.press("Digit3"); await W(30); console.log("fired", await L(() => JSON.stringify(window.__gameTest.live().hook)), await L(() => { const l = window.__gameTest.live(); const p = l.foeTrack["meadow-e17"]; return [l.x - p.x, l.z - p.z, l.yaw, l.holding, l.itemsAway]; })); await W(170); await S("hook-5-foe"); await W(800);
console.log("foe hp 50 ->", await L(() => window.__gameTest.live().foeHp["meadow-e17"]), "kind", await L(() => window.__gameTest.live().foeKind["meadow-e17"]));
console.log(errors.slice(0, 3).join("\n")); await browser.close();
