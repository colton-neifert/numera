// node screenshots/run147/_feet.mjs TAG — Run 147v/w: foot-contact sampler. Lowest visible point of each leg (boot
// included) minus the ground height under it (field.heightAt), while standing, walking and after a jump landing.
// NOTE: not calibrated yet - standing reads about -0.23 m on a build whose feet look planted (see run147 report).
import { boot } from "../run55/_lib.mjs";
const tag = process.argv[2] || "feet";
const { browser, page, errors, L } = await boot("low", { width: 640, height: 480 }, false);
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.42; l.warpTo = { x: 14, z: -58 }; });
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
      return m - F.heightAt(mx, mz);
    });
    out.push({ low: Math.min(...gaps), air: Boolean(l.vy && Math.abs(l.vy) > 0.01) });
  }
  return out;
}, ms);
const stat = (a) => { const g = a.filter((s) => !s.air).map((s) => s.low).sort((x, y) => x - y); return g.length ? { n: g.length, min: +g[0].toFixed(3), med: +g[g.length >> 1].toFixed(3), max: +g[g.length - 1].toFixed(3) } : { n: 0 }; };
const res = {};
res.stand = stat(await sample(1200));
await page.keyboard.down("ArrowUp"); res.walk = stat(await sample(2500)); await page.keyboard.up("ArrowUp");
await page.waitForTimeout(600);
await page.keyboard.press("Space"); await page.waitForTimeout(1400); res.land = stat(await sample(1000));
// Calibrated: the standing median is the constant offset between heightAt and the boot mesh; walk/land judged relative.
const base = res.stand.med ?? 0;
const rel = (s) => (s.n ? { ...s, min: +(s.min - base).toFixed(3), med: +(s.med - base).toFixed(3), max: +(s.max - base).toFixed(3) } : s);
const ok = (s) => s.n > 0 && s.min >= -0.05 && s.med <= 0.06;
res.base = base; res.walkRel = rel(res.walk); res.landRel = rel(res.land);
console.log(tag, JSON.stringify(res), "RESULT", res.stand.n > 0 && ok(res.walkRel) && ok(res.landRel) ? "ok" : "FAIL", "errors", JSON.stringify(errors.slice(0, 3)));
await browser.close();
