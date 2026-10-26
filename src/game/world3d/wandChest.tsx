import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { sfx } from "../audio";

/**
 * Run 148 PAYTON_WAND: a chest the secret Wand menu drops in front of the hero. Walk up to it and it opens with the
 * normal chest cutscene and item. It is never saved (no chest id in the save, gone once opened or on reload), so it
 * cannot corrupt a save; the item it gives is granted like any chest's.
 */
export function WandChest({ grant }: { grant: (item: string | undefined, coins: number) => void }) {
  const g = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  useFrame(() => {
    const c = live.wandChest;
    if (!g.current) return;
    g.current.visible = Boolean(c) && !live.house;
    if (!c || live.house) return;
    g.current.position.set(c.x, heightAt(c.x, c.z), c.z);
    g.current.rotation.y = c.yaw;
    if (!c.opened && !live.chestOpen && Math.hypot(live.x - c.x, live.z - c.z) < 1.4) {
      c.opened = true;
      live.chestOpen = { id: "wand", x: c.x, z: c.z, t: 0, item: c.item, coins: c.coins, granted: false };
      live.yaw = Math.atan2(-(c.x - live.x), -(c.z - live.z));
      live.speed = 0;
      sfx.chest();
      grant(c.item === "coin" ? undefined : c.item, c.coins);
    }
    if (lid.current) lid.current.rotation.x = c.opened ? -1.9 : 0;
    if (c.opened && !live.chestOpen) live.wandChest = null;
  });
  return (
    <group ref={g} visible={false}>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[0.9, 0.6, 0.6]} />
        <meshLambertMaterial color="#7a4a24" />
      </mesh>
      <mesh position={[0, 0.3, 0.305]}>
        <boxGeometry args={[0.92, 0.1, 0.02]} />
        <meshLambertMaterial color="#d8b040" />
      </mesh>
      <group ref={lid} position={[0, 0.6, -0.3]}>
        <mesh position={[0, 0.1, 0.3]}>
          <boxGeometry args={[0.92, 0.2, 0.62]} />
          <meshLambertMaterial color="#8a5428" />
        </mesh>
      </group>
    </group>
  );
}
