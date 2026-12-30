import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { WorldId } from "../types";
import { isDungeon, heightAt } from "./field";
import { useGame } from "../store";
import { live } from "./live";
import { sfx } from "../audio";
import { companion } from "../companion";
import { dungeonRoomCount, roomZ } from "./dungeonLayout";
import { KIND_LABEL, pickupKey, pickupLine, stepFor, type RescueKind } from "../rescue";

/**
 * Rescue story (Payton): every temple holds one visible clue, key or tool. It floats in a glowing beam in the
 * temple, and touching it counts the step as found (the temple clear still confirms it). The spot sits on the
 * temple's middle line in the third-to-last room (before the temple warden), so it is on the way to the end of the temple.
 */
export function storyPickupSpot(world: WorldId): { x: number; z: number } | null {
  if (world === "keep") return { x: 9, z: -3 }; // the throne room is one round hall (radius ~15): off to the side of the king
  if (!isDungeon(world)) return null;
  const n = dungeonRoomCount(world);
  if (!n) return null;
  const over = SPOT_OVERRIDE[world];
  if (over) return over;
  return { x: 0, z: roomZ(Math.max(0, n - 3)) };
}

/** Tuned per temple where the middle line of that room is blocked (filled in from the walk-check). */
const SPOT_OVERRIDE: Partial<Record<WorldId, { x: number; z: number }>> = {};

const KIND_COLOR: Record<RescueKind, string> = { clue: "#f2d98a", key: "#ffd23f", tool: "#6fd0ff" };

if (typeof window !== "undefined") {
  // QA hook (scripts/story-pickup-qa.mjs): where the pickup sits in the current temple.
  (window as unknown as { __storySpot?: () => { x: number; z: number } | null }).__storySpot = () => {
    const w = useGame.getState().currentWorld;
    return w ? storyPickupSpot(w) : null;
  };
}

export function StoryPickup({ worldId }: { worldId: WorldId }) {
  const spin = useRef<THREE.Group>(null);
  const taken = useRef(false);
  const step = stepFor(worldId);
  const spot = storyPickupSpot(worldId);
  const got = useGame((s) => (s.quests?.[pickupKey(worldId)] ?? 0) > 0);
  useFrame(({ clock }) => {
    if (!step || !spot) return;
    if (spin.current) {
      spin.current.rotation.y = clock.elapsedTime * 1.4;
      spin.current.position.y = 1.25 + Math.sin(clock.elapsedTime * 2.2) * 0.12;
    }
    if (taken.current || got || live.roomWarp) return;
    if (Math.hypot(live.x - spot.x, live.z - spot.z) < 1.5) {
      taken.current = true;
      useGame.getState().setQuest(pickupKey(worldId), 1);
      sfx.secretFound();
      companion.tip = pickupLine(worldId);
    }
  });
  if (!step || !spot || got) return null;
  const color = KIND_COLOR[step.kind];
  const y = heightAt(spot.x, spot.z);
  return (
    <group position={[spot.x, y, spot.z]} name={`storyPickup-${worldId}-${KIND_LABEL[step.kind]}`}>
      <mesh position={[0, 0.16, 0]} receiveShadow>
        <cylinderGeometry args={[0.62, 0.78, 0.32, 10]} />
        <meshLambertMaterial color="#4a3a28" />
      </mesh>
      {/* tall soft beam so it can be spotted across the room */}
      <mesh position={[0, 4.2, 0]}>
        <cylinderGeometry args={[0.35, 0.55, 8, 12, 1, true]} />
        <meshBasicMaterial color={color} transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <group ref={spin} position={[0, 1.25, 0]}>
        <ItemArt kind={step.kind} color={color} />
      </group>
      <pointLight color={color} intensity={6} distance={9} position={[0, 1.6, 0]} />
    </group>
  );
}

function ItemArt({ kind, color }: { kind: RescueKind; color: string }) {
  const mat = <meshLambertMaterial color={color} emissive={color} emissiveIntensity={0.55} />;
  if (kind === "key")
    return (
      <group rotation={[0, 0, Math.PI / 2]} scale={1.15}>
        <mesh>
          <torusGeometry args={[0.2, 0.06, 8, 16]} />
          {mat}
        </mesh>
        <mesh position={[-0.52, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.05, 0.05, 0.7, 8]} />
          {mat}
        </mesh>
        <mesh position={[-0.76, -0.09, 0]}>
          <boxGeometry args={[0.1, 0.18, 0.08]} />
          {mat}
        </mesh>
        <mesh position={[-0.6, -0.09, 0]}>
          <boxGeometry args={[0.1, 0.14, 0.08]} />
          {mat}
        </mesh>
      </group>
    );
  if (kind === "tool")
    return (
      <group scale={1.15}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.12, 14]} />
          {mat}
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[Math.cos((i * Math.PI) / 3) * 0.36, Math.sin((i * Math.PI) / 3) * 0.36, 0]} rotation={[0, 0, (i * Math.PI) / 3]}>
            <boxGeometry args={[0.14, 0.12, 0.12]} />
            {mat}
          </mesh>
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.16, 10]} />
          <meshLambertMaterial color="#2b3a46" />
        </mesh>
      </group>
    );
  // clue: a rolled note with a ribbon
  return (
    <group rotation={[0, 0, Math.PI / 2]} scale={1.15}>
      <mesh>
        <cylinderGeometry args={[0.13, 0.13, 0.6, 12]} />
        {mat}
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.145, 0.145, 0.08, 12]} />
        <meshLambertMaterial color="#c0392b" />
      </mesh>
    </group>
  );
}
