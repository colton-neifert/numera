import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { climbRects, climbVersion } from "./ledgeClimb";
import { lamb } from "./mats";

/**
 * Run 175 LEDGE_CLIMB: carved stone for every registered climb ledge that asks to be shown (show: true).
 * Rounded, bevelled plinths with a top lip and a cut band, not plain boxes.
 */
function roundRect(w: number, d: number, r: number) {
  const s = new THREE.Shape();
  const x0 = -w / 2, z0 = -d / 2;
  s.moveTo(x0 + r, z0);
  s.lineTo(x0 + w - r, z0);
  s.quadraticCurveTo(x0 + w, z0, x0 + w, z0 + r);
  s.lineTo(x0 + w, z0 + d - r);
  s.quadraticCurveTo(x0 + w, z0 + d, x0 + w - r, z0 + d);
  s.lineTo(x0 + r, z0 + d);
  s.quadraticCurveTo(x0, z0 + d, x0, z0 + d - r);
  s.lineTo(x0, z0 + r);
  s.quadraticCurveTo(x0, z0, x0 + r, z0);
  return s;
}
export function slab(w: number, d: number, h: number, bevel: number) {
  const g = new THREE.ExtrudeGeometry(roundRect(Math.max(0.1, w - bevel * 2), Math.max(0.1, d - bevel * 2), 0.12), { depth: Math.max(0.01, h - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 3 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bevel, 0);
  return g;
}

function Ledge({ w, d, h }: { w: number; d: number; h: number }) {
  const parts = useMemo(() => {
    const body = slab(w, d, h, 0.06);
    const lip = slab(w + 0.12, d + 0.12, 0.16, 0.05);
    const band = slab(w + 0.05, d + 0.05, 0.1, 0.03);
    const foot = slab(w + 0.16, d + 0.16, 0.22, 0.06);
    return { body, lip, band, foot };
  }, [w, d, h]);
  return (
    <group>
      {/* Run 176 OOT_FEEL: warmer sandstone (was flat grey-tan #948a7a / #b0a692). */}
      <mesh geometry={parts.foot} receiveShadow>{lamb("#6a5540", { kind: "stone" })}</mesh>
      <mesh geometry={parts.body} castShadow receiveShadow>{lamb("#a08860", { kind: "stone" })}</mesh>
      {h > 0.9 ? <mesh geometry={parts.band} position={[0, h * 0.45, 0]}>{lamb("#6a5540", { kind: "stone" })}</mesh> : null}
      <mesh geometry={parts.lip} position={[0, h - 0.16, 0]} castShadow receiveShadow>{lamb("#c4a878", { kind: "stone" })}</mesh>
    </group>
  );
}

export function LedgeStones() {
  const [v, setV] = useState(climbVersion.n);
  const seen = useRef(climbVersion.n);
  useFrame(() => {
    if (climbVersion.n !== seen.current) {
      seen.current = climbVersion.n;
      setV(climbVersion.n);
    }
  });
  const list = useMemo(() => climbRects().filter((r) => r.show), [v]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      {list.map((r) => {
        const base = r.base ?? 0;
        return (
          <group key={r.id} position={[(r.x0 + r.x1) / 2, base - 0.25, (r.z0 + r.z1) / 2]}>
            <Ledge w={r.x1 - r.x0} d={r.z1 - r.z0} h={r.top - base + 0.25} />
          </group>
        );
      })}
    </group>
  );
}
