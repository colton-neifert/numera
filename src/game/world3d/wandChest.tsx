import { ChestAppear } from "./chestAppear";
import { TreasureChest } from "./secrets";
import { chestTier } from "./puzzles";
import { useRef, useState } from "react";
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
  const [seq, setSeq] = useState(0);
  const seen = useRef<unknown>(null);
  useFrame(() => {
    const c = live.wandChest;
    if (c && c !== seen.current) {
      seen.current = c;
      setSeq((n) => n + 1);
    }
    if (!g.current) return;
    g.current.visible = Boolean(c) && !live.house;
    if (!c || live.house) return;
    g.current.position.set(c.x, heightAt(c.x, c.z), c.z);
    g.current.rotation.y = 0;
    if (!c.opened && !live.chestOpen && Math.hypot(live.x - c.x, live.z - c.z) < 1.4) {
      c.opened = true;
      const item = c.item === "coin" ? undefined : c.item;
      const coins = c.coins;
      // Run 154 OOT_CHESTS: same opening as every chest (kick or heave), find granted at the reveal.
      live.chestOpen = { id: "wand", x: c.x, z: c.z, t: 0, item: c.item, coins: c.coins, granted: false, kind: chestTier({ item }), grantLater: () => grant(item, coins) };
      live.yaw = Math.atan2(-(c.x - live.x), -(c.z - live.z));
      live.speed = 0;
    }

    if (c.opened && !live.chestOpen) live.wandChest = null;
  });
  const c = live.wandChest;
  return (
    <group ref={g} visible={false}>
      {/* Run 154: the dropped chest is a real treasure chest (kick or heave, beams), appearing in circling light. */}
      {c && seq > 0 ? (
        <group position={[-c.x, -heightAt(c.x, c.z), -c.z]}>
          <ChestAppear key={seq} x={c.x} y={heightAt(c.x, c.z)} z={c.z} play>
            <TreasureChest id="wand" x={c.x} z={c.z} open={c.opened} size={chestTier({ item: c.item === "coin" ? undefined : c.item })} />
          </ChestAppear>
        </group>
      ) : null}
    </group>
  );
}
