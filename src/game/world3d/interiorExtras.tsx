// Run 360 HOUSE_LAYOUTS: each interior style adds its own furniture to the shared cottage set (north wall / NW corner, clear of the door).
import type { InteriorStyleId } from "./interiorStyle";
import { CandleHolder } from "./candleProps";

type P = { p: [number, number, number]; s: [number, number, number]; c: string; r?: number; round?: boolean };
function Bit({ p, s, c, r = 0, round }: P) {
  return (
    <mesh position={p} rotation={[0, r, 0]} castShadow receiveShadow>
      {round ? <cylinderGeometry args={[s[0], s[0], s[1], 12]} /> : <boxGeometry args={s} />}
      <meshStandardMaterial color={c} roughness={0.85} />
    </mesh>
  );
}
const RAW: Record<InteriorStyleId, P[]> = {
  // brick: wide hearth with a log stack and a settle bench
  brick: [
    { p: [-1.2, 0.5, -4.55], s: [1.8, 1, 0.6], c: "#6a3a2a" }, { p: [-1.2, 0.35, -4.24], s: [0.9, 0.55, 0.06], c: "#1a1210" },
    { p: [-3.2, 0.25, -4.5], s: [0.9, 0.5, 0.5], c: "#5a3d24" }, { p: [-3.2, 0.62, -4.5], s: [0.8, 0.24, 0.4], c: "#7a5632" },
  ],
  // drywall: Run 424 OLD_DAYS_LIGHT (Payton: olden-day feel): the modern sofa and side lamp are now a wooden settle
  // (plank seat, tall plank back, two side panels) with a candle on a small wooden side stand, and the low table.
  drywall: [
    { p: [-1.5, 0.39, -4.2], s: [2.0, 0.12, 0.8], c: "#7a5430" }, { p: [-1.5, 0.95, -4.55], s: [1.84, 1.1, 0.08], c: "#6a4828" },
    { p: [-2.46, 0.55, -4.2], s: [0.08, 1.1, 0.8], c: "#5a3a20" }, { p: [-0.54, 0.55, -4.2], s: [0.08, 1.1, 0.8], c: "#5a3a20" },
    { p: [-0.1, 0.36, -4.4], s: [0.42, 0.72, 0.42], c: "#6a4a28" },
    { p: [-1.5, 0.18, -2.9], s: [1.1, 0.36, 0.6], c: "#a88a62" },
  ],
  // wood: barrels, a crate stack and a spinning wheel
  wood: [
    { p: [-1.0, 0.45, -4.4], s: [0.42, 0.9, 0], c: "#6a4a28", round: true }, { p: [-1.9, 0.45, -4.5], s: [0.42, 0.9, 0], c: "#5a3d24", round: true },
    { p: [-3.0, 0.3, -4.4], s: [0.7, 0.6, 0.7], c: "#8a6a3a" }, { p: [-3.0, 0.88, -4.4], s: [0.55, 0.5, 0.55], c: "#7a5a30", r: 0.4 },
  ],
  // stone: weapon rack and a long bench
  stone: [
    { p: [-1.4, 1.3, -4.7], s: [1.8, 0.1, 0.12], c: "#4a3220" }, { p: [-1.4, 0.8, -4.7], s: [1.8, 0.1, 0.12], c: "#4a3220" },
    { p: [-2.1, 1.05, -4.62], s: [0.08, 1.2, 0.08], c: "#9a9a96" }, { p: [-0.9, 1.05, -4.62], s: [0.08, 1.2, 0.08], c: "#9a9a96" },
    { p: [-1.4, 0.25, -3.5], s: [1.8, 0.5, 0.45], c: "#6a5a48" },
  ],
  // whitewash: window seat with cushions and a plant stand
  whitewash: [
    { p: [-1.5, 0.28, -4.4], s: [2.2, 0.56, 0.7], c: "#c9b48a" }, { p: [-1.9, 0.62, -4.4], s: [0.6, 0.14, 0.5], c: "#4a7a98" }, { p: [-1.0, 0.62, -4.4], s: [0.6, 0.14, 0.5], c: "#c25a4a" },
    { p: [-3.2, 0.45, -4.3], s: [0.3, 0.9, 0.3], c: "#8a6a48" }, { p: [-3.2, 1.1, -4.3], s: [0.28, 0.4, 0.28], c: "#4a8a50", round: true },
  ],
  // timber: loom and a weaver's stool
  timber: [
    { p: [-1.6, 0.9, -4.4], s: [0.1, 1.8, 0.1], c: "#4a3018" }, { p: [-0.6, 0.9, -4.4], s: [0.1, 1.8, 0.1], c: "#4a3018" },
    { p: [-1.1, 1.75, -4.4], s: [1.2, 0.1, 0.12], c: "#4a3018" }, { p: [-1.1, 1.0, -4.42], s: [0.9, 1.2, 0.04], c: "#c8a24a" },
    { p: [-1.1, 0.25, -3.6], s: [0.25, 0.5, 0], c: "#6a4a2a", round: true },
  ],
  // panel: writing desk, globe and armchair
  panel: [
    { p: [-1.6, 0.75, -4.3], s: [1.7, 0.1, 0.8], c: "#3a2412" }, { p: [-2.35, 0.37, -4.3], s: [0.1, 0.75, 0.7], c: "#3a2412" }, { p: [-0.85, 0.37, -4.3], s: [0.1, 0.75, 0.7], c: "#3a2412" },
    { p: [-1.1, 1.0, -4.3], s: [0.22, 0.4, 0], c: "#2e6a8a", round: true },
    { p: [-3.1, 0.35, -3.4], s: [0.9, 0.7, 0.9], c: "#6a2a4a", r: 0.5 },
  ],
  // clay: pottery shelf, jars and a low cushion seat
  clay: [
    { p: [-1.5, 0.3, -4.4], s: [1.9, 0.12, 0.5], c: "#7a4426" }, { p: [-1.5, 0.9, -4.4], s: [1.9, 0.12, 0.5], c: "#7a4426" },
    { p: [-2.1, 0.62, -4.4], s: [0.2, 0.55, 0], c: "#b8683a", round: true }, { p: [-1.5, 0.56, -4.4], s: [0.26, 0.4, 0], c: "#d8a878", round: true }, { p: [-0.9, 0.62, -4.4], s: [0.18, 0.5, 0], c: "#8a4a2a", round: true },
    { p: [-3.0, 0.15, -3.6], s: [0.9, 0.3, 0.9], c: "#3a6a6a" },
  ],
};
// Run 361: footprint half-depth in z (round bits use their radius).
const halfZ = (b: P) => (b.round ? b.s[0] : b.s[2] / 2);
// North wall inner face is z = -5.1 in room space; shift each style so its backmost bit sits flush (no floating gap).
export const NORTH_WALL_Z = -5.08;
const LAYOUTS = Object.fromEntries(
  (Object.keys(RAW) as InteriorStyleId[]).map((id) => {
    const dz = NORTH_WALL_Z - Math.min(...RAW[id].map((b) => b.p[2] - halfZ(b)));
    return [id, RAW[id].map((b) => ({ ...b, p: [b.p[0], b.p[1], b.p[2] + dz] as [number, number, number] }))];
  }),
) as Record<InteriorStyleId, P[]>;
// Room-space footprints (x offset 2.8 included) for overlap checks: [minX, maxX, minZ, maxZ].
export const layoutFootprints = (style: InteriorStyleId) =>
  LAYOUTS[style].map((b) => { const hx = b.round ? b.s[0] : b.s[0] / 2; return [b.p[0] + 2.8 - hx, b.p[0] + 2.8 + hx, b.p[2] - halfZ(b), b.p[2] + halfZ(b)] as const; });
export function StyleExtras({ style }: { style: InteriorStyleId }) {
  const stand = LAYOUTS.drywall[4]!;
  return (
    <group position={[2.8, 0, 0]}>
      {LAYOUTS[style].map((b, i) => <Bit key={i} {...b} />)}
      {style === "drywall" ? <CandleHolder position={[stand.p[0], stand.p[1] + stand.s[1] / 2, stand.p[2]]} tall={false} /> : null}
    </group>
  );
}
export const layoutBits = (style: InteriorStyleId) => LAYOUTS[style].length;
