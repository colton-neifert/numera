import { useMemo, type ReactElement } from "react";
import { heightAt } from "./field";
import { StaticMerge } from "./staticMerge";
import { FlowerBox } from "./flowerBox";

/**
 * Run 471 HOUSE_LOOKS (Payton t1383u: "all houses should look different"): each hill house gets its own wall colour, roof
 * colour and its own dressing, so no two read alike. The base house is house.tsx's Hut; this adds the difference.
 */
/**
 * Run 551 OAK_VILLAGE (NUM-92): richer palette (warm cream, sage, terracotta, slate-blue, timber) and `tall`: each house
 * stands a little taller or lower (walls, door, windows and roof scale up together, so a tall house also has a steeper
 * roof). Roof standing / zip clearance in house.tsx use the same factor (houseTallOf).
 */
export type Look = { wall: string; roof: string; trim: string; tall?: number; blooms?: string[] };
export const HOUSE_LOOKS: Record<string, Look> = {
  farm: { wall: "#efe2bc", roof: "#a4502e", trim: "#6a4a28", tall: 1.0, blooms: ["#f0c040", "#f6f0e8"] },
  shop: { wall: "#a9bccf", roof: "#3f5f86", trim: "#2f4660", tall: 1.12, blooms: ["#f6f0e8", "#e05a4a"] },
  oak0: { wall: "#d9967a", roof: "#6a3030", trim: "#5a2a2a", tall: 1.18, blooms: ["#e0508a", "#f0c040", "#f6f0e8"] },
  ash: { wall: "#cbc2b2", roof: "#2f3a44", trim: "#3a3a40", tall: 1.1 },
  home: { wall: "#f4e6b8", roof: "#b4583a", trim: "#7a4a2a", tall: 1.06, blooms: ["#f08060", "#f6f0e8", "#9a70d0"] },
  cabin: { wall: "#b98a5e", roof: "#5a7a48", trim: "#4a3020", tall: 0.96, blooms: ["#f0a040", "#e8d050"] },
  oak1: { wall: "#b4c8a0", roof: "#7a5a3e", trim: "#5a4a34", tall: 1.24, blooms: ["#6a8ae0", "#f6f0e8", "#e0508a"] },
};
/** Vertical scale of a house's whole shell (1 = the classic cottage height). */
export const houseTallOf = (id: string) => HOUSE_LOOKS[id]?.tall ?? 1;

type Spot = { id: string; x: number; z: number; w: number; d: number };
const B = (p: [number, number, number], a: [number, number, number], c: string, r = 0, k?: string) => (
  <mesh key={k ?? p.join()} position={p} rotation={[0, 0, r]} castShadow>
    <boxGeometry args={a} />
    <meshLambertMaterial color={c} />
  </mesh>
);

