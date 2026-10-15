/**
 * Brief 7 roles: small accessories that say what a villager does, on top of the kit outfit (NpcOutfit).
 * Torso frame (same as NpcOutfit): front is −Z, neck ≈ y 0.55, waist ≈ −0.2, chest surface z ≈ −0.18.
 * Head frame: head centre ≈ (0, 0.8, 0.02), face looks −Z. A handful of low-poly meshes each, flat-shaded,
 * shared geometry args; nothing animates, so no per-frame cost on iPad.
 */
import { lamb } from "./mats";
import type { Role } from "./roleStyle";

const L = (c: string, kind?: "cloth" | "leather" | "metal" | "wood", glow = 0) => lamb(c, { kind: kind as never, flat: true, rim: true, emit: glow || undefined, emissive: glow ? c : undefined });

export function RoleGear({ role, part, longHair, scarf }: { role: Role; part: "torso" | "head"; longHair?: boolean; scarf?: boolean }) {
  if (part === "head") {
    if (role === "scholar")
      // Quill tucked behind the right ear.
      return (
        <group position={[0.27, 0.9, 0.08]} rotation={[0.3, 0, -0.5]}>
          <mesh castShadow scale={[0.35, 1, 0.12]}>
            <coneGeometry args={[0.045, 0.26, 5]} />
            {L("#f4efe2", "cloth")}
          </mesh>
        </group>
      );
    if (role === "child" && longHair)
      // Ribbon bow on top of the head.
      return (
        <group position={[0.12, 1.09, 0.02]} rotation={[0, 0, -0.35]}>
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.045, 0, 0]} rotation={[0, 0, sd * Math.PI / 2]} scale={[1, 0.7, 0.4]} castShadow>
              <coneGeometry args={[0.04, 0.08, 4]} />
              {L("#d0503c", "cloth")}
            </mesh>
          ))}
          <mesh scale={[1, 1, 0.6]}>
            <sphereGeometry args={[0.02, 6, 4]} />
            {L("#b03a2c", "cloth")}
          </mesh>
        </group>
      );
    return null;
  }
  switch (role) {
    case "farmer":
      if (scarf) return null;
      // Neck bandana with a knot point at the front.
      return (
        <group>
          <mesh position={[0, 0.5, -0.01]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.82, 0.5]} castShadow>
            <torusGeometry args={[0.13, 0.03, 5, 12]} />
            {L("#b8463a", "cloth")}
          </mesh>
          <mesh position={[0, 0.41, -0.17]} rotation={[0.25, 0, Math.PI]} scale={[1, 1, 0.3]} castShadow>
            <coneGeometry args={[0.07, 0.13, 3]} />
            {L("#b8463a", "cloth")}
          </mesh>
        </group>
      );
    case "shopkeeper":
      // Coin pouch on the hip with a gold drawstring and a coin peeking out.
      return (
        <group position={[0.21, -0.27, -0.12]}>
          <mesh scale={[1, 1.1, 0.8]} castShadow>
            <icosahedronGeometry args={[0.065, 0]} />
            {L("#7a4a28", "leather")}
          </mesh>
          <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.03, 0.008, 4, 8]} />
            {L("#c9a227", "metal")}
          </mesh>
          <mesh position={[0.01, 0.08, -0.01]} rotation={[1.2, 0, 0.3]}>
            <cylinderGeometry args={[0.022, 0.022, 0.006, 8]} />
            {L("#e0b83a", "metal", 0.2)}
          </mesh>
        </group>
      );
    case "scholar":
      // Satchel strap across the chest and a scroll case on the back.
      return (
        <group>
          <mesh position={[0, 0.14, -0.2]} rotation={[0.08, 0, 0.72]} castShadow>
            <boxGeometry args={[0.045, 0.78, 0.014]} />
            {L("#5a3a22", "leather")}
          </mesh>
          <mesh position={[0, 0.14, 0.22]} rotation={[-0.08, 0, -0.72]}>
            <boxGeometry args={[0.045, 0.78, 0.014]} />
            {L("#5a3a22", "leather")}
          </mesh>
          <mesh position={[0.06, 0.16, 0.25]} rotation={[0, 0, 0.6]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 0.44, 8]} />
            {L("#7a4a28", "leather")}
          </mesh>
          <mesh position={[-0.07, 0.35, 0.25]} rotation={[0, 0, 0.6]}>
            <cylinderGeometry args={[0.05, 0.05, 0.05, 8]} />
            {L("#c9a227", "metal")}
          </mesh>
        </group>
      );
    case "magical":
      // Softly glowing star brooch at the cloak clasp.
      return (
        <mesh position={[0.1, 0.4, -0.19]} rotation={[0, 0, 0.3]} scale={[1, 1, 0.4]}>
          <octahedronGeometry args={[0.045, 0]} />
          {L("#f0c850", "metal", 0.6)}
        </mesh>
      );
    case "musician":
      // Little lute slung on the back: round body, sound hole, neck and pegbox, plus a strap.
      return (
        <group position={[0.02, -0.02, 0.27]} rotation={[0, 0, -0.5]}>
          <mesh scale={[0.15, 0.19, 0.07]} castShadow>
            <sphereGeometry args={[1, 10, 8]} />
            {L("#b87838", "wood")}
          </mesh>
          <mesh position={[0, 0.02, 0.066]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.035, 10]} />
            {L("#3a2414", "wood")}
          </mesh>
          <mesh position={[0, 0.34, 0.02]} castShadow>
            <boxGeometry args={[0.045, 0.34, 0.03]} />
            {L("#6a4220", "wood")}
          </mesh>
          <mesh position={[0, 0.53, 0.01]} rotation={[0.5, 0, 0]}>
            <boxGeometry args={[0.055, 0.08, 0.03]} />
            {L("#4a2c16", "wood")}
          </mesh>
          <mesh position={[0.05, 0.14, -0.06]} rotation={[0, 0, 0.5]}>
            <boxGeometry args={[0.03, 0.72, 0.012]} />
            {L("#8a3a28", "leather")}
          </mesh>
        </group>
      );
    case "child":
      if (longHair) return null;
      // Wooden toy sword tucked in the belt.
      return (
        <group position={[-0.22, -0.3, -0.08]} rotation={[0.2, 0, -0.25]}>
          <mesh castShadow>
            <boxGeometry args={[0.035, 0.32, 0.015]} />
            {L("#c8a070", "wood")}
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[0.12, 0.025, 0.025]} />
            {L("#8a5a30", "wood")}
          </mesh>
        </group>
      );
    default:
      return null;
  }
}
