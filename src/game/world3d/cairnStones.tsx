// Run 331 CAIRN_STONES: one shared stacked-stone look for the little cairns. Irregular flat river stones (the shared
// rockGeo squashed and turned, each a different outline and shade), never balls and never boxes.
import { rockGeo } from "./rockMat";

export type CairnStone = { r: number; v: number; sx: number; sy: number; sz: number; yaw: number; tilt: number; color: string };

/** Bottom to top: broad and low at the base, smaller and thinner going up. */
export const CAIRN_STONES: CairnStone[] = [
  { r: 0.3, v: 1, sx: 1.25, sy: 0.4, sz: 1.0, yaw: 0.4, tilt: 0.04, color: "#7d7467" },
  { r: 0.24, v: 3, sx: 1.2, sy: 0.38, sz: 0.95, yaw: 2.1, tilt: -0.05, color: "#8e8576" },
  { r: 0.18, v: 4, sx: 1.15, sy: 0.4, sz: 0.9, yaw: 4.0, tilt: 0.06, color: "#6f675c" },
  { r: 0.12, v: 0, sx: 1.1, sy: 0.42, sz: 0.85, yaw: 5.2, tilt: -0.07, color: "#968c7b" },
];

/** A stack of those stones at the group origin (ground level). */
export function CairnStack({ count = 4, scale = 1 }: { count?: number; scale?: number }) {
  let y = 0;
  return (
    <group scale={scale}>
      {CAIRN_STONES.slice(0, count).map((s, i) => {
        const h = s.r * s.sy;
        const py = y + h * 0.85;
        y += h * 1.7;
        return (
          <mesh key={i} geometry={rockGeo(s.r, s.v)} position={[(i % 2 ? 0.03 : -0.03) * (i + 1), py, 0]} rotation={[s.tilt, s.yaw, -s.tilt]} scale={[s.sx, s.sy, s.sz]}>
            <meshLambertMaterial color={s.color} />
          </mesh>
        );
      })}
    </group>
  );
}
