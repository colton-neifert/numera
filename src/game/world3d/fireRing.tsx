// Run 155 MAGIC: the Fire Ring burst: a ring of flame rushing outward from the hero, flickering tongues on its edge.
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { live } from "./live";
import { FIRE_RING, fireRingR } from "../skills";

export function FireRing() {
  const g = useRef<THREE.Group>(null);
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  const inner = useRef<THREE.MeshBasicMaterial>(null);
  const tongues = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const f = live.fireRing;
    if (!g.current) return;
    g.current.visible = Boolean(f);
    if (!f) return;
    const r = fireRingR() || FIRE_RING.r + 0.8;
    const fade = f.t > FIRE_RING.dur ? Math.max(0, 1 - (f.t - FIRE_RING.dur) / 0.35) : 1;
    g.current.position.set(f.x, f.y + 0.6, f.z);
    g.current.scale.set(r, 1, r);
    if (ring.current) ring.current.opacity = 0.9 * fade;
    if (inner.current) inner.current.opacity = 0.35 * fade * (1 - f.t / (FIRE_RING.dur + 0.35));
    if (tongues.current) {
      const t = clock.elapsedTime;
      tongues.current.children.forEach((c, k) => {
        c.scale.set(1 / r, 0.6 + Math.abs(Math.sin(t * 17 + k * 2.3)) * 0.9 * fade, 1 / r);
      });
    }
  });
  return (
    <group ref={g} visible={false}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1, 0.09, 6, 48]} />
        <meshBasicMaterial ref={ring} color="#ff8a2a" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]}>
        <circleGeometry args={[1, 40]} />
        <meshBasicMaterial ref={inner} color="#ffb040" transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <group ref={tongues}>
        {Array.from({ length: 24 }, (_, k) => {
          const a = (k / 24) * Math.PI * 2;
          return (
            <mesh key={k} position={[Math.cos(a), 0.2, Math.sin(a)]}>
              <coneGeometry args={[0.22, 1.1, 5]} />
              <meshBasicMaterial color={k % 2 ? "#ffd04a" : "#ff6a1a"} transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}
