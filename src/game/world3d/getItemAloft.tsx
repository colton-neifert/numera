import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { live } from "./live";
import { HeroSword, FireSword, IceSword, HeroBoom, HeroBomb, HeroSling, HeroShield, lamb } from "./heroes";
import { RupeeMesh } from "./actors";
import { LushGem } from "./lush/gems";

/**
 * The item held up over the hero's head while `live.getItem` is set (chest loot, heart containers, jewels).
 * The pose raised empty hands before: only the dialog box said what you got.
 */
/** Run 108: the axe, the flute, the compass, a heart and a key fell through to a yellow gem: you could not tell what you got. */
function AloftAxe() {
  return (
    <group position={[0, -0.3, 0]} rotation={[0, 0, 0.12]} scale={1.3}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.03, 0.036, 0.72, 6]} />
        {lamb("#6a4a28", { kind: "wood" })}
      </mesh>
      <mesh position={[0.1, 0.58, 0]}>
        <boxGeometry args={[0.24, 0.18, 0.05]} />
        {lamb("#8a9098", { kind: "metal" })}
      </mesh>
      {/* the bright cutting edge, flared */}
      <mesh position={[0.24, 0.58, 0]}>
        <boxGeometry args={[0.06, 0.34, 0.035]} />
        {lamb("#d8dde4", { kind: "metal" })}
      </mesh>
      <mesh position={[-0.05, 0.58, 0]}>
        <boxGeometry args={[0.07, 0.1, 0.06]} />
        {lamb("#5a6068", { kind: "metal" })}
      </mesh>
    </group>
  );
}
function AloftFlute() {
  return (
    <group rotation={[0, 0, 0.5]}>
      <mesh>
        <cylinderGeometry args={[0.03, 0.026, 0.62, 8]} />
        {lamb("#d8c48a", { kind: "wood" })}
      </mesh>
      {[-0.16, -0.06, 0.04, 0.14].map((y) => (
        <mesh key={y} position={[0, y, 0.026]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.011, 0.011, 0.012, 6]} />
          {lamb("#3a2a18")}
        </mesh>
      ))}
      {[-0.29, 0.29].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.03, 8]} />
          {lamb("#8a5a2a", { kind: "wood" })}
        </mesh>
      ))}
    </group>
  );
}
function AloftCompass() {
  return (
    <group rotation={[Math.PI / 2 - 0.35, 0, 0]}>
      <mesh>
        <cylinderGeometry args={[0.2, 0.2, 0.06, 12]} />
        {lamb("#d8a830", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0.032, 0]}>
        <cylinderGeometry args={[0.165, 0.165, 0.01, 12]} />
        {lamb("#f4eedc")}
      </mesh>
      <mesh position={[0, 0.042, -0.07]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.035, 0.14, 4]} />
        {lamb("#d02a20", { emissive: "#d02a20", emit: 0.3 })}
      </mesh>
      <mesh position={[0, 0.042, 0.07]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.035, 0.14, 4]} />
        {lamb("#e8e8f0")}
      </mesh>
      <mesh position={[0, 0.22, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.045, 0.014, 4, 8]} />
        {lamb("#d8a830", { kind: "metal" })}
      </mesh>
    </group>
  );
}
function AloftHeart({ color }: { color: string }) {
  return (
    <group scale={1.1}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.085, 0.05, 0]}>
          <sphereGeometry args={[0.11, 8, 6]} />
          {lamb(color, { emissive: color, emit: 0.35 })}
        </mesh>
      ))}
      <mesh position={[0, -0.09, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.185, 0.24, 8]} />
        {lamb(color, { emissive: color, emit: 0.35 })}
      </mesh>
    </group>
  );
}
function AloftKey() {
  return (
    <group rotation={[0, 0, 0.3]}>
      <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.08, 0.025, 5, 10]} />
        {lamb("#c8b060", { kind: "metal" })}
      </mesh>
      <mesh position={[0, -0.06, 0]}>
        <boxGeometry args={[0.04, 0.34, 0.03]} />
        {lamb("#c8b060", { kind: "metal" })}
      </mesh>
      {[-0.17, -0.1].map((y) => (
        <mesh key={y} position={[0.045, y, 0]}>
          <boxGeometry args={[0.06, 0.04, 0.03]} />
          {lamb("#c8b060", { kind: "metal" })}
        </mesh>
      ))}
    </group>
  );
}

function Model({ id }: { id: string }) {
  switch (id) {
    case "sword": return <group rotation={[Math.PI, 0, 0]} position={[0, -0.3, 0]}><HeroSword /></group>;
    case "fire": return <group rotation={[Math.PI, 0, 0]} position={[0, -0.3, 0]}><FireSword /></group>;
    case "ice": return <group rotation={[Math.PI, 0, 0]} position={[0, -0.3, 0]}><IceSword /></group>;
    case "boom": return <HeroBoom scale={0.6} />;
    case "bombs": return <HeroBomb scale={1.6} />;
    case "sling": return <HeroSling />;
    case "shield": return <HeroShield />;
    case "coin": return <RupeeMesh />;
    case "emerald": return <LushGem color="#e07a28" />;
    case "ruby": return <LushGem color="#c42828" />;
    case "sapphire": return <LushGem color="#2356e0" />;
    case "axe": return <AloftAxe />;
    case "ocarina": return <AloftFlute />;
    case "compass": return <AloftCompass />;
    case "key": return <AloftKey />;
    case "heart": return <AloftHeart color="#ff3a5a" />;
    case "container": return <AloftHeart color="#ffc23a" />;
    default: return <LushGem color="#e8c040" />;
  }
}

export function GetItemAloft() {
  const g = useRef<THREE.Group>(null);
  // Swords model blade-down from the grip; flipped so the blade points at the sky.
  const [id, setId] = useState<string | null>(null);
  useFrame(({ clock }) => {
    const cur = (live.getItem as string | null) || null;
    if (cur !== id) setId(cur);
    const n = g.current;
    if (!n) return;
    n.visible = Boolean(cur);
    if (!cur) return;
    const fx = -Math.sin(live.yaw) * 0.08;
    const fz = -Math.cos(live.yaw) * 0.08;
    n.position.set(live.x + fx, live.y + 1.72 + Math.sin(clock.elapsedTime * 3) * 0.03, live.z + fz);
    n.rotation.y = clock.elapsedTime * 1.2;
  });
  return <group ref={g} visible={false}>{id ? <Model id={id} /> : null}</group>;
}
