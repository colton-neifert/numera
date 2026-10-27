// Scene scan for bug-sweep suspects in a world: translucent pale sheets, floating props. node screenshots/_r158scan.mjs [world]
import { chromium } from "playwright";
import fs from "fs";
const W = process.argv[2] ?? "meadow";
const browser = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
await page.goto(`http://127.0.0.1:8080/`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest));
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene, null, { timeout: 60000 });
if (W !== "meadow") { await page.evaluate((w) => window.__gameTest.enter(w), W); await page.waitForTimeout(8000); }
await page.waitForTimeout(4000);
const R = await page.evaluate(async () => {
  const f = await import("/src/game/world3d/field.ts");
  const T = window.__cam.constructor; // unused
  const sheets = [], floaters = [];
  const box = new (window.__scene.position.constructor === undefined ? Object : Object)();
  const V = window.__scene.position.constructor;
  window.__scene.updateMatrixWorld(true);
  window.__scene.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    let vis = true; for (let a = o; a; a = a.parent) if (!a.visible) { vis = false; break; }
    if (!vis) return;
    const g = o.geometry; if (!g) return;
    if (!g.boundingBox) g.computeBoundingBox();
    const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
    const sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    if (!isFinite(cx) || Math.max(sx, sz) > 60) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const col = m?.color ? m.color.getHexString() : "";
    if (m?.transparent && m.opacity < 0.7 && m.opacity > 0.05 && Math.max(sx, sy) * Math.max(sz, sy, 0.01) > 3) {
      const c = m.color; const pale = c && c.r + c.g + c.b > 1.8;
      if (pale) sheets.push({ n: o.name || o.parent?.name || "", t: g.type, c: [cx, bb.min.y, cz].map((v) => +v.toFixed(1)), s: [sx, sy, sz].map((v) => +v.toFixed(1)), op: +m.opacity.toFixed(2), col });
    }
    const h = f.heightAt(cx, cz);
    const gap = bb.min.y - h;
    if (gap > 0.35 && gap < 6 && sy < 3 && Math.max(sx, sz) < 4 && !m?.transparent && o.parent && o.parent.children.length < 4 && !o.castShadow === false) {
      floaters.push({ n: o.name || o.parent?.name || "", t: g.type, c: [cx, bb.min.y, cz].map((v) => +v.toFixed(1)), gap: +gap.toFixed(2), s: [sx, sy, sz].map((v) => +v.toFixed(2)), col });
    }
  });
  return { sheets, floaters: floaters.slice(0, 400), nf: floaters.length };
});
fs.writeFileSync(`/tmp/scan-${W}.json`, JSON.stringify(R, null, 1));
console.log("sheets", R.sheets.length, "floaters", R.nf);
await browser.close();
