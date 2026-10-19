// Hair geometry QA: npx jiti scripts/hair-qa.ts — every style must report faceIntrusions: 0.
import * as THREE from "three";
import { hairGeos, faceIntrusions, scalpAt } from "../src/game/world3d/hairLocks";
import { SKULL_C, skullPoint } from "../src/game/world3d/lush/skull";
// inside-skull test: radial distance vs skull surface along same dir
const inside = (p: THREE.Vector3) => { const d = p.clone().sub(SKULL_C); const s = skullPoint(d.clone()); return d.length() < s.clone().sub(SKULL_C).length() - 0.0005; };
for (const st of ["wavy","messy","parted","center","long","pony","braid"] as const) {
  const g = hairGeos(st);
  let tris = 0, vin = 0, vtot = 0, buried = 0, maxOut = 0, floating = 0;
  for (const k of ["dark","mid","base","lit"] as const) {
    const p = g[k].getAttribute("position"); tris += p.count/3;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); vtot++; if (inside(v)) vin++; }
    // per-triangle centroid: fully buried triangles
    for (let i = 0; i < p.count; i += 3) { const c = new THREE.Vector3(); for (let q=0;q<3;q++) c.add(new THREE.Vector3().fromBufferAttribute(p,i+q)); c.multiplyScalar(1/3); if (inside(c)) buried++; 
      const d = c.clone().sub(SKULL_C); const s = skullPoint(d.clone()).sub(SKULL_C).length(); maxOut = Math.max(maxOut, d.length()-s); }
  }
  const sc = g.scalp.getAttribute("position").count/3;
  console.log(st, { tris, scalpTris: sc, vertsInsideSkull: vin + "/" + vtot, buriedTris: buried, maxOutward: maxOut.toFixed(3), faceIntrusions: faceIntrusions(st).length });
}
console.log("brow front", scalpAt(0, 25).toArray().map(n=>n.toFixed(3)), "hairline front", scalpAt(0,48).toArray().map(n=>n.toFixed(3)));
console.log("intr wavy", JSON.stringify(faceIntrusions("wavy").slice(0, 12).map((v) => v.map((n) => +n.toFixed(3)))));
console.log("intr long", JSON.stringify(faceIntrusions("long").slice(0, 30).map((v) => v.map((n) => +n.toFixed(3)))));
