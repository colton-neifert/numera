import { useMemo } from "react";
import * as THREE from "three";
import { sampleH } from "./lush/grid";

let soleGeo: THREE.ShapeGeometry | null = null;
/** One boot print, lying flat (XZ), toe toward -z: a rounded sole plus a separate heel, about 26 cm long. */
function bootGeo() {
  if (soleGeo) return soleGeo;
  const sole = new THREE.Shape();
  sole.absellipse(0, 0.045, 0.058, 0.09, 0, Math.PI * 2, false, 0);
  const heel = new THREE.Shape();
  heel.absellipse(0, -0.098, 0.05, 0.042, 0, Math.PI * 2, false, 0);
  const g = new THREE.ShapeGeometry([sole, heel], 6);
  g.rotateX(-Math.PI / 2);
  soleGeo = g;
  return g;
}

export type PrintPt = { x: number; z: number };

/**
 * A walker's trail of left/right boot prints along a polyline (stride ~0.62 m, feet 0.13 m apart),
 * each pressed onto the rendered ground and turned along the way of travel. One instanced mesh.
 */
export function BootPrints({
  path,
  color = "#4e3c28",
  opacity = 0.6,
  stride = 0.62,
  ground = sampleH,
  jitter = 0.08,
}: {
  path: PrintPt[];
  color?: string;
  opacity?: number;
  stride?: number;
  ground?: (x: number, z: number) => number;
  jitter?: number;
}) {
  const mesh = useMemo(() => {
    const spots: { x: number; z: number; yaw: number }[] = [];
    let foot = 0;
    for (let s = 0; s < path.length - 1; s++) {
      const a = path[s]!;
      const b = path[s + 1]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      const yaw = Math.atan2(-dx, -dz);
      const px = -dz / len;
      const pz = dx / len;
      for (let d = s === 0 ? 0 : stride * 0.5; d <= len; d += stride) {
        const side = foot++ % 2 ? 1 : -1;
        const wob = Math.sin(foot * 2.7) * jitter;
        spots.push({ x: a.x + (dx / len) * d + px * side * 0.13, z: a.z + (dz / len) * d + pz * side * 0.13, yaw: yaw + side * 0.1 + wob });
      }
    }
    const mat = new THREE.MeshLambertMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const m = new THREE.InstancedMesh(bootGeo(), mat, Math.max(1, spots.length));
    const o = new THREE.Object3D();
    spots.forEach((p, i) => {
      o.position.set(p.x, ground(p.x, p.z) + 0.03, p.z);
      o.rotation.set(0, p.yaw, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.count = spots.length;
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }, [path, color, opacity, stride, ground, jitter]);
  return <primitive object={mesh} />;
}
