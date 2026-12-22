/**
 * Run 249: the Swim Flippers (Blue Lake's tool). One fin = a flat teal fin with a split tip and a foot pocket.
 * HeroFlippers sits on a boot anchor and only shows while he swims with them (gear, the hero mesh is untouched).
 */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { hasFlippers } from "../flippers";
import { useGame } from "../store";
import { live } from "./live";
import { useHeroLookCtx } from "./heroLookCtx";
import { lamb } from "./mats";

const FIN = "#2fb6c8";
const FIN_DK = "#1a7a8a";
const STRAP = "#e8c040";

function finGeo() {
  // Outline in (x, forward); extruded up a little. Rotated so forward = -z and the thickness points up.
  const s = new THREE.Shape();
  s.moveTo(-0.075, -0.03);
  s.lineTo(0.075, -0.03);
  s.lineTo(0.11, 0.18);
  s.lineTo(0.17, 0.47);
  s.lineTo(0.08, 0.43);
  s.lineTo(0, 0.48);
  s.lineTo(-0.08, 0.43);
  s.lineTo(-0.17, 0.47);
  s.lineTo(-0.11, 0.18);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function FlipperFin() {
  const geo = useMemo(finGeo, []);
  return (
    <group>
      <mesh geometry={geo} castShadow>
        {lamb(FIN)}
      </mesh>
      {/* two ribs down the fin */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 0.07, 0.03, -0.28]} rotation={[0, sd * -0.18, 0]}>
          <boxGeometry args={[0.022, 0.02, 0.32]} />
          {lamb(FIN_DK)}
        </mesh>
      ))}
      {/* foot pocket and a gold strap at the heel */}
      <mesh position={[0, 0.06, -0.06]}>
        <boxGeometry args={[0.17, 0.08, 0.2]} />
        {lamb(FIN_DK)}
      </mesh>
      <mesh position={[0, 0.1, 0.06]}>
        <boxGeometry args={[0.18, 0.035, 0.04]} />
        {lamb(STRAP)}
      </mesh>
    </group>
  );
}

/** On a boot anchor: shows while swimming with the flippers. */
export function HeroFlippers() {
  const ctx = useHeroLookCtx();
  const questsRef = useRef(ctx?.questsOverride);
  questsRef.current = ctx?.questsOverride;
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    const q = questsRef.current !== undefined ? questsRef.current : useGame.getState().quests;
    g.current.visible = live.swim && !live.house && hasFlippers(q);
  });
  return (
    <group ref={g} visible={false} position={[0, -0.16, 0.02]}>
      <FlipperFin />
    </group>
  );
}

/** The pair, for the get-item pose. */
export function AloftFlippers() {
  return (
    <group rotation={[Math.PI / 2.4, 0, 0]} scale={1.6}>
      <group position={[-0.13, 0, 0]} rotation={[0, 0.12, 0]}>
        <FlipperFin />
      </group>
      <group position={[0.13, 0, 0]} rotation={[0, -0.12, 0]}>
        <FlipperFin />
      </group>
    </group>
  );
}
