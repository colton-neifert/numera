import { useMemo } from "react";
import * as THREE from "three";
import { slab } from "./ledgeStones";
import { lamb } from "./mats";

/** Run 175 BIG_BLOCKS: push blocks are now big carved temple stones, a little taller than the hero (OoT style),
 * not 0.9 m boxes. Bevelled body, a foot plinth, a top lip, a sunk panel with a raised frame on each face and the
 * plate's emblem ring in the middle. The group origin is the block's base centre on the ground. */
export const BLOCK_W = 1.7;
export const BLOCK_H = 1.95;

export function CarvedBlock({ color }: { color?: string }) {
  const g = useMemo(() => {
    const W = BLOCK_W, H = BLOCK_H;
    const body = slab(W - 0.08, W - 0.08, H - 0.3, 0.07);
    const foot = slab(W + 0.06, W + 0.06, 0.2, 0.05);
    const lip = slab(W + 0.04, W + 0.04, 0.18, 0.05);
    const cap = slab(W - 0.5, W - 0.5, 0.08, 0.03);
    // A raised frame (a flat ring of stone) on one face: an extruded square with a square hole.
    const fw = W * 0.7, fh = H * 0.56, t = 0.09;
    const s = new THREE.Shape();
    s.moveTo(-fw / 2, -fh / 2); s.lineTo(fw / 2, -fh / 2); s.lineTo(fw / 2, fh / 2); s.lineTo(-fw / 2, fh / 2); s.lineTo(-fw / 2, -fh / 2);
    const hole = new THREE.Path();
    hole.moveTo(-fw / 2 + t, -fh / 2 + t); hole.lineTo(-fw / 2 + t, fh / 2 - t); hole.lineTo(fw / 2 - t, fh / 2 - t); hole.lineTo(fw / 2 - t, -fh / 2 + t); hole.lineTo(-fw / 2 + t, -fh / 2 + t);
    s.holes.push(hole);
    const frame = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 });
    const ring = new THREE.TorusGeometry(0.24, 0.045, 6, 20);
    const boss = new THREE.CylinderGeometry(0.1, 0.13, 0.05, 12);
    boss.rotateX(Math.PI / 2);
    return { body, foot, lip, cap, frame, ring, boss };
  }, []);
  const face = BLOCK_W / 2 - 0.04;
  const mid = 0.2 + (BLOCK_H - 0.4) / 2;
  const ringCol = color ?? "#c9a227";
  return (
    <group>
      <mesh geometry={g.foot} receiveShadow>{lamb("#5e5244", { kind: "stone" })}</mesh>
      <mesh geometry={g.body} position={[0, 0.16, 0]} castShadow receiveShadow>{lamb("#8a7a66", { kind: "stone" })}</mesh>
      <mesh geometry={g.lip} position={[0, BLOCK_H - 0.18, 0]} castShadow receiveShadow>{lamb("#a49680", { kind: "stone" })}</mesh>
      <mesh geometry={g.cap} position={[0, BLOCK_H - 0.02, 0]}>{lamb("#8a7a66", { kind: "stone" })}</mesh>
      {[0, 1, 2, 3].map((k) => (
        <group key={k} rotation={[0, (k * Math.PI) / 2, 0]}>
          <mesh geometry={g.frame} position={[0, mid, face]}>{lamb("#a49680", { kind: "stone" })}</mesh>
          <mesh geometry={g.ring} position={[0, mid, face + 0.03]}>
            <meshLambertMaterial color={ringCol} emissive={ringCol} emissiveIntensity={0.18} />
          </mesh>
          <mesh geometry={g.boss} position={[0, mid, face + 0.02]}>{lamb("#6e6252", { kind: "stone" })}</mesh>
        </group>
      ))}
    </group>
  );
}
