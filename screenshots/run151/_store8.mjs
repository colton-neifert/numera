import { boot } from "/workspace/numera/screenshots/run55/_lib.mjs";
const { browser, page, L } = await boot("high", { width: 1600, height: 900 }, false);
const W=(m)=>page.waitForTimeout(m);
await L(() => window.__gameTest.set({ hasHorse: true }));
await L(() => { const l = window.__gameTest.live(); l.god = true; l.warpTo = { x: -330, z: -60 }; });
await W(6000);
await L(() => { const l = window.__gameTest.live(); l.horseX = l.x; l.horseZ = l.z; l.mounted = true; l.mountT = 1; l.mountPose = 1; l.day = 0.52; });
await W(4000);
await L(() => { const st = document.createElement("style"); st.textContent = "body *:not(canvas){visibility:hidden!important} canvas{visibility:visible!important}"; document.head.appendChild(st);
  const f = () => { const h = window.__hold; if (h) { const l = window.__gameTest.live(); l.yaw = h; l.camYaw = h; l.speed = 0; l.day = 0.52; } requestAnimationFrame(f); }; f(); });
await L(() => { const t = window.__three; const gl = t.gl; const r = gl.render.bind(gl);
  gl.render = (sc, cam) => { const s = window.__sx9; const l = window.__gameTest.live();
    if (s && cam === t.get().camera) { cam.position.set(l.x + Math.sin(s.a) * s.d, l.y + s.h, l.z + Math.cos(s.a) * s.d); cam.lookAt(l.x, l.y + s.ly, l.z); cam.fov = 40; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
    r(sc, cam); }; });
const V = [[2.2, 3.75], [2.2, 4.0], [2.2, 4.3]];
for (let i = 0; i < V.length; i++) { await L(([a, y]) => { window.__hold = y; window.__sx9 = { a, d: 6.2, h: 0.25, ly: 2.1 }; }, V[i]); await W(3500); await page.screenshot({ path: `/workspace/numera/screenshots/store/raw/g${i}.png` }); }
await browser.close();
