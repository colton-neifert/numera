// Run 127: list a lab foe's meshes whose world box touches no other mesh's box (floating parts), plus the
// capsule/sphere parts with their world centres. /charlab?who=foe&foe=KIND&pose=POSE.
import { chromium } from "playwright";
const K = process.argv[2] || "grayfang", POSE = process.argv[3] || "idle";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 420, height: 420 } });
await p.goto(`http://127.0.0.1:8080/charlab?who=foe&foe=${K}&pose=${POSE}&cam=front`, { waitUntil: "domcontentloaded" });
await p.waitForTimeout(12000);
console.log(JSON.stringify(await p.evaluate(() => {
  const s = window.__labScene; if (!s) return "no __labScene";
  const ms = []; s.traverse((o) => { if (o.isMesh && o.visible && o.geometry && !["CircleGeometry"].includes(o.geometry.type)) { o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); if (bb.max.y < 3.5 && Math.abs(bb.min.x) < 3 && bb.max.z < 3) ms.push({ o, bb }); } });
  const r = (v) => v.toArray().map((x) => +x.toFixed(2));
  const lone = ms.filter((a) => !ms.some((c) => c !== a && a.bb.clone().expandByScalar(0.005).intersectsBox(c.bb)));
  return { n: ms.length, lone: lone.map((a) => ({ g: a.o.geometry.type, prm: a.o.geometry.parameters, min: r(a.bb.min), max: r(a.bb.max) })),
    caps: ms.filter((a) => a.o.geometry.type === "CapsuleGeometry").map((a) => ({ prm: a.o.geometry.parameters, min: r(a.bb.min), max: r(a.bb.max) })) };
})));
await b.close();
