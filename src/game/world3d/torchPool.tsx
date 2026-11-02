import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";

/**
 * Brief 11 (Run 34c): torch pools. A dark dungeon was ~45-85% near-black; each wall torch now throws a warm
 * pool of light on the floor in front of it and has a soft halo around the flame. Both are additive, unlit
 * textured quads (no real lights, no shadows), so they cost almost nothing on low graphics and keep the
 * gloom between torches.
 */
let tex: THREE.Texture | null = null;
export function glowTex() {
  if (tex) return tex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.35, "rgba(255,255,255,0.55)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  tex = new THREE.CanvasTexture(c);
  return tex;
}

/** Place inside a torch group at (wx, wy, wz) world. `inward` is the unit x toward the room's middle. */
export function TorchPool({ wx, wy, wz, inward, color = "#ffa860", r = 3.4, strength = 0.5 }: { wx: number; wy: number; wz: number; inward: number; color?: string; r?: number; strength?: number }) {
  const pool = useRef<THREE.MeshBasicMaterial>(null);
  const halo = useRef<THREE.SpriteMaterial>(null);
  const px = inward * 1.3;
  const floor = heightAt(wx + px, wz) - wy + 0.04;
  useFrame(({ clock }) => {
    const f = 0.92 + Math.sin(clock.elapsedTime * 7.3 + wx * 1.7 + wz) * 0.05 + Math.sin(clock.elapsedTime * 13.1 + wz) * 0.03;
    if (pool.current) pool.current.opacity = strength * f;
    if (halo.current) halo.current.opacity = 0.42 * f;
  });
  return (
    <>
      <mesh position={[px, floor, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <planeGeometry args={[r * 2, r * 2]} />
        <meshBasicMaterial ref={pool} map={glowTex()} color={color} transparent opacity={strength} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <sprite position={[0, 0.45, 0]} scale={[1.5, 1.5, 1]} renderOrder={4}>
        <spriteMaterial ref={halo} map={glowTex()} color={color} transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </>
  );
}
