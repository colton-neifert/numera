import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { CASTLE_FIELD, castleFieldD, fieldEdgePoint, fieldEdgeR, heightAt } from "./field";
import { FIELD_GATES, GATE_HALF, gatePoint, FIELD_NAME } from "./castleField";
import { signTex } from "./castleYard";
import { lamb } from "./mats";
import { live } from "./live";
import { CanyonRing } from "./canyonWall";

/**
 * Run 153 OAKSTEAD_FIELD art (Run 158: the ring is now a canyon cliff, canyonWall.tsx): the ring that walls Oakstead Field off from the village and the meadow, the two
 * timber gates with name boards, and a wrapper that only draws the castle while you are in (or right at) the field, so
 * the village no longer has a castle standing over it.
 */
function Gate({ a, out }: { a: number; out: string }) {
  // Run 158 b29 WALL_PATHS: the arch stands in the field just before the path's rock mouth (PATH_R0 = -3.4).
  const p = gatePoint({ id: "", a, out }, -4.9);
  const y = heightAt(p.x, p.z);
  // Posts stand either side of the gap, the boards face out (field name) and in (where the gate leads).
  const yaw = -a + Math.PI / 2;
  const outTex = useMemo(() => signTex(FIELD_NAME, "#5a4630"), []);
  const inTex = useMemo(() => signTex(out, "#5a4630"), [out]);
  const w = GATE_HALF + 0.5;
  return (
    <group position={[p.x, y, p.z]} rotation={[0, yaw, 0]}>
      {[-w, w].map((sx) => (
        <mesh key={sx} position={[sx, 3.6, 0]} castShadow>
          <boxGeometry args={[0.55, 7.2, 0.55]} />
          {lamb("#6a5038", { kind: "wood" })}
        </mesh>
      ))}
      {/* Run 158 (Payton: the screen "turns black" at the gate): the chase camera rides ~3.5-5 m up and went straight
          through the beam and board (a brown wall filling the view). The arch now stands clear above it. */}
      <mesh position={[0, 7.35, 0]} castShadow>
        <boxGeometry args={[w * 2 + 1.1, 0.45, 0.6]} />
        {lamb("#5a4030", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 6.55, 0]}>
        <boxGeometry args={[3.6, 0.9, 0.14]} />
        {lamb("#efe6d4")}
      </mesh>
      {/* The gate's local +z faces outward (away from the castle). */}
      <mesh position={[0, 6.55, 0.075]}>
        <planeGeometry args={[3.4, 0.74]} />
        <meshBasicMaterial map={outTex} toneMapped={false} />
      </mesh>
      <mesh position={[0, 6.55, -0.075]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[3.4, 0.74]} />
        <meshBasicMaterial map={inTex} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function CastleFieldRing() {
  return (
    <group>
      {/* Run 158 CANYON_WALL: the pine-cone tree rows and bush hedge are replaced by one canyon rock cliff. */}
      <CanyonRing />
      {FIELD_GATES.map((g) => (
        <Gate key={g.id} a={g.a} out={g.out} />
      ))}
    </group>
  );
}

/** Draws its children (the castle) only while the hero is in Oakstead Field or at its gates. */
export function InCastleField({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = castleFieldD(live.x, live.z) < CASTLE_FIELD.r + 20;
  });
  return <group ref={g}>{children}</group>;
}
