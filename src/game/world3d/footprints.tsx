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

let clawGeo: THREE.ShapeGeometry | null = null;
/** One big three-toed print, flat (XZ), toes toward -z, about 0.8 m long. */
function clawPrintGeo() {
  if (clawGeo) return clawGeo;
  const pad = new THREE.Shape();
  pad.absellipse(0, 0.12, 0.2, 0.24, 0, Math.PI * 2, false, 0);
  const toes = [-0.2, 0, 0.2].map((x, i) => {
    const t = new THREE.Shape();
    t.absellipse(x * 1.1, -0.2 - (i === 1 ? 0.08 : 0), 0.07, 0.15, 0, Math.PI * 2, false, 0);
    return t;
  });
  const g = new THREE.ShapeGeometry([pad, ...toes], 6);
  g.rotateX(-Math.PI / 2);
  clawGeo = g;
  return g;
}

/**
 * Large creature tracks: pressed flat onto the ground (decals, no collision, so you can walk, jump into or
 * across them and never snag on an edge), long stride, from `from` to just short of `to`.
 * Prints over water are skipped.
 */
export function ClawTrail({ from, to, skip }: { from: PrintPt; to: PrintPt; skip?: (x: number, z: number) => boolean }) {
  const mesh = useMemo(() => {
    const spots: { x: number; z: number; yaw: number }[] = [];
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len;
    const pz = dx / len;
    let foot = 0;
    for (let d = 0; d <= len - 2; d += 1.6) {
      const side = foot++ % 2 ? 1 : -1;
      const wave = Math.sin(d * 0.18) * 1.4;
      const x = from.x + (dx / len) * d + px * (wave + side * 0.42);
      const z = from.z + (dz / len) * d + pz * (wave + side * 0.42);
      if (skip?.(x, z)) continue;
      spots.push({ x, z, yaw: Math.atan2(-dx, -dz) + Math.cos(d * 0.18) * 0.25 });
    }
    const mat = new THREE.MeshLambertMaterial({ color: "#3e2e1e", transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const m = new THREE.InstancedMesh(clawPrintGeo(), mat, Math.max(1, spots.length));
    const o = new THREE.Object3D();
    spots.forEach((p, i) => {
      o.position.set(p.x, sampleH(p.x, p.z) + 0.03, p.z);
      o.rotation.set(0, p.yaw, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.count = spots.length;
    m.frustumCulled = false;
    m.userData.clawTrail = spots.length;
    return m;
  }, [from, to, skip]);
  return <primitive object={mesh} name="claw-trail" />;
}
