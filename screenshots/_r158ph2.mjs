// Run 158: scene scan for placeholder people (cube heads on box/cylinder bodies) and loose dark cubes. node screenshots/_r158ph2.mjs [x z]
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
  const heads = [], cubes = [];
  const V = window.__cam.position.constructor;
  window.__scene.updateMatrixWorld(true);
  const p = new V(), s = new V();
  window.__scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    let vis = true; for (let a = o; a; a = a.parent) if (!a.visible) { vis = false; break; }
    if (!vis) return;
    const g = o.geometry; if (g.type !== "BoxGeometry") return;
    const pr = g.parameters; o.getWorldPosition(p); o.getWorldScale(s);
    const w = pr.width * s.x, h = pr.height * s.y, d = pr.depth * s.z;
    const c = o.material?.color; if (!c) return;
    const hex = c.getHexString();
    const cube = Math.max(w, h, d) / Math.min(w, h, d) < 1.35;
    const skin = c.r > 0.55 && c.r > c.g && c.g > c.b && c.g > 0.38 && c.b > 0.25 && c.r - c.b > 0.15;
    const chain = []; for (let a = o.parent; a && chain.length < 5; a = a.parent) chain.push((a.name || a.type) + "#" + a.children.length);
    if (cube && skin && w > 0.12 && w < 0.5) heads.push({ at: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), sz: +w.toFixed(2), hex, chain: chain.join("<") });
    if (cube && c.r + c.g + c.b < 0.5 && w > 0.4 && w < 1.6) cubes.push({ at: [p.x, p.y, p.z].map((v) => +v.toFixed(1)), sz: +w.toFixed(2), hex, chain: chain.join("<") });
  });
  return { heads, cubes };
});
console.log(JSON.stringify(R, null, 0).replace(/\},\{/g, "},\n{"));
await browser.close();
