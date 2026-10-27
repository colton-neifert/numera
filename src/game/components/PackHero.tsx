// Run 156 BACKPACK (Payton: the hero stands in the pack in his current clothes; swipe on him to spin him round;
// eating shows him holding the food with the hearts filling under him). A small canvas of its own; it only reads
// game state, never writes it.
import { useRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { N64Hero } from "../world3d/actors";

export const packSpin = { yaw: 0, vel: 0.35, drag: false };

function Turn({ children }: { children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!packSpin.drag) {
      packSpin.yaw += packSpin.vel * dt;
      packSpin.vel += (0.35 - packSpin.vel) * Math.min(1, dt * 1.5);
    }
    if (ref.current) ref.current.rotation.y = packSpin.yaw;
  });
  return <group ref={ref}>{children}</group>;
}
function Aim() {
  const { camera } = useThree();
  useFrame(() => camera.lookAt(0, 1.0, 0));
  return null;
}

export function PackHero() {
  const last = useRef({ x: 0, t: 0 });
  return (
    <div
      className="relative h-full w-full touch-none select-none"
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        packSpin.drag = true;
        last.current = { x: e.clientX, t: performance.now() };
      }}
      onPointerMove={(e) => {
        if (!packSpin.drag) return;
        const dx = e.clientX - last.current.x;
        const now = performance.now();
        const dt = Math.max(1, now - last.current.t) / 1000;
        packSpin.yaw += dx * 0.012;
        packSpin.vel = Math.max(-8, Math.min(8, (dx * 0.012) / dt));
        last.current = { x: e.clientX, t: now };
      }}
      onPointerUp={() => {
        packSpin.drag = false;
      }}
      onPointerCancel={() => {
        packSpin.drag = false;
      }}
      aria-label="Your hero. Swipe to spin him around."
    >
      <Canvas camera={{ position: [0, 1.25, -4.6], fov: 30, near: 0.1, far: 30 }} dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={0.7} />
        <hemisphereLight args={["#d7e6f2", "#6a5a40", 0.8]} />
        <directionalLight position={[-3, 8, -5]} intensity={2.2} color="#fff4d8" />
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.1, 24]} />
          <meshLambertMaterial color="#3a2a1a" transparent opacity={0.7} />
        </mesh>
        <Aim />
        <Turn>
          <N64Hero />
        </Turn>
      </Canvas>
    </div>
  );
}
