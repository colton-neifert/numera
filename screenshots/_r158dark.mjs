// Run 158: dark box meshes (cube-ish, 0.4-2 m) near a spot, with colour + parent chain. node _r158dark.mjs x z [hour]
import { chromium } from "playwright";
const [wx, wz, hr] = process.argv.slice(2).map(Number);
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const p = await b.newPage({ viewport: { width: 640, height: 480 } });
p.setDefaultTimeout(180000);
await p.goto("http://127.0.0.1:8080/", { waitUntil: "domcontentloaded" });
await p.waitForFunction(() => Boolean(window.__gameTest));
await p.evaluate(() => window.__gameTest.boot());
await p.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__scene);
await p.waitForTimeout(4000);
await p.evaluate(([x, z, hr]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; if (!isNaN(hr)) setInterval(() => { l.day = (((hr - 6) % 24) + 24) % 24 / 24; }, 50); }, [wx, wz, hr]);
await p.waitForTimeout(7000);
const r = await p.evaluate(([x, z]) => {
  const out = []; const V = window.__cam.position.constructor;
  window.__scene.traverse((o) => {
    if (!o.isMesh || o.geometry?.type !== "BoxGeometry") return;
    for (let q = o; q; q = q.parent) if (!q.visible) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m.color) return;
    const c = m.color; const L = 0.3 * c.r + 0.59 * c.g + 0.11 * c.b; if (L > 0.2) return;
    const s = new V(); o.getWorldScale(s); const P = o.geometry.parameters;
    const w = P.width * s.x, h = P.height * s.y, d = P.depth * s.z;
    if (Math.min(w, h, d) < 0.35 || Math.max(w, h, d) > 2.5) return;
    const wp = new V(); o.getWorldPosition(wp); if (Math.hypot(wp.x - x, wp.z - z) > 70) return;
    const ch = []; for (let q = o.parent; q && ch.length < 4; q = q.parent) ch.push((q.name || q.type) + (Object.keys(q.userData || {}).length ? JSON.stringify(q.userData).slice(0, 40) : ""));
    out.push(`${w.toFixed(2)}x${h.toFixed(2)}x${d.toFixed(2)} #${c.getHexString()} at ${wp.x.toFixed(1)},${wp.y.toFixed(1)},${wp.z.toFixed(1)} ${m.type} ${ch.join("<")}`);
  });
  return out;
}, [wx, wz]);
console.log(r.join("\n"));
await b.close();
