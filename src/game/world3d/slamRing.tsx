import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Run 427 JUMP_SLAM (Payton: jump, then the sword button, and he slashes the sword down into the ground with two
 * hands): the low shock ring that flashes out from the spot where the blade lands. A tiny fixed pool (a slam is
 * rare), one shared ring geometry, no allocation per frame. Dust comes from puffAt; this is only the ring.
 */
type Ring = { x: number; y: number; z: number; t: number };
const RING_N = 4;
const LIFE = 0.55;
const rings: Ring[] = [];
const ringGeo = new THREE.RingGeometry(0.84, 1, 44);

export function slamRingAt(x: number, y: number, z: number) {
  if (rings.length >= RING_N) rings.shift();
  rings.push({ x, y, z, t: 0 });
}

export function SlamRings() {
  const outer = useRef<(THREE.Mesh | null)[]>([]);
  const inner = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    for (const r of rings) r.t += dt;
    while (rings.length && rings[0]!.t > LIFE) rings.shift();
    for (let i = 0; i < RING_N; i++) {
      const o = outer.current[i];
      const n = inner.current[i];
      const r = rings[i];
      if (!o || !n) continue;
      if (!r) {
        o.visible = false;
        n.visible = false;
        continue;
      }
      const u = r.t / LIFE;
      const e = 1 - (1 - u) * (1 - u); // fast out, then settles
      o.visible = true;
      o.position.set(r.x, r.y, r.z);
      o.scale.setScalar(0.35 + e * 3.1);
      (o.material as THREE.MeshBasicMaterial).opacity = 0.75 * Math.pow(1 - u, 1.4);
      n.visible = true;
      n.position.set(r.x, r.y + 0.01, r.z);
      n.scale.setScalar(0.2 + e * 2.2);
      (n.material as THREE.MeshBasicMaterial).opacity = 0.5 * Math.pow(1 - u, 1.8);
    }
  });
  return (
    <group userData={{ noCull: true }}>
      {Array.from({ length: RING_N }, (_, i) => (
        <group key={i}>
          <mesh ref={(el) => { outer.current[i] = el; }} geometry={ringGeo} rotation={[-Math.PI / 2, 0, 0]} visible={false} frustumCulled={false} renderOrder={6} userData={{ noCamHit: true }}>
            <meshBasicMaterial color="#f1e6c8" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={(el) => { inner.current[i] = el; }} geometry={ringGeo} rotation={[-Math.PI / 2, 0, 0]} visible={false} frustumCulled={false} renderOrder={6} userData={{ noCamHit: true }}>
            <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
