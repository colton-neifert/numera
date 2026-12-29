import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sfx } from "../audio";
import { live } from "./live";
import { dayCritterAmt } from "../nightCritters";
import { POND, VX, VZ, heightAt, vPull, mainPondDrained, inMainPondBasin } from "./field";

function lamb(color: string) {
  return <meshLambertMaterial color={color} />;
}

const FLIES = [
  { ...vPull(VX + 6, VZ - 4) },
  { ...vPull(VX - 8, VZ + 2) },
  { ...vPull(VX + 3, VZ + 9) },
];

/** A few things that notice you. Not a crowd. */
export function Moments() {
  const frog = useRef({ x: POND.x + POND.r * 0.72, z: POND.z + 2.2, hop: 0, gone: false });
  const frogG = useRef<THREE.Group>(null);
  const flies = useRef(FLIES.map((p) => ({ ...p, y: 1.4, flee: 0 })));
  const flyG = useRef<THREE.Group>(null);
  const glow = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    const f = frog.current;
    if (!f.gone) {
      const d = Math.hypot(live.x - f.x, live.z - f.z);
      if (d < 2.6 && f.hop <= 0) {
        f.hop = 0.01;
        sfx.splash();
      }
      if (f.hop > 0) {
        f.hop += dt;
        const tx = POND.x;
        const tz = POND.z;
        const dist = Math.hypot(tx - f.x, tz - f.z) || 1;
        f.x += ((tx - f.x) / dist) * dt * 6;
        f.z += ((tz - f.z) / dist) * dt * 6;
        if (f.hop > 0.7) f.gone = true;
      }
    }
    if (frogG.current) {
      const lift = f.gone ? -1 : f.hop > 0 ? Math.sin(Math.min(1, f.hop) * Math.PI) * 0.7 : 0;
      frogG.current.visible = !f.gone && !(mainPondDrained() && inMainPondBasin(f.x, f.z));
      frogG.current.position.set(f.x, heightAt(f.x, f.z) + 0.12 + lift, f.z);
    }

    if (flyG.current) {
      // NUM-121 (Kal): daytime butterflies fly off at dusk and stay away at night (the night glow bugs stay).
      flyG.current.visible = dayCritterAmt(live.dusk) > 0.01;
      flyG.current.position.y = (1 - dayCritterAmt(live.dusk)) * 5;
      flies.current.forEach((b, i) => {
        const d = Math.hypot(live.x - b.x, live.z - b.z);
        if (d < 2.4) b.flee = Math.min(1, b.flee + dt * 1.6);
        else b.flee = Math.max(0, b.flee - dt * 0.3);
        const a = live.playT * 1.4 + i;
        const wander = b.flee > 0.05 ? 0 : Math.sin(a) * 0.35;
        b.y = 1.3 + Math.sin(a * 2) * 0.25 + b.flee * 3.2;
        const child = flyG.current!.children[i] as THREE.Object3D | undefined;
        if (!child) return;
        child.position.set(b.x + wander, heightAt(b.x, b.z) + b.y, b.z + Math.cos(a) * (b.flee > 0.05 ? 0 : 0.3));
        child.visible = b.flee < 0.95;
      });
    }

    const night = live.dusk > 0.55;
    if (glow.current) {
      glow.current.visible = night;
      glow.current.children.forEach((c, i) => {
        const a = live.playT * 0.7 + i * 1.3;
        const x = VX - 4 + Math.cos(a) * (3 + i);
        const z = VZ + 6 + Math.sin(a * 0.8) * 3;
        c.position.set(x, heightAt(x, z) + 1.1 + Math.sin(a * 3) * 0.3, z);
      });
    }

  });
    }

  });

  return (
    <group>
      <group ref={frogG}>
        <mesh>
          <boxGeometry args={[0.28, 0.16, 0.34]} />
          {lamb("#3d7a32")}
        </mesh>
      </group>
      <group ref={flyG}>
        {/* NUM-121: daytime butterflies; hidden at night (see useFrame) */}
        {FLIES.map((_, i) => (
          <mesh key={i}>
            <boxGeometry args={[0.22, 0.04, 0.1]} />
            {lamb(i === 1 ? "#e6d27a" : "#d8e8f0")}
          </mesh>
        ))}
      </group>
      <group ref={glow} visible={false}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i}>
            <boxGeometry args={[0.08, 0.08, 0.08]} />
            <meshBasicMaterial color="#f4e7a0" />
          </mesh>
        ))}
      </group>
    </group>
  );
}
