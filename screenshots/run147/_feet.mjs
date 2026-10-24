// node screenshots/run147/_feet.mjs TAG — Run 147v/w: foot-contact sampler. Lowest visible point of each leg (boot
// included) minus the ground height under it (field.heightAt), while standing, walking and after a jump landing.
import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "feet";
const { browser, page, errors, L } = await boot("low", { width: 640, height: 480 }, false);
const W = { x: Number(process.env.FX ?? -60), z: Number(process.env.FZ ?? -100) };
await L((W) => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; l.warpTo = W; }, W);
await page.waitForTimeout(12000);
await page.mouse.click(320, 240).catch(() => {});
const sample = (ms) => L(async (ms) => {
  const F = await import("/src/game/world3d/field.ts");
  const scene = window.__scene, l = window.__gameTest.live();
  const legs = ["heroLegL", "heroLegR"].map((n) => scene.getObjectByName(n));
  const out = [];
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    await new Promise((r) => requestAnimationFrame(r));
    const gaps = legs.map((g) => {
      g.updateWorldMatrix(true, true);
      let m = Infinity, mx = 0, mz = 0; const v = g.position.clone();
      g.traverseVisible((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < m) { m = v.y; mx = v.x; mz = v.z; } } });
      const hc = F.heightAt(l.x, l.z); return m - (Math.abs(l.y - hc) < 0.06 ? l.y + F.heightAt(mx, mz) - hc : l.y); // own floor + slope under the foot (bridges/decks: l.y)
    });
    out.push({ low: Math.min(...gaps), air: Boolean(l.vy && Math.abs(l.vy) > 0.01) || !l.grounded, x: l.x, z: l.z, t: Math.round(performance.now() - t0), gs: +(l.groundSpeed ?? 0).toFixed(2), rot: legs.map((g) => +g.rotation.x.toFixed(2)) });
  }
  return out;
}, ms);
const stat = (a) => { const g = a.filter((s) => !s.air).map((s) => s.low).sort((x, y) => x - y); return g.length ? { n: g.length, min: +g[0].toFixed(3), med: +g[g.length >> 1].toFixed(3), max: +g[g.length - 1].toFixed(3) } : { n: 0 }; };
const res = {}; const pos = () => L(() => { const l = window.__gameTest.live(); return [+l.x.toFixed(1), +l.z.toFixed(1)]; });
res.stand = stat(await sample(1200));
await page.keyboard.down("ArrowUp"); const w0 = await pos(); const wr = await sample(2500); res.walk = stat(wr); res.walkWorst = wr.filter((s) => !s.air).sort((a, b) => a.low - b.low).slice(0, 5).map((s) => [+s.low.toFixed(3), s.t, s.gs, s.rot]); res.walkMoved = [w0, await pos()]; await page.keyboard.up("ArrowUp");
await page.waitForTimeout(600);
await page.keyboard.press("Space"); await page.waitForTimeout(1400); res.land = stat(await sample(1000));
// Run 147x: on flat ground (default spot -40,-82; heightAt varies 0 within 6 m), the standing reading is not a sampler
// offset: the soles really were ~23 cm under the ground (also in charlab, flat plane at y 0). Absolute thresholds now.
const ok = (s) => s.n > 0 && s.min >= -0.05 && s.med <= 0.06;
console.log(tag, JSON.stringify(res), "RESULT", ok(res.stand) && ok(res.walk) && ok(res.land) ? "ok" : "FAIL", "errors", JSON.stringify(errors.slice(0, 3)));
await browser.close();
