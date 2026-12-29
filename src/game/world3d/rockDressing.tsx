import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { cachedSeat, type GroundFn } from "./rockSeating";

let grassMat: THREE.MeshLambertMaterial | null = null;

function clean(g: THREE.BufferGeometry) {
  for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
  if (g.index) {
    const n = g.toNonIndexed();
    g.dispose();
    return n;
  }
  return g;
}

/** Small stones and grass at the foot of a big rock: two merged, purely visual meshes. */
export function RockDressing({ x, z, rx, rz, seed, ground }: { x: number; z: number; rx: number; rz: number; seed: number; ground: GroundFn }) {
  const geos = useMemo(() => buildRockDressing(x, z, rx, rz, seed, ground), [x, z, rx, rz, seed, ground]);
  useEffect(() => () => {
    // Defer to allow React's development remount; only these two merged geometries are owned here.
    geos.sm.dispose();
    geos.gm.dispose();
  }, [geos]);
  return (
    <group>
      <mesh geometry={geos.sm} material={fieldRockMaterial("#858078")} receiveShadow />
      <mesh geometry={geos.gm} material={grassMaterial()} />
    </group>
  );
}

function grassMaterial() {
  grassMat ??= new THREE.MeshLambertMaterial({ color: "#4a7a32", side: THREE.DoubleSide });
  return grassMat;
}

// Build only when mounted; the component below disposes its own meshes.
export function buildRockDressing(x: number, z: number, rx: number, rz: number, seed: number, ground: GroundFn) {
  const stones: THREE.BufferGeometry[] = [];
  const grass: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 5; j++) {
    const a = seed + j * 1.31;
    const px = x + Math.cos(a) * rx * (0.94 + (j % 2) * 0.12);
    const pz = z + Math.sin(a) * rz * (0.94 + (j % 2) * 0.12);
    const s = THREE.MathUtils.clamp(Math.min(rx, rz) * (0.12 + 0.035 * (j % 3)), 0.08, 0.36);
    const base = rockGeo(0.5, j);
    const seat = cachedSeat(base, px, pz, [s * 2, s * 1.4, s * 1.7], a, ground);
    const g = base.clone();
    g.applyMatrix4(seat.matrix);
    stones.push(clean(g));
  }
  for (let j = 0; j < 4; j++) {
    const a = seed + 0.6 + j * 1.57;
    for (let b = 0; b < 4; b++) {
      const px = x + Math.cos(a) * rx + Math.cos(b * 2.4) * 0.09;
      const pz = z + Math.sin(a) * rz + Math.sin(b * 2.4) * 0.09;
      const y = ground(px, pz) - 0.04;
      const h = 0.24 + 0.07 * ((j + b) % 3);
      const angle = b * 1.7 + j;
      const dx = Math.cos(angle), dz = Math.sin(angle);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([
        px - dz * 0.055, y, pz + dx * 0.055,
        px + dz * 0.055, y, pz - dx * 0.055,
        px + dx * h * 0.4, y + h, pz + dz * h * 0.4,
      ], 3));
      g.computeVertexNormals();
      grass.push(g);
    }
  }
  const sm = mergeGeometries(stones)!;
  const gm = mergeGeometries(grass)!;
  [...stones, ...grass].forEach((g) => g.dispose());
  grassMat ??= new THREE.MeshLambertMaterial({ color: "#4a7a32", side: THREE.DoubleSide });
  const group = new THREE.Group();
  const stone = new THREE.Mesh(sm, fieldRockMaterial("#858078"));
  stone.receiveShadow = true;
  group.add(stone, new THREE.Mesh(gm, grassMat));
  return { group, sm, gm };
}
