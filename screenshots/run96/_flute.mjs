import { boot } from "../run55/_lib.mjs";
// In game at Oakstead, daylight, playing the flute: front / 3/4 / side shots, a grip check (each fist's grip
// point to the flute axis, sampled through the sway and the right-hand slide) and a frame sequence.
const tag = process.argv[2] || "after";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 6, z: -96 }; });
await page.waitForTimeout(15000);
await L(() => { const l = window.__gameTest.live(); l.hasOcarina = true; l.ocarina = true; });
await page.waitForTimeout(1500);
const cam = (a, d, ly) => L(([a, d, ly]) => { const l = window.__gameTest.live(); const ang = l.yaw + a; l.shotCam = { x: l.x - Math.sin(ang) * d, y: l.y + ly + 0.2, z: l.z - Math.cos(ang) * d, lx: l.x, ly: l.y + ly, lz: l.z }; }, [a, d, ly]);
const grip = () => L(() => {
  const s = window.__scene, T = s.constructor; const f = s.getObjectByName("heroFlute"); const out = {};
  if (!f) return "no flute";
  f.updateWorldMatrix(true, false);
  const e = f.matrixWorld.elements; const ax = { x: e[0], y: e[1], z: e[2] }; const n = Math.hypot(ax.x, ax.y, ax.z); const o = { x: e[12], y: e[13], z: e[14] };
  for (const nm of ["heroHandL", "heroHandR"]) {
    const h = s.getObjectByName(nm); h.updateWorldMatrix(true, false); const m = h.matrixWorld.elements;
    const gx = m[4] * -0.045 + m[8] * -0.012 + m[12], gy = m[5] * -0.045 + m[9] * -0.012 + m[13], gz = m[6] * -0.045 + m[10] * -0.012 + m[14];
    const dx = gx - o.x, dy = gy - o.y, dz = gz - o.z; const t = (dx * ax.x + dy * ax.y + dz * ax.z) / (n * n);
    const px = dx - ax.x * t, py = dy - ax.y * t, pz = dz - ax.z * t;
    out[nm] = { mm: Math.round(Math.hypot(px, py, pz) / n * 1000), s: +(t).toFixed(3) };
  }
  return out;
});
const samples = [];
for (let i = 0; i < 6; i++) { samples.push(await grip()); await page.waitForTimeout(700); }
console.log("GRIP (flute-local mm off the axis, s along it)", JSON.stringify(samples));
for (const [n, a, d, ly] of [["front", 0, 2.2, 1.05], ["q34", Math.PI * 0.22, 2.2, 1.05], ["side", Math.PI * 0.5, 2.2, 1.05], ["close-q34", Math.PI * 0.2, 1.25, 1.3], ["back", Math.PI, 2.2, 1.05]]) {
  await cam(a, d, ly); await page.waitForTimeout(1500);
  await page.screenshot({ path: `screenshots/run96/${tag}-flute-${n}.png`, clip: { x: 212, y: 84, width: 600, height: 600 }, timeout: 120000 });
}
await cam(Math.PI * 0.18, 2.6, 1.15); await page.waitForTimeout(1200);
for (let i = 0; i < 8; i++) {
  await page.screenshot({ path: `screenshots/run96/${tag}-seq-${i}.png`, clip: { x: 212, y: 34, width: 600, height: 600 }, timeout: 120000 });
  await page.waitForTimeout(300);
}
console.log("ERR", errors.slice(0, 3));
await browser.close();
