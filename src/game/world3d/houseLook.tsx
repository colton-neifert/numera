import { useMemo, type ReactElement } from "react";
import { heightAt } from "./field";
import { StaticMerge } from "./staticMerge";

/**
 * Run 471 HOUSE_LOOKS (Payton t1383u: "all houses should look different"): each hill house gets its own wall colour, roof
 * colour and its own dressing, so no two read alike. The base house is house.tsx's Hut; this adds the difference.
 */
export type Look = { wall: string; roof: string; trim: string };
export const HOUSE_LOOKS: Record<string, Look> = {
  farm: { wall: "#e6d6a4", roof: "#8a4a2a", trim: "#6a4a28" },
  shop: { wall: "#c3d2e0", roof: "#3f5f86", trim: "#2f4660" },
  oak0: { wall: "#e8b8a0", roof: "#7a3a3a", trim: "#5a2a2a" },
  ash: { wall: "#cbc2b2", roof: "#2f3a44", trim: "#3a3a40" },
  home: { wall: "#f2e4a8", roof: "#b4583a", trim: "#7a4a2a" },
  cabin: { wall: "#c4966a", roof: "#4a6a3a", trim: "#4a3020" },
  oak1: { wall: "#bccbaa", roof: "#8c6a4a", trim: "#5a4a34" },
};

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
  const flowerBox = (x: number, c: string) => {
    parts.push(B([x, 1.38, f + 0.25], [1.0, 0.22, 0.34], L.trim, 0, "fb" + x), B([x, 1.58, f + 0.25], [0.9, 0.18, 0.28], c, 0, "fl" + x));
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
      for (const sx of [-1, 1]) parts.push(B([sx * (W / 2 - 0.5), 1.1, f + 1.6], [0.14, 2.2, 0.14], "#3a3a40", 0, "lp" + sx), B([sx * (W / 2 - 0.5), 2.3, f + 1.6], [0.34, 0.34, 0.34], "#f0c060", 0, "ll" + sx));
      parts.push(B([0, 0.08, f + 1.5], [3.6, 0.16, 2.0], "#8a8680", 0, "slab"), B([W / 2 + 0.8, 2.6, 0], [0.12, 5.2, 0.12], "#4a3a2a", 0, "pole"), B([W / 2 + 1.4, 4.6, 0], [1.1, 0.8, 0.05], "#a8322a", 0, "ban"));
      break;
    case "home": // porch roof on two posts, bay window box, bench
      for (const sx of [-1, 1]) parts.push(B([sx * 1.7, 1.3, f + 1.7], [0.16, 2.6, 0.16], L.trim, 0, "pp" + sx));
      parts.push(B([0, 2.7, f + 1.2], [4.0, 0.14, 2.8], L.roof, 0, "pr"), B([-W * 0.3, 0.45, f + 0.5], [1.5, 0.12, 0.45], "#8a6232", 0, "bench"));
      flowerBox(W * 0.28, "#f08060");
      break;
    case "cabin": // woodpile, porch posts, stack of logs
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) parts.push(B([W / 2 + 0.7 + i * 0.28, 0.2 + i * 0.36, -1 + j * 0.5 + i * 0.25], [0.4, 0.3, 1.4], i % 2 ? "#8a5a30" : "#7a4a28", 0, "lg" + i + j));
      for (const sx of [-1, 1]) parts.push(B([sx * 2.0, 1.2, f + 1.3], [0.18, 2.4, 0.18], "#5a3d24", 0, "cp" + sx));
      parts.push(B([0, 2.5, f + 1.0], [4.4, 0.14, 2.3], "#4a6a3a", 0, "cpr"));
      break;
    case "oak1": // round window, stone side chimney, little garden fence
      parts.push(B([W / 2 + 0.55, 2.8, 0], [1.1, 5.6, 1.6], "#8a8478", 0, "sc"), B([W / 2 + 0.55, 5.8, 0], [1.4, 0.3, 1.9], "#6a6458", 0, "sc2"));
      for (let i = 0; i < 6; i++) parts.push(B([-W / 2 + 0.6 + i * 0.7, 0.4, f + 2.3], [0.12, 0.8, 0.12], "#d8c8a0", 0, "gf" + i));
      parts.push(B([0, 0.55, f + 2.3], [4.4, 0.1, 0.08], "#d8c8a0", 0, "gfr"));
      break;
  }
  return (
    <group position={[s.x, y, s.z]}>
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
