import { chromium } from "playwright";
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage();
await p.goto("http://127.0.0.1:8080/?gfx=low", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 120000 });
const r = await p.evaluate(async () => {
  const f = await import("/src/game/world3d/lush/face.tsx");
  const g = f.heroHeadGeo(); g.computeBoundingBox();
  const bb = g.boundingBox;
  // profile: max radius (xz) per y band
  const pos = g.getAttribute("position"); const bands = {};
  for (let i = 0; i < pos.count; i++) { const y = Math.round(pos.getY(i) * 20) / 20; const r = Math.hypot(pos.getX(i), pos.getZ(i) - 0.0); bands[y] = Math.max(bands[y] ?? 0, r); }
  return { min: bb.min, max: bb.max, bands };
});
console.log(JSON.stringify(r));
await b.close();
