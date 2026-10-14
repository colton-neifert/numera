// node screenshots/_r21cone.mjs [south] — run 21: what is the green cone in the r20 pocket shots? Raycast the frame centre and name the mesh chain.
import { chromium } from "playwright";
const id = process.argv[2] || "south";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const ev = (f, a) => page.evaluate(f, a);
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await page.waitForTimeout(3000);
const g = await ev(async (id) => { const m = await import("/src/game/world3d/ridgeData.ts"); const o = m.OPENINGS.find((q) => q.id === id); return { a: o.a, r: m.ellipseR(o.a, m.RIDGE_RX, m.RIDGE_RZ), cx: m.RIDGE_C.x, cz: m.RIDGE_C.z, thick: m.RIDGE_THICK }; }, id);
const at = (d) => ({ x: g.cx + Math.cos(g.a) * d, z: g.cz + Math.sin(g.a) * d });
const d = g.r + g.thick + 19.5; const s = at(d);
await ev(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, [s.x, s.z]);
await page.waitForTimeout(3000);
const c = at(d - 9), fx = at(d + 4);
await ev(([c, fx]) => { const l = window.__gameTest.live(); window.__controlsTest.setShot({ x: c.x, y: l.y + 3.2, z: c.z, lx: fx.x, ly: l.y + 1.5, lz: fx.z }); }, [c, fx]);
await page.waitForTimeout(1500);
const hits = await ev(async () => {
  const T = await import("/node_modules/.vite/deps/three.js").catch(() => null);
  const cam = window.__cam, scene = window.__scene; const out = [];
  const RC = T ? T.Raycaster : null; if (!RC) return ["no three"];
  for (const [u, v] of [[0, 0], [0, -0.4], [0, 0.3]]) {
    const rc = new RC(); rc.setFromCamera({ x: u, y: v }, cam);
    const h = rc.intersectObjects(scene.children, true).filter((q) => q.object.visible)[0];
    if (!h) { out.push([u, v, "none"]); continue; }
    const chain = []; let o = h.object; while (o && chain.length < 8) { chain.push((o.name || o.type) + (o.geometry ? ":" + o.geometry.type : "") + (o.material?.color ? "#" + o.material.color.getHexString() : "")); o = o.parent; }
    const p = new T.Vector3(); h.object.getWorldPosition(p);
    out.push({ uv: [u, v], dist: +h.distance.toFixed(2), objPos: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)], chain, isHero: (() => { let q = h.object; while (q) { if (q === window.__hero) return true; q = q.parent; } return false; })() });
  }
  const l = window.__gameTest.live(); return { hero: [l.x, l.y, l.z], cam: [cam.position.x, cam.position.y, cam.position.z], out };
});
console.log(JSON.stringify(hits, null, 1));
await page.screenshot({ path: `screenshots/region/r21-cone-${id}.png` });
await browser.close();
