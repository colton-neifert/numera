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

/** Run 175 LEVERS: a dungeon lever. A bevelled stone base with two cheeks holding an iron axle; the iron arm (armRef,
 * rotated about x: +0.75 off, -0.75 on) ends in a leather-wrapped grip. A cut gem on the base (gemRef material)
 * turns from red to green when it is thrown. Origin on the ground. */
export function LeverBody({ gemRef, armRef }: { gemRef: (m: THREE.MeshLambertMaterial | null) => void; armRef: (g: THREE.Group | null) => void }) {
  const g = useMemo(() => {
    const base = slab(1.0, 0.8, 0.42, 0.06);
    const cheek = slab(0.16, 0.42, 0.42, 0.03);
    const axle = new THREE.CylinderGeometry(0.06, 0.06, 0.62, 10);
    axle.rotateZ(Math.PI / 2);
    const arm = new THREE.CylinderGeometry(0.045, 0.07, 0.9, 8);
    arm.translate(0, 0.45, 0);
    const collar = new THREE.TorusGeometry(0.075, 0.025, 6, 12);
    collar.rotateX(Math.PI / 2);
    const grip = new THREE.CylinderGeometry(0.085, 0.085, 0.26, 10);
    const cap = new THREE.CylinderGeometry(0.05, 0.095, 0.06, 10);
    const gem = new THREE.CylinderGeometry(0.11, 0.06, 0.08, 6);
    gem.rotateX(Math.PI / 2);
    return { base, cheek, axle, arm, collar, grip, cap, gem };
  }, []);
  return (
    <group name="lever">
      <mesh geometry={g.base} castShadow receiveShadow>{lamb("#7d7262", { kind: "stone" })}</mesh>
      <mesh geometry={g.cheek} position={[-0.24, 0.38, 0]} castShadow>{lamb("#958a78", { kind: "stone" })}</mesh>
      <mesh geometry={g.cheek} position={[0.24, 0.38, 0]} castShadow>{lamb("#958a78", { kind: "stone" })}</mesh>
      <mesh geometry={g.axle} position={[0, 0.62, 0]}>{lamb("#4a4c52", { kind: "metal" })}</mesh>
      <mesh geometry={g.gem} position={[0, 0.22, 0.41]}>
        <meshLambertMaterial ref={gemRef} color="#a05038" emissive="#a05038" emissiveIntensity={0.15} />
      </mesh>
      <group ref={armRef} position={[0, 0.62, 0]} rotation={[0.75, 0, 0]}>
        <mesh geometry={g.arm} castShadow>{lamb("#5a5c63", { kind: "metal" })}</mesh>
        <mesh geometry={g.collar} position={[0, 0.72, 0]}>{lamb("#c9a227", { kind: "metal" })}</mesh>
        <mesh geometry={g.grip} position={[0, 0.88, 0]} castShadow>{lamb("#6b4426")}</mesh>
        <mesh geometry={g.cap} position={[0, 1.03, 0]}>{lamb("#c9a227", { kind: "metal" })}</mesh>
      </group>
    </group>
  );
}
