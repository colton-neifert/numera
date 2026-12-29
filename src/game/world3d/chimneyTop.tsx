
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const MOUTH = 0.38;
const PUFFS = 5;
let shared: ReturnType<typeof makeArt> | null = null;

function makeArt() {
  // Outer wall rises from the cap, rolls over the lip, and returns to the inner wall.
  const outer: THREE.Vector2[] = [
    new THREE.Vector2(0.17, 0),
    new THREE.Vector2(0.17, 0.045),
    new THREE.Vector2(0.15, 0.07),
    new THREE.Vector2(0.125, 0.32),
  ];
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI;
    outer.push(new THREE.Vector2(0.125 + Math.cos(a) * 0.043, 0.337 + Math.sin(a) * 0.043));
  }
  outer.push(new THREE.Vector2(0.082, 0.337));
  const inner = [
    new THREE.Vector2(0.082, 0.337),
    new THREE.Vector2(0.087, 0.25),
    new THREE.Vector2(0.115, 0.025),
    new THREE.Vector2(0, 0.025),
  ];
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.3, "rgba(255,255,255,0.65)");
  grd.addColorStop(0.65, "rgba(255,255,255,0.22)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Shared opacity steps let every house fade its puffs independently without per-house materials.
  const smoke = Array.from({ length: 16 }, (_, i) => new THREE.SpriteMaterial({
    map: tex,
    color: "#d8d0c5",
    transparent: true,
    opacity: (i / 15) * 0.72,
    depthWrite: false,
    fog: true,
  }));
  return {
    outer: new THREE.LatheGeometry(outer, 20),
    inner: new THREE.LatheGeometry(inner, 20),
    clay: new THREE.MeshStandardMaterial({ color: "#b56843", roughness: 0.9 }),
    dark: new THREE.MeshStandardMaterial({ color: "#211b18", roughness: 1 }),
    smoke,
  };
}

export function ChimneyTop({ position, seed = 0 }: { position: [number, number, number]; seed?: number }) {
  const art = (shared ??= makeArt());
  const puffs = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed * 0.37;
    for (let i = 0; i < PUFFS; i++) {
      const p = puffs.current[i];
      if (!p) continue;
      const u = (((t * 0.18 + i / PUFFS) % 1) + 1) % 1;
      const drift = u * u;
      p.position.set(
        u * 0.65 + Math.sin(t * 0.55 + i * 1.3) * 0.12 * drift,
        MOUTH + u * 2.15,
        u * 0.16 + Math.cos(t * 0.45 + i) * 0.08 * drift,
      );
      p.scale.setScalar(0.14 + Math.pow(u, 0.75) * 1.05);
      const fadeIn = Math.min(1, 0.35 + u * 8);
      const alpha = fadeIn * Math.pow(1 - u, 1.25);
      p.material = art.smoke[Math.round(alpha * 15)]!;
    }
  });
  return (
    <group position={position} name="chimney-top" userData={{ live: true }} dispose={null}>
      <mesh name="chimney-pot" geometry={art.outer} material={art.clay} castShadow />
      <mesh name="chimney-inside" geometry={art.inner} material={art.dark} />
      {Array.from({ length: PUFFS }, (_, i) => (
        <sprite key={i} name="chimney-smoke" ref={(el) => { puffs.current[i] = el; }} material={art.smoke[0]} position={[0, MOUTH, 0]} scale={0.14} />
      ))}
    </group>
  );
}
