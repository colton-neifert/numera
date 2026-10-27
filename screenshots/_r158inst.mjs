// Run 158: list instanced meshes (geometry, count, colour) in a world, to hunt impostor crowds. node screenshots/_r158inst.mjs [x z]
import { chromium } from "playwright";
const X = +(process.argv[2] ?? 0), Z = +(process.argv[3] ?? -108);
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene, null, { timeout: 60000 });
await page.evaluate(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [X, Z]);
await page.waitForTimeout(8000);
const R = await page.evaluate(() => {
  const out = [];
  window.__scene.traverse((o) => {
    if (!o.isInstancedMesh) return;
    let vis = true; for (let a = o; a; a = a.parent) if (!a.visible) { vis = false; break; }
    const g = o.geometry, pr = g.parameters ?? {};
    out.push({ vis, n: o.count, t: g.type, pr: Object.values(pr).slice(0, 4).map((v) => (typeof v === "number" ? +v.toFixed(2) : v)).join(","), col: o.material?.color?.getHexString?.(), name: o.name || o.parent?.name || "" });
  });
  return out;
});
for (const r of R) console.log(JSON.stringify(r));
await browser.close();
