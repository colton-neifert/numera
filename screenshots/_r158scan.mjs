// Run 158: list ring decals and box-headed placeholder figures mounted near a warp spot. node _r158scan.mjs x z
import { chromium } from "playwright";
const [wx, wz] = process.argv.slice(2).map(Number);
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 960, height: 640 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld");
await p.waitForTimeout(4000);
for (let k = 0; k < 6; k++) {
  await p.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [wx, wz]);
  await p.waitForTimeout(2000);
  if (await p.evaluate(([x, z]) => { const l = window.__gameTest.live(); return Math.hypot(l.x - x, l.z - z) < 3; }, [wx, wz])) break;
}
await p.waitForTimeout(5000);
const out = await p.evaluate(() => {
  const res = [];
  const V = window.__scene.children[0].position.constructor;
  window.__scene.traverse((o) => {
    if (!o.isMesh) return;
    for (let q = o; q; q = q.parent) if (!q.visible) return;
    const t = o.geometry.type; const w = new V(); o.getWorldPosition(w);
    const col = o.material?.color ? o.material.color.getHexString() : "";
    const pr = o.geometry.parameters || {};
    if (t === "RingGeometry" || (t === "CircleGeometry" && /^(ff|f[0-9a-f]|e[0-9a-f]|d[0-9a-f])/.test(col)))
      res.push(`RING ${t} r=${pr.innerRadius ?? pr.radius}-${pr.outerRadius ?? ""} col=${col} at ${w.x.toFixed(1)},${w.y.toFixed(1)},${w.z.toFixed(1)} parent=${o.parent?.type}${o.parent?.name ? ":" + o.parent.name : ""}`);
    if (t === "BoxGeometry" && o.parent && o.material?.color) {
      const c = o.material.color; const sk = c.r > 0.6 && c.r > c.g && c.g > c.b && c.b > 0.3;
      const cube = Math.abs((pr.width ?? 0) - (pr.height ?? 0)) < 0.06 && pr.width > 0.14 && pr.width < 0.5;
      if (sk && cube) {
        const dark = o.parent.children.filter((k) => k !== o && k.isMesh && k.material?.color && k.material.color.r + k.material.color.g + k.material.color.b < 0.6);
        if (dark.length) res.push(`FIG head ${pr.width} col=${col} body=${dark.map((k) => k.geometry.type + ":" + k.material.color.getHexString()).join(",")} at ${w.x.toFixed(1)},${w.y.toFixed(1)},${w.z.toFixed(1)}`);
      }
    }
    if (false && t === "BoxGeometry" && Math.abs((pr.width ?? 0) - (pr.depth ?? 0)) < 0.02 && pr.width > 0.15 && pr.width < 0.35 && /^(e|d|c|f)/.test(col))
      res.push(`HEAD? box ${pr.width}x${pr.height} col=${col} at ${w.x.toFixed(1)},${w.y.toFixed(1)},${w.z.toFixed(1)}`);
  });
  return res;
});
console.log(out.join("\n"));
await b.close();
