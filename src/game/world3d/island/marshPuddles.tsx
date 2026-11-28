import * as THREE from "three";
import { useDisposable } from "../useDisposable";
import { pondDisc, waterMaterial } from "../lush/water";
import { WAYSTONES } from "./waystoneRules";
import { marshPuddles } from "./islandShape";
import { sampleH } from "../lush/grid";

/** Merge the marsh puddles into one mesh (shared calm water), skipping anything that would swallow a waystone. */
function puddleGeo() {
  const pos: number[] = [];
  const edge: number[] = [];
  const idx: number[] = [];
  let base = 0;
  for (const p of marshPuddles()) {
    if (WAYSTONES.some((w) => Math.hypot(p.x - w.x, p.z - w.z) < Math.max(p.rx, p.rz) + 4)) continue;
    const src = pondDisc(p.rx, p.rz, (a) => 1 + 0.12 * Math.sin(a * 3 + p.x) + 0.07 * Math.sin(a * 5 + p.z), 24);
    src.rotateY(p.yaw);
    // Sit on the real walkable ground (islandMacro + relief), not the macro height alone — otherwise
    // the disc is buried under the bumps and just looks like wet mud.
    const y = Math.max(
      sampleH(p.x, p.z),
      sampleH(p.x + p.rx * 0.6, p.z),
      sampleH(p.x - p.rx * 0.6, p.z),
      sampleH(p.x, p.z + p.rz * 0.6),
      sampleH(p.x, p.z - p.rz * 0.6),
    ) + 0.07;
    src.translate(p.x, y, p.z);
    const sp = src.getAttribute("position") as THREE.BufferAttribute;
    const se = src.getAttribute("aEdge") as THREE.BufferAttribute;
    const si = src.getIndex()!;
    for (let i = 0; i < sp.count; i++) {
      pos.push(sp.getX(i), sp.getY(i), sp.getZ(i));
      edge.push(se.getX(i));
    }
    for (let i = 0; i < si.count; i++) idx.push(si.getX(i) + base);
    base += sp.count;
    src.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Run 338: real still water in the rainy marsh's puddles (not just a grey paint on the mud). */
export function MarshPuddles() {
  const geo = useDisposable(() => puddleGeo(), []);
  return <mesh geometry={geo} material={waterMaterial("calm")} />;
}
