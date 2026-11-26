import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto("http://127.0.0.1:8080/?quality=high&enemies=0&island=0", { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForTimeout(2000);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 90000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && document.querySelector("canvas"), null, { timeout: 120000 });
await page.waitForTimeout(2000);
const s = { day: 0.25, cx: 40, cz: -14, cy: 1.8, lx: 140, lz: 4, ly: 14 };
await page.evaluate((s) => { const l = window.__gameTest.live(); Object.assign(l, { x: s.cx, z: s.cz, day: s.day, hint: "" }); l.warpTo = { x: s.cx, z: s.cz }; }, s);
await page.waitForTimeout(1800);
await page.evaluate((s) => { const l = window.__gameTest.live(); const g = window.__groundAt?.(s.cx, s.cz) ?? 0; const gy = window.__groundAt?.(s.lx, s.lz) ?? g; l.shotCam = { x: s.cx, y: g + s.cy, z: s.cz, lx: s.lx, ly: gy + s.ly, lz: s.lz }; }, s);
await page.waitForTimeout(2500);
const r = await page.evaluate(async () => {
  const T = await import("/node_modules/three/build/three.module.js");
  const rc = new T.Raycaster(); const out = [];
  for (const [px, py] of [[300,60],[420,100],[200,120],[250,150],[700,200]]) {
    rc.setFromCamera(new T.Vector2(px / 480 - 1, 1 - py / 270), window.__cam);
    const h = rc.intersectObjects(window.__scene.children, true).filter((h) => { let o = h.object; while (o) { if (!o.visible) return false; o = o.parent; } return true; }).slice(0, 3);
    out.push([px, py, h.map((q) => [q.object.name, q.object.type, q.object.geometry.type, q.object.material?.type, q.object.material?.transparent, q.object.material?.alphaHash, q.distance.toFixed(0), q.object.parent?.name])]);
  }
  const big = []; window.__scene.traverse((o) => { if (o.isMesh && o.visible) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (g.boundingSphere.radius * o.scale.x > 300) big.push([o.name, g.type, o.material?.type, (g.boundingSphere.radius*o.scale.x).toFixed(0), o.renderOrder]); } });
  return { out, big, cam: window.__cam.far };
});
console.log(JSON.stringify(r, null, 1));
await browser.close();
