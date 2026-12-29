// Run 154 FIELD2: small landmarks to ride to in the bigger Oakstead Field (the castle stays the only building): a
// lookout cairn and banner on the high plateau, standing stones in the west hollow, hay bales by the paddock, a
// signpost at the path fork. A few dozen low-poly meshes, drawn only while you are in the field.
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { CASTLE_FIELD, FIELD_HOLLOWS, FIELD_PLATEAU, castleFieldD, heightAt } from "./field";
import { live } from "./live";

const STONE = new THREE.MeshStandardMaterial({ color: "#9a968a", flatShading: true });
const WOOD = new THREE.MeshStandardMaterial({ color: "#7a5a3a", flatShading: true });
const HAY = new THREE.MeshStandardMaterial({ color: "#d8b860", flatShading: true });
const CLOTH = new THREE.MeshStandardMaterial({ color: "#3d6ea8", flatShading: true, side: THREE.DoubleSide });

function At({ x, z, children, yaw = 0 }: { x: number; z: number; children: React.ReactNode; yaw?: number }) {
  return (
    <group position={[x, heightAt(x, z), z]} rotation={[0, yaw, 0]}>
      {children}
    </group>
  );
}

function Lookout() {
  const flag = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (flag.current) flag.current.rotation.y = Math.sin(clock.elapsedTime * 1.3) * 0.25;
  });
  const P = FIELD_PLATEAU;
  return (
    <At x={P.x} z={P.z}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, 0.5 + i * 0.85, 0]} rotation={[0, i * 0.7, 0]} material={STONE} castShadow>
          <dodecahedronGeometry args={[1.5 - i * 0.28, 0]} />
        </mesh>
      ))}
      <mesh position={[0, 5.5, 0]} material={WOOD}>
        <cylinderGeometry args={[0.09, 0.09, 6, 6]} />
      </mesh>
      <mesh ref={flag} position={[0, 7.6, 0]} material={CLOTH}>
        <planeGeometry args={[2.2, 1.2]} />
      </mesh>
    </At>
  );
}

function Stones() {
  const H = FIELD_HOLLOWS[0]!;
  return (
    <>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        const x = H.x + Math.cos(a) * 9;
        const z = H.z + Math.sin(a) * 9;
        return (
          <At key={i} x={x} z={z} yaw={a}>
            <mesh position={[0, 1.3, 0]} material={STONE} castShadow>
              <boxGeometry args={[1.1, 2.8 + (i % 3) * 0.5, 0.7]} />
            </mesh>
          </At>
        );
      })}
    </>
  );
}

function Hay() {
  return (
    <>
      {[[-64, 60], [-62, 63], [-63.5, 61.5]].map(([x, z], i) => (
        <At key={i} x={x!} z={z!}>
          <mesh position={[0, i === 2 ? 1.75 : 0.6, 0]} rotation={[0, 0, Math.PI / 2]} material={HAY} castShadow>
            <cylinderGeometry args={[0.6, 0.6, 1.3, 10]} />
          </mesh>
        </At>
      ))}
    </>
  );
}

function Sign() {
  return (
    <At x={6} z={128}>
      <mesh position={[0, 1.2, 0]} material={WOOD}>
        <cylinderGeometry args={[0.08, 0.08, 2.4, 6]} />
      </mesh>
      {[[-0.6, 0.5], [0.7, -0.4]].map(([yaw, dy], i) => (
        <mesh key={i} position={[0, 2.0 + dy! * 0.4, 0]} rotation={[0, yaw!, 0]} material={WOOD}>
          <boxGeometry args={[1.4, 0.26, 0.06]} />
        </mesh>
      ))}
    </At>
  );
}

export function FieldSpots() {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = castleFieldD(live.x, live.z) < CASTLE_FIELD.r + 60; // Run 425: open field, seen from farther
  });
  return (
    <group ref={g}>
      <Lookout />
      <Stones />
      <Hay />
      <Sign />
    </group>
  );
}

/** NUM-205: Solid collision for Oakstead Field spots (Lookout cairn, 7 standing stones, hay bales, signpost). */
const FIELD_SPOT_HAY: readonly [number, number][] = [[-64, 60], [-62, 63]];
const FIELD_SPOT_SIGN = { x: 6, z: 128 } as const;

export function collideFieldSpots(nx: number, nz: number, py?: number): { x: number; z: number } | null {
  if (castleFieldD(nx, nz) > CASTLE_FIELD.r + 30) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  const cyl = (cx: number, cz: number, r: number, h: number) => {
    const dx = x - cx;
    const dz = z - cz;
    if (Math.abs(dx) > r || Math.abs(dz) > r) return;
    if (py !== undefined && py >= heightAt(cx, cz) + h - 0.15) return;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      const d = Math.sqrt(d2);
      x = cx + (d > 1e-4 ? (dx / d) * r : r);
      z = cz + (d > 1e-4 ? (dz / d) * r : 0);
      hit = true;
    }
  };
  cyl(FIELD_PLATEAU.x, FIELD_PLATEAU.z, 1.85, 3.6);
  const H = FIELD_HOLLOWS[0]!;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    cyl(H.x + Math.cos(a) * 9, H.z + Math.sin(a) * 9, 0.9, 2.8 + (i % 3) * 0.5);
  }
  for (const [hx, hz] of FIELD_SPOT_HAY) cyl(hx, hz, 1.0, 1.3);
  cyl(FIELD_SPOT_SIGN.x, FIELD_SPOT_SIGN.z, 0.42, 2.4);
  return hit ? { x, z } : null;
}