function Extras({ s }: { s: Spot }) {
  const y = heightAt(s.x, s.z);
  const W = s.w;
  const D = s.d;
  const f = D / 2; // front wall z (doors face +z)
  const L = HOUSE_LOOKS[s.id]!;
  const parts: ReactElement[] = [];
  // Run 551: a sculpted wooden window box with real little flowers (flowerBox.tsx), not a flat coloured block.
  const flowerBox = (x: number, c: string) => {
    parts.push(<FlowerBox key={"fb" + x} position={[x, 1.24, f + 0.16]} w={1.05} blooms={[c, ...(L.blooms ?? ["#f6f0e8"])]} wood={L.trim} seed={Math.round(x * 10) + s.id.length} />);
  };
  switch (s.id) {
    case "farm": // lean-to shed on the east side, hay and a barrel
      parts.push(B([W / 2 + 1.5, 1.0, 0], [3.0, 2.0, D * 0.7], "#b89868"), B([W / 2 + 1.5, 2.15, 0], [3.4, 0.2, D * 0.8], L.roof, 0.0, "shed"));
      parts.push(B([-W / 2 - 1.1, 0.5, f - 1.2], [1.3, 1.0, 1.1], "#d8b84a", 0, "hay"), B([-W / 2 - 1.1, 1.05, f - 1.2], [1.0, 0.2, 0.9], "#c8a838", 0, "hay2"));
      break;
    case "shop": // striped awning, crates
      for (let i = 0; i < 6; i++) parts.push(B([-W * 0.25 + i * (W * 0.1) - 0.3, 2.55, f + 0.9], [W * 0.1, 0.1, 1.9], i % 2 ? "#f0e6d0" : "#c24a3a", 0, "aw" + i));
      parts.push(B([-W / 2 + 1, 0.4, f + 0.9], [0.9, 0.8, 0.8], "#9a7442", 0, "cr1"), B([-W / 2 + 1.1, 1.0, f + 0.9], [0.7, 0.4, 0.7], "#b08a50", 0, "cr2"), B([W / 2 - 1, 0.35, f + 0.8], [0.8, 0.7, 0.7], "#9a7442", 0, "cr3"));
      break;
    case "oak0": // flower boxes, tall brick chimney
      flowerBox(-W * 0.28, "#e0508a");
      flowerBox(W * 0.28, "#f0c040");
      parts.push(B([-W / 2 + 0.9, 4.6, -D / 4], [0.8, 2.6, 0.8], "#9a5040", 0, "chim"));
      break;
    case "ash": // lantern posts, stone slab step, banner pole
      // Run 551: lanterns and the slab step stay on the dooryard (they hung past the terrace edge); the plain square
      // banner post is now a round pole with a cap.
      for (const sx of [-1, 1]) parts.push(B([sx * (W / 2 - 0.5), 1.1, f + 1.1], [0.14, 2.2, 0.14], "#3a3a40", 0, "lp" + sx), B([sx * (W / 2 - 0.5), 2.3, f + 1.1], [0.34, 0.34, 0.34], "#f0c060", 0, "ll" + sx));
      parts.push(B([0, 0.06, f + 0.8], [3.6, 0.12, 1.3], "#8a8680", 0, "slab"));
      parts.push(
        <mesh key="pole" position={[W / 2 + 0.9, 2.6, -D * 0.2]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, 5.2, 8]} />
          <meshLambertMaterial color="#4a3a2a" />
        </mesh>,
        <mesh key="polecap" position={[W / 2 + 0.9, 5.27, -D * 0.2]} castShadow>
          <sphereGeometry args={[0.13, 8, 6]} />
          <meshLambertMaterial color="#c9a227" />
        </mesh>,
        B([W / 2 + 1.45, 4.55, -D * 0.2], [1.0, 0.8, 0.05], "#a8322a", 0, "ban"),
      );
      break;
    case "home": // porch roof on two posts, bay window box, bench
      for (const sx of [-1, 1]) parts.push(B([sx * 1.7, 1.3, f + 1.45], [0.16, 2.6, 0.16], L.trim, 0, "pp" + sx));
      parts.push(B([0, 2.7, f + 0.85], [4.0, 0.14, 2.1], L.roof, 0, "pr"), B([-W * 0.3, 0.45, f + 0.5], [1.5, 0.12, 0.45], "#8a6232", 0, "bench"));
      flowerBox(-W * 0.28, "#9a70d0");
      flowerBox(W * 0.28, "#f08060");
      break;
    case "cabin": // woodpile, porch posts, stack of logs
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) parts.push(B([W / 2 + 0.7 + i * 0.28, 0.2 + i * 0.36, -1 + j * 0.5 + i * 0.25], [0.4, 0.3, 1.4], i % 2 ? "#8a5a30" : "#7a4a28", 0, "lg" + i + j));
      for (const sx of [-1, 1]) parts.push(B([sx * 2.0, 1.2, f + 1.3], [0.18, 2.4, 0.18], "#5a3d24", 0, "cp" + sx));
      parts.push(B([0, 2.5, f + 0.8], [4.4, 0.14, 1.9], L.roof, 0, "cpr"));
      flowerBox(W * 0.3, "#f0a040");
      break;
    case "oak1": // round window, stone side chimney, little garden fence
      // Run 551: the side chimney steps in as it rises (it read as a giant plain square post); the garden fence stands on
      // the dooryard west of the door (it stood out past the terrace edge, across the top of the stairs).
      parts.push(B([W / 2 + 0.55, 1.6, 0], [1.2, 3.2, 1.7], "#8a8478", 0, "sc"), B([W / 2 + 0.5, 4.3, 0], [0.95, 2.4, 1.35], "#7f796d", 0, "sc1"), B([W / 2 + 0.5, 5.65, 0], [1.15, 0.3, 1.55], "#6a6458", 0, "sc2"));
      for (let i = 0; i < 5; i++) parts.push(B([-W / 2 + 0.5 + i * 0.7, 0.4, f + 1.3], [0.12, 0.8, 0.12], "#d8c8a0", 0, "gf" + i));
      parts.push(B([-W / 2 + 0.5 + 1.4, 0.55, f + 1.3], [2.95, 0.1, 0.08], "#d8c8a0", 0, "gfr"));
      flowerBox(W * 0.28, "#6a8ae0");
      break;
  }
  return (
    <group name={"fw188-house-" + s.id} position={[s.x, y, s.z]} scale={[1, houseTallOf(s.id), 1]}>
      <StaticMerge>{parts}</StaticMerge>
    </group>
  );
}

export function HouseExtras({ spots }: { spots: Spot[] }) {
  const list = useMemo(() => spots.filter((s) => HOUSE_LOOKS[s.id]), [spots]);
  return (
    <group>
      {list.map((s) => (
        <Extras key={s.id} s={s} />
      ))}
    </group>
  );
}
