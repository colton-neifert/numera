// Run 112: fx.tsx WaterRipples now grow and fade per frame. Push one ripple at the wade spot and sample the
// pooled ring meshes (unit RingGeometry inner 0.94) for scale/opacity over its life.
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.x = 84; l.z = 47; l.yaw = 0; });
await page.waitForTimeout(5000);
const out = await L(async () => {
  const l = window.__gameTest.live(); l.ripples.length = 0; l.ripples.push({ x: l.x, y: l.y + 0.07, z: l.z, t: 0 });
  const rings = []; window.__scene.traverse((o) => { if (o.isMesh && o.geometry?.parameters?.innerRadius === 0.94) rings.push(o); });
  const s = []; const t0 = performance.now();
  for (let k = 0; k < 40 && performance.now() - t0 < 3000; k++) { await new Promise((r) => requestAnimationFrame(r));
    const m = rings.find((o) => o.visible); s.push(m ? `${m.scale.x.toFixed(2)}/${m.material.opacity.toFixed(2)}` : "-"); }
  return { pool: rings.length, samples: s.join(" ") };
});
console.log(JSON.stringify(out));
await browser.close();
