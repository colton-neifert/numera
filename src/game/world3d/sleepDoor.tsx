import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { useMemo } from "react";
import { KEEP_Z, heightAt } from "./field";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { StaticMerge } from "./staticMerge";
import { pushAabb } from "./house";

/**
 * Run 471 NO_CASTLE (Payton t1387u: "take away the castle, it has nothing to do with the game"). Where the castle
 * stood there is now only a rocky knoll on the hill with a plain old stone door in its north face. The door is the
 * keep-hall house door (same spot the castle door used: x 0, z KEEP_Z + 8.4, entered from the north), so the jewel
 * altar room and saves are unchanged. Solid: one box round the knoll (collideSleepDoor, via collideKeep).
 */
const HALL_D = 16.8;
export const SLEEP_DOOR = { x: 0, z: KEEP_Z + HALL_D / 2 };
const KNOLL = { cx: 0, cz: KEEP_Z - 0.6, hx: 9.6, hz: 8.4 };

export function collideSleepDoor(nx: number, nz: number): { x: number; z: number } | null {
  return pushAabb(nx, nz, KNOLL.cx, KNOLL.cz, KNOLL.hx, KNOLL.hz, 0.3);
}

function h(i: number, k: number) {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function SleepDoor() {
  const y = heightAt(SLEEP_DOOR.x, SLEEP_DOOR.z - 1);
  const rocks = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; r: number; v: number }[] = [];
    // The knoll: big boulders heaped round a centre, tallest at the back, a gap left at the door.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + h(i, 1) * 0.3;
      const rr = 5.4 + h(i, 2) * 2.4;
      const x = Math.cos(a) * rr * 1.05;
      const z = Math.sin(a) * rr * 0.86 - 0.6;
      if (z > 4.6 && Math.abs(x) < 2.6) continue;
      const s = 2.6 + h(i, 3) * 1.8;
      out.push({ p: [x, -0.6 + h(i, 4) * 0.8, KEEP_Z + z], s: [s * 1.15, s * (0.9 + h(i, 5) * 0.5), s], r: h(i, 6) * 6, v: i % 6 });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      out.push({ p: [Math.cos(a) * 2.6, 2.4 + h(i, 7) * 1.6, KEEP_Z - 1.4 + Math.sin(a) * 2.2], s: [3.6, 3.2 + h(i, 8) * 1.6, 3.4], r: h(i, 9) * 6, v: (i + 2) % 6 });
    }
    return out;
  }, []);
  const rockMat = fieldRockMaterial("#857d72");
  const dz = SLEEP_DOOR.z - 0.35;
  return (
    <group position={[0, y, 0]}>
      <StaticMerge>
        {rocks.map((r, i) => (
          <mesh key={i} geometry={rockGeo(1, r.v)} material={rockMat} position={r.p} scale={r.s} rotation={[0, r.r, 0]} castShadow receiveShadow />
        ))}
        {/* Stone frame: two posts and a lintel, plain and old. */}
        {[-1.55, 1.55].map((x) => (
          <mesh key={x} position={[x, 1.45, dz]} castShadow>
            <boxGeometry args={[0.7, 2.9, 0.9]} />
            <meshLambertMaterial color="#9a958c" />
          </mesh>
        ))}
        <mesh position={[0, 3.1, dz]} castShadow>
          <boxGeometry args={[4.0, 0.62, 1.0]} />
          <meshLambertMaterial color="#a39d92" />
        </mesh>
        <mesh position={[0, 0.06, dz + 0.9]} receiveShadow>
          <boxGeometry args={[3.4, 0.16, 1.6]} />
          <meshLambertMaterial color="#8d887e" />
        </mesh>
        {/* The door itself: dark old planks with iron bands. */}
        <mesh position={[0, 1.4, dz - 0.25]}>
          <boxGeometry args={[2.4, 2.8, 0.2]} />
          <meshLambertMaterial color="#4a3424" />
        </mesh>
        {[0.6, 2.1].map((yy) => (
          <mesh key={yy} position={[0, yy, dz - 0.13]}>
            <boxGeometry args={[2.42, 0.14, 0.05]} />
            <meshLambertMaterial color="#3a3a3e" />
          </mesh>
        ))}
        <mesh position={[0, 0, dz - 1.6]}>
          <boxGeometry args={[3.2, 3.4, 2.6]} />
          <meshLambertMaterial color="#6f685e" />
        </mesh>
      </StaticMerge>
      <KeepDoorShroud dz={dz} />
    </group>
  );
}

/** Run 553 NUM-90: Moody mist veil & seal on the northern stone door until the three jewels awaken it. */
function KeepDoorShroud({ dz }: { dz: number }) {
  const gemsPlaced = useGame((s) => s.gemsPlaced);
  const unlocked = Object.values(gemsPlaced ?? {}).filter(Boolean).length >= 3;
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ring.current) ring.current.rotation.z = clock.elapsedTime * 0.3;
  });
  if (unlocked) return null;
  return (
    <group name="keepDoorShroud">
      <mesh position={[0, 3.6, KEEP_Z - 0.6]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[8.8, 2.4, 8, 20]} />
        <meshBasicMaterial color="#1f1a2c" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <mesh ref={ring} position={[0, 1.55, dz + 0.16]}>
        <ringGeometry args={[0.95, 1.25, 24]} />
        <meshBasicMaterial color="#7a44d4" transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
