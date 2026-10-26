import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sfx } from "../audio";

/**
 * Run 154 OOT_CHESTS: a reward chest appearing (OoT style). Three motes of light circle the spot, spiralling in and
 * up, a ring of light opens on the ground, and at the flash the chest grows into being. Plays once, on mount, when
 * `play` is set (a chest already there when you load in just stands there).
 */
const DUR = 1.9;
const POP = 1.25;
export function ChestAppear({ x, y, z, play, children }: { x: number; y: number; z: number; play: boolean; children: ReactNode }) {
  const t = useRef(play ? 0 : DUR + 1);
  const motes = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const flash = useRef<THREE.Mesh>(null);
  const body = useRef<THREE.Group>(null);
  const chimed = useRef(!play);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    const u = t.current;
    const live = u < DUR + 0.6;
    if (!chimed.current && u > 0.05) {
      chimed.current = true;
      try {
        sfx.secretFound();
      } catch {
        /* sound never blocks */
      }
    }
    if (motes.current) {
      motes.current.visible = live && u < POP + 0.15;
      motes.current.children.forEach((m, i) => {
        const k = Math.min(1, u / POP);
        const a = u * 7.5 + (i * Math.PI * 2) / 3;
        const r = 1.6 * (1 - k) + 0.15;
        m.position.set(Math.cos(a) * r, 0.25 + k * 1.1 + Math.sin(u * 5 + i) * 0.08, Math.sin(a) * r);
        m.scale.setScalar(0.7 + k * 0.6);
      });
    }
    if (ring.current) {
      ring.current.visible = live;
      const k = Math.min(1, u / 0.6);
      ring.current.scale.setScalar(0.4 + k * 1.1);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * k * Math.max(0, 1 - Math.max(0, u - POP) / 0.8);
    }
    if (flash.current) {
      const f = Math.max(0, 1 - Math.abs(u - POP) / 0.22);
      flash.current.visible = f > 0.01;
      flash.current.scale.setScalar(0.4 + f * 1.4);
      (flash.current.material as THREE.MeshBasicMaterial).opacity = f * 0.8;
    }
    if (body.current) {
      const k = Math.max(0, Math.min(1, (u - POP + 0.12) / 0.4));
      const s = u > DUR ? 1 : k * k * (3 - 2 * k) * (1 + 0.12 * Math.sin(k * Math.PI));
      body.current.scale.setScalar(Math.max(0.001, s));
      body.current.visible = s > 0.01;
    }
  });
  return (
    <group>
      <group position={[x, y, z]}>
        <group ref={motes} visible={false}>
          {[0, 1, 2].map((i) => (
            <mesh key={i}>
              <sphereGeometry args={[0.09, 8, 6]} />
              <meshBasicMaterial color="#fff2c0" transparent opacity={0.95} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
            </mesh>
          ))}
        </group>
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, 0]} visible={false}>
          <ringGeometry args={[0.85, 1.05, 40]} />
          <meshBasicMaterial color="#ffe9a0" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={flash} position={[0, 0.5, 0]} visible={false}>
          <sphereGeometry args={[0.6, 12, 8]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      {/* The chest scales about its own base. */}
      <group position={[x, y, z]}>
        <group ref={body}>
          <group position={[-x, -y, -z]}>{children}</group>
        </group>
      </group>
    </group>
  );
}
