import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { lamb } from "./mats";
import { heightAt, pondSurfaceY, pondU, WELL_AT, WELL_TWO } from "./field";
import { splashAt } from "./fx";
import { sfx } from "../audio";
import { OLD_GREEN_DRESS } from "./oakHill";

/**
 * Brief 11 world polish (Run 34b), all cheap: no lights, no shadows, a handful of meshes.
 * - Oakstead wells get a little timber roof, a crank and rope, and a dark water disc that glints.
 * - Anything thrown into a pond (rocks, arrows, seeds, bombs; pots in breakables.tsx) splashes and
 *   leaves a ripple ring where it went in.
 */
export function TownPolish() {
  return (
    <group>
      {/* Run 471 OAK_HILL: the old green's wells went with the town (oakHillArt has the hill's well). */}
      {OLD_GREEN_DRESS ? <WellRoof x={WELL_AT.x} z={WELL_AT.z} /> : null}
      {OLD_GREEN_DRESS ? <WellRoof x={WELL_TWO.x} z={WELL_TWO.z} /> : null}
      <WaterHits />
    </group>
  );
}

function WellRoof({ x, z }: { x: number; z: number }) {
  const y = useMemo(() => heightAt(x, z), [x, z]);
  const glint = useRef<THREE.MeshLambertMaterial>(null);
  const crank = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (glint.current) glint.current.emissiveIntensity = (live.night ? 0.05 : 0.12) + Math.max(0, Math.sin(t * 1.3 + x)) * 0.12;
    if (crank.current) crank.current.rotation.x = Math.sin(t * 0.4 + z) * 0.08;
  });
  const wood = lamb("#6a4a2a", { kind: "wood" });
  const roof = lamb("#7a3a26");
  return (
    <group position={[x, y, z]}>
      {[-0.78, 0.78].map((px) => (
        <mesh key={px} position={[px, 1.0, 0]}>
          <boxGeometry args={[0.12, 1.9, 0.12]} />
          {wood}
        </mesh>
      ))}
      {/* Gabled roof: two tilted planks. */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 2.08, s * 0.36]} rotation={[s * 0.62, 0, 0]}>
          <boxGeometry args={[2.0, 0.06, 0.9]} />
          {roof}
        </mesh>
      ))}
      {/* Axle and crank with a rope down to the water. */}
      <group ref={crank} position={[0, 1.55, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.06, 0.06, 1.62, 6]} />
          {wood}
        </mesh>
        <mesh position={[0.9, -0.12, 0]}>
          <boxGeometry args={[0.05, 0.28, 0.05]} />
          {wood}
        </mesh>
      </group>
      <mesh position={[-0.2, 0.98, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 1.1, 4]} />
        <meshLambertMaterial color="#c8b48a" />
      </mesh>
      <mesh position={[0, 0.33, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.5, 12]} />
        <meshLambertMaterial ref={glint} color="#1c3a4a" emissive="#5a90b0" emissiveIntensity={0.12} />
      </mesh>
    </group>
  );
}

type Obj = { x: number; y: number; z: number };
const wet = new WeakSet<object>();
let lastSfx = 0;

/** Ripple + splash where a thrown thing meets pond water. */
export function waterEntry(x: number, z: number, heavy = false) {
  const sy = pondSurfaceY();
  splashAt(x, z, sy + 0.05, heavy);
  live.ripples.push({ x, y: sy + 0.03, z, t: 0 });
  if (live.ripples.length > 24) live.ripples.splice(0, live.ripples.length - 24);
  if (live.playT - lastSfx > 0.12) {
    lastSfx = live.playT;
    sfx.splash();
  }
  live.waterHitN = (live.waterHitN ?? 0) + 1;
}

function WaterHits() {
  useFrame(() => {
    if (live.house) return;
    const sy = pondSurfaceY();
    const check = (o: Obj, heavy: boolean) => {
      if (wet.has(o)) return;
      if (o.y > sy + 0.05) return;
      if (pondU(o.x, o.z) < 0.28) return;
      wet.add(o);
      waterEntry(o.x, o.z, heavy);
    };
    for (const t of live.throws) if (!t.broken) check(t, false);
    for (const a of live.arrows) check(a, false);
    for (const b of live.bombs) check(b, true);
  });
  return null;
}
