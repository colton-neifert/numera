import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Seg = { p: [number, number, number]; q: [number, number, number]; l: number };

/**
 * A connected zig-zag crack hugging a rock of radius `r` (local space, centred on 0):
 * runs from the front-low face over the top, so it reads from the play camera.
 * `tilt` turns the crack's plane around Y so not every rock shows the same seam.
 */
function crackSegs(r: number, tilt: number, from = 0.15, to = 0.85, steps = 7, zig = 0.13): Seg[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    const th = t * Math.PI;
    const side = (i % 2 ? 1 : -1) * zig * r;
    const v = new THREE.Vector3(side, Math.sin(th) * r, Math.cos(th) * r);
    v.normalize().multiplyScalar(r);
    v.applyAxisAngle(new THREE.Vector3(0, 1, 0), tilt);
    pts.push(v);
  }
  const o = new THREE.Object3D();
  const out: Seg[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    // Nudge the midpoint back out so flat faces don't swallow the seam.
    mid.normalize().multiplyScalar(r);
    o.position.copy(mid);
    o.lookAt(b.clone().add(mid.clone().sub(a)));
    out.push({
      p: [mid.x, mid.y, mid.z],
      q: [o.rotation.x, o.rotation.y, o.rotation.z],
      l: a.distanceTo(b) * 1.08,
    });
  }
  return out;
}

export function RockCrack({
  r,
  tilt = 0,
  w = 0.06,
  from,
  to,
  steps,
  color = "#1c1814",
}: {
  r: number;
  tilt?: number;
  w?: number;
  from?: number;
  to?: number;
  steps?: number;
  color?: string;
}) {
  // Run 148 (iPad perf): one merged mesh per crack instead of one box (draw call) per segment; the village alone
  // drew ~260 crack boxes. Same boxes, same flat colour, one shared material per colour.
  const geo = useMemo(() => {
    const parts = crackSegs(r, tilt, from, to, steps).map((sg) => {
      const g = new THREE.BoxGeometry(w, w, sg.l);
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...sg.p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...sg.q)), new THREE.Vector3(1, 1, 1)));
      return g;
    });
    const m = mergeGeometries(parts, false)!;
    parts.forEach((g) => g.dispose());
    return m;
  }, [r, tilt, from, to, steps, w]);
  return <mesh geometry={geo} material={crackMat(color)} />;
}

const CRACK_MATS = new Map<string, THREE.MeshBasicMaterial>();
function crackMat(color: string) {
  let m = CRACK_MATS.get(color);
  if (!m) CRACK_MATS.set(color, (m = new THREE.MeshBasicMaterial({ color })));
  return m;
}
