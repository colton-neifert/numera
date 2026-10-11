import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { live } from "./live";
import { HeroSword, FireSword, IceSword, HeroBoom, HeroBomb, HeroSling, HeroShield } from "./heroes";
import { RupeeMesh } from "./actors";
import { LushGem } from "./lush/gems";

/**
 * The item held up over the hero's head while `live.getItem` is set (chest loot, heart containers, jewels).
 * The pose raised empty hands before: only the dialog box said what you got.
 */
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
    case "container": case "heart": return <LushGem color="#ff4a6a" />;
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
