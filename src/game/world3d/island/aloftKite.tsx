/**
 * NUM-8 Phase 4: the Wind Kite held up over the hero's head when it comes out of the Wind Cliff workshop chest.
 * A small diamond kite in the same cloth colours as the glider (kiteGeo.ts), wooden cross spars and a ribbon tail.
 */
import { useMemo } from "react";
import * as THREE from "three";
import { CLOTH_CREAM, CLOTH_GOLD, CLOTH_NAVY, WOOD } from "../kiteGeo";

export function AloftKite() {
  const cloth = useMemo(() => {
    const top = [0, 0.55, 0];
    const left = [-0.36, 0.08, 0];
    const right = [0.36, 0.08, 0];
    const bot = [0, -0.45, 0];
    const mid = [0, 0.08, 0.04];
    const pos: number[] = [];
    const col: number[] = [];
    const c = new THREE.Color();
    const tri = (a: number[], b: number[], d: number[], hex: string) => {
      c.set(hex);
      pos.push(...a, ...b, ...d);
      for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
    };
    tri(top, left, mid, CLOTH_GOLD);
    tri(top, mid, right, CLOTH_NAVY);
    tri(left, bot, mid, CLOTH_NAVY);
    tri(mid, bot, right, CLOTH_GOLD);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group scale={1.25} rotation={[0.15, 0, 0]}>
      <mesh geometry={cloth}>
        <meshLambertMaterial vertexColors side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.05, 0.03]}>
        <cylinderGeometry args={[0.014, 0.014, 1.0, 6]} />
        <meshLambertMaterial color={WOOD} />
      </mesh>
      <mesh position={[0, 0.08, 0.035]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.72, 6]} />
        <meshLambertMaterial color={WOOD} />
      </mesh>
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[Math.sin(k * 1.7) * 0.05, -0.55 - k * 0.12, 0]} rotation={[0, 0, 0.5 * (k % 2 ? 1 : -1)]}>
          <boxGeometry args={[0.1, 0.04, 0.01]} />
          <meshLambertMaterial color={k % 2 ? CLOTH_CREAM : "#b8452e"} />
        </mesh>
      ))}
    </group>
  );
}
