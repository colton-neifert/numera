// Run 158: what mesh is at a screen point? node screenshots/_r158pick.mjs wx wz cx cy cz lx ly lz ndcX ndcY
import { chromium } from "playwright";
const a = process.argv.slice(2).map(Number);
const [wx, wz, cx, cy, cz, lx, ly, lz, nx, ny] = a;
const b = await chromium.launch({ args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const [VW, VH] = (process.env.VIEW || "960x640").split("x").map(Number);
const p = await b.newPage({ viewport: { width: VW, height: VH }, hasTouch: !!process.env.VIEW, isMobile: false });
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
await p.evaluate((c) => { const l = window.__gameTest.live(); const g = l.y; c.y += g; c.ly += g; setInterval(() => { l.shotCam = c; if (c.hr != null) l.day = (((c.hr - 6) % 24) + 24) % 24 / 24; }, 16); }, { x: cx, y: cy, z: cz, lx, ly, lz, hr: process.env.HOUR ? Number(process.env.HOUR) : null });
await p.waitForTimeout(6000);
if (process.env.CPICK) { await p.keyboard.down("Shift"); await p.keyboard.press("Digit" + process.env.CPICK); await p.keyboard.up("Shift"); await p.waitForTimeout(800); }
await p.screenshot({ path: "/tmp/pick.png" });
const out = [];
for (const [qx, qy] of (process.env.PTS ? JSON.parse(process.env.PTS) : [[nx, ny], [0.4, -0.45], [-0.4, -0.45], [0, -0.5]])) {
const r = await p.evaluate(async ([nx, ny]) => {
  const THREE = await import("/node_modules/.vite/deps/three.js").catch(() => null);
  const cam = window.__cam, scene = window.__scene;
  const RC = THREE ? THREE.Raycaster : null;
  if (!RC) return "no three";
  const rc = new RC();
  rc.setFromCamera(new THREE.Vector2(nx, ny), cam);
  const hits = rc.intersectObjects(scene.children, true).filter((h) => { for (let o = h.object; o; o = o.parent) if (!o.visible) return false; return true; }).slice(0, 4);
  return hits.map((h) => {
    const o = h.object; const chain = []; for (let q = o; q && chain.length < 8; q = q.parent) chain.push(`${q.type}${q.name ? ":" + q.name : ""}${Object.keys(q.userData || {}).length ? JSON.stringify(q.userData).slice(0, 60) : ""}`);
    const g = o.geometry; const bb = g.boundingBox || (g.computeBoundingBox(), g.boundingBox);
    const col = o.material?.color ? "#" + o.material.color.getHexString() : "";
    return `d=${h.distance.toFixed(1)} pt=(${h.point.x.toFixed(1)},${h.point.y.toFixed(1)},${h.point.z.toFixed(1)}) ${g.type} ${JSON.stringify(g.parameters || {})} size=${bb.max.x - bb.min.x | 0}x${(bb.max.y - bb.min.y).toFixed(2)}x${bb.max.z - bb.min.z | 0} col=${col} chain=${chain.join(" < ")}`;
  }).join("\n");
}, [qx, qy]);
out.push(`@${qx},${qy}\n${r}`);
}
console.log(out.join("\n"));
await b.close();
