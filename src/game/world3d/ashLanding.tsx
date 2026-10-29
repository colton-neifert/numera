// Brief 20 phase 5: where the Waystone shaft drops you in the Cinder Pit (room 0, the temple's start spot). A soft
// heap of grey ash with a few ember specks, under a thin shaft of daylight from far above. The landing is soft
// (a puff, a thud and a small shake; no damage). Shown once the shaft is open (wayMet 2+ or Fire cleared).
// iPad: a few meshes, vertex-free basic/lambert materials, no real-time lights.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { useGame } from "../store";
import { live } from "./live";
import { lamb } from "./mats";
import { StaticMerge } from "./staticMerge";
import { rockGeo } from "./rockMat";

export const ASH_AT = { x: 0, z: 16.2 };
/** Set by the spawn when he arrives from the shaft; the next touch-down plays the soft landing. */
export const ashFall = { on: false };

/** Height of the ash mound at a local spot: a soft, lumpy, slumped heap (not a dome). */
function heapH(x: number, z: number) {
  const a = Math.atan2(z, x);
  const r = Math.hypot(x / 1.9, z / 1.6) * (1 + Math.sin(a * 3 + 0.7) * 0.08 + Math.sin(a * 5 - 1.1) * 0.05);
  if (r >= 1) return 0;
  const k = 1 - r * r;
  return 0.34 * k * k + Math.max(0, 0.12 * (1 - Math.hypot(x - 0.55, z + 0.3) / 0.9));
}
function heapGeo() {
  // a fine ring grid so the lumps show
  const rings = new THREE.RingGeometry(0.02, 2.2, 40, 8);
  rings.rotateX(-Math.PI / 2);
  const p = rings.getAttribute("position") as THREE.BufferAttribute;
  const col: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const h = heapH(x, z) + Math.sin(x * 4.1 + z * 2.3) * 0.012;
    p.setY(i, h - 0.02);
    const n = Math.sin(x * 5.3) * Math.cos(z * 4.7) * 0.04;
    c.setRGB(0.36 + n, 0.33 + n, 0.31 + n).lerp(new THREE.Color(0.24, 0.2, 0.18), Math.max(0, 1 - h * 6));
    col.push(c.r, c.g, c.b);
  }
  rings.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  rings.computeVertexNormals();
  return rings;
}

export function AshLanding() {
  const heap = useMemo(heapGeo, []);
  const shown = useGame((s) => (s.quests?.wayMet ?? 0) >= 2 || s.worldsCleared.includes("crater"));
  const beam = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (beam.current) beam.current.opacity = 0.1 + Math.sin(clock.elapsedTime * 0.7) * 0.025;
    if (ashFall.on && live.grounded && !live.roomWarp) {
      ashFall.on = false;
      sfx.thud();
      live.trauma = Math.min(1, live.trauma + 0.3);
      live.landSquash = 1;
    }
  });
  if (!shown) return null;
  return (
    <group position={[ASH_AT.x, 0, ASH_AT.z]}>
      <StaticMerge>
        <mesh geometry={heap} receiveShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
        {[[-1.1, 0.4], [1.3, 0.7], [-0.6, -1.0], [1.5, -0.6]].map(([x, z], i) => (
          <mesh key={i} geometry={rockGeo(0.22, i)} position={[x!, 0.06, z!]} scale={[1, 0.6, 1]}>
            {lamb("#3a3430", { kind: "stone" })}
          </mesh>
        ))}
      </StaticMerge>
      {[[-0.7, 0.3], [0.4, 0.8], [0.9, -0.5], [-0.3, -0.7], [1.4, 0.1]].map(([x, z], i) => (
        <mesh key={`e${i}`} position={[x!, 0.1 + heapH(x!, z!), z!]} rotation={[i, i * 2, 0]}>
          <tetrahedronGeometry args={[0.05, 0]} />
          <meshBasicMaterial color={i % 2 ? "#ff7a20" : "#ffb040"} />
        </mesh>
      ))}
      {/* the shaft of daylight from the hole far above */}
      <mesh position={[0, 11, 0]}>
        <cylinderGeometry args={[0.9, 1.7, 22, 16, 1, true]} />
        <meshBasicMaterial ref={beam} color="#fff2c0" transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}
