import { useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Run 111: free the GPU buffers of geometries that left the scene. React-three-fiber disposes unmounted
 * geometries on the scheduler's idle queue, which never got a turn in play: 0 of 5306 unmounted geometries
 * were disposed 15 s after leaving (Near-mounted towns, foes out of range), and the renderer's geometry count
 * grew ~420 every return to Oakstead. Every object removed from a parent is noted; about once a second the
 * geometries under it that are no longer anywhere in the scene are disposed. A geometry still used elsewhere
 * (shared, or the object was re-added) is kept; dispose() only drops GPU buffers, so a later mount re-uploads.
 */
const pending = new Set<THREE.BufferGeometry>();
let installed = false;
function install() {
  if (installed) return;
  installed = true;
  const remove = THREE.Object3D.prototype.remove;
  THREE.Object3D.prototype.remove = function (this: THREE.Object3D, ...objs: THREE.Object3D[]) {
    for (const o of objs) {
      o?.traverse?.((q) => {
        const g = (q as THREE.Mesh).geometry;
        if (g && !(q as THREE.Mesh).userData.keepGeo) pending.add(g);
      });
    }
    return remove.apply(this, objs);
  } as typeof THREE.Object3D.prototype.remove;
}

export function GeoSweep() {
  const { scene } = useThree();
  useEffect(install, []);
  useFrame(({ clock }) => {
    if (!pending.size) return;
    const t = clock.elapsedTime;
    const s = scene.userData as { geoSweepAt?: number };
    if (t < (s.geoSweepAt ?? 0)) return;
    s.geoSweepAt = t + 1.1;
    scene.traverse((o) => {
      const g = (o as THREE.Mesh).geometry;
      if (g) pending.delete(g);
    });
    for (const g of pending) g.dispose();
    pending.clear();
  });
  return null;
}
