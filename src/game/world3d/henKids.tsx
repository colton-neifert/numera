/**
 * Run 555 (NUM-95 part 2, Kal): playful Oakstead kids chase the yard hens, and the hens run from them
 * (henBrain henChasers). They go home at night like everyone else.
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { KidRig } from "./kidRig";
import { henChasers } from "./henBrain";
import { makeKidChaser, stepKidChaser } from "./num95a2Rules";

type Solid = (x: number, z: number) => { x: number; z: number } | null;

function ChaserKid({ x, z, seed, slot, look, solid }: { x: number; z: number; seed: number; slot: number; look: { tunic: string; hair: string; hairStyle?: "messy" | "pigtails"; longHair?: boolean }; solid: Solid }) {
  const g = useRef<THREE.Group>(null);
  const k = useRef(makeKidChaser(x, z, seed));
  const run = useRef(false);
  useFrame((_, dt0) => {
    const grp = g.current;
    if (!grp) return;
    const away = Boolean(live.house) || Boolean(live.night);
    grp.visible = !away;
    if (away) {
      henChasers[slot] = { x: 1e6, z: 1e6, speed: 0 };
      return;
    }
    const dt = Math.min(dt0, 0.1);
    const hens: { x: number; z: number }[] = [];
    for (const id in live.chickens) {
      if (live.carry === "cucco" && live.carryId === id) continue; // not the one over the hero's head
      const c = live.chickens[id]!;
      if (Math.hypot(c.x - k.current.homeX, c.z - k.current.homeZ) < 12) hens.push({ x: c.x, z: c.z });
    }
    const K = k.current;
    stepKidChaser(K, dt, hens);
    const p = solid(K.x, K.z);
    if (p) {
      K.x = p.x;
      K.z = p.z;
    }
    run.current = K.speed > 0.4;
    henChasers[slot] = { x: K.x, z: K.z, speed: K.speed };
    grp.position.set(K.x, heightAt(K.x, K.z), K.z);
    grp.rotation.y = K.yaw;
  });
  return (
    <group ref={g} name="henChaserKid">
      <KidRig look={{ ...look, eyes: "#3a2a1a" }} walking={() => run.current} />
    </group>
  );
}

export function HenKids({ yards, solid }: { yards: { x: number; z: number }[]; solid: Solid }) {
  const looks = [
    { tunic: "#c0603a", hair: "#5c3a22", hairStyle: "messy" as const },
    { tunic: "#4a7a3a", hair: "#2a1c12", hairStyle: "pigtails" as const, longHair: true },
  ];
  return (
    <group>
      {yards.slice(0, 2).map((y, i) => (
        <ChaserKid key={i} x={y.x + 1.2} z={y.z + 4.2} seed={17 + i * 31} slot={i} look={looks[i]!} solid={solid} />
      ))}
    </group>
  );
}
