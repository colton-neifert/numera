// Run 157 MIXES (Payton): put two or more foods together for a new named dish that fills more hearts than the
// foods on their own. Mixed in the backpack = a raw dish (+1 heart bonus); cooked on a fire = a cooked dish (+2).
import type { RawFood } from "./pantry";

export const RAW_HP: Record<RawFood, number> = { fish: 4, apple: 4, mushroom: 4, banana: 4, flower: 2, meat: 4, egg: 2 };
export const MIX_BONUS = { raw: 4, cooked: 8 };

type Mix = { key: string; raw: string; cooked: string; colors: string[] };
/** Recipes by sorted ingredient kinds. "any2" / "any3" catch everything else. */
export const MIXES: Mix[] = [
  { key: "apple+banana", raw: "Fruit Salad", cooked: "Fruit Crumble", colors: ["#c8283a", "#f0cc3a"] },
  { key: "fish+mushroom", raw: "Forest Sushi", cooked: "Fish Stew", colors: ["#7ab0c8", "#a42828"] },
  { key: "banana+flower", raw: "Blossom Smoothie", cooked: "Honey Banana Bake", colors: ["#f0cc3a", "#ff9ccc"] },
  { key: "apple+flower", raw: "Blossom Salad", cooked: "Apple Blossom Pie", colors: ["#c8283a", "#ff9ccc"] },
  { key: "apple+mushroom", raw: "Woodland Plate", cooked: "Forest Pie", colors: ["#c8283a", "#efe6d4"] },
  { key: "any2", raw: "Mixed Snack", cooked: "Hot Hotchpotch", colors: ["#8ab84a", "#e8b048"] },
  { key: "any3", raw: "Picnic Platter", cooked: "Hero's Feast", colors: ["#c8283a", "#f0cc3a", "#7ab0c8"] },
];

export type MixId = "mix_apple_banana_r" | "mix_apple_banana_c" | "mix_fish_mushroom_r" | "mix_fish_mushroom_c" | "mix_banana_flower_r" | "mix_banana_flower_c" | "mix_apple_flower_r" | "mix_apple_flower_c" | "mix_apple_mushroom_r" | "mix_apple_mushroom_c" | "mix_any2_r" | "mix_any2_c" | "mix_any3_r" | "mix_any3_c";
export const mixId = (key: string, cooked: boolean) => `mix_${key.replace(/\+/g, "_")}_${cooked ? "c" : "r"}` as MixId;

export type MixDef = { id: MixId; name: string; cooked: boolean; colors: string[] };
export const MIX_DEFS: MixDef[] = MIXES.flatMap((m) => [
  { id: mixId(m.key, false), name: m.raw, cooked: false, colors: m.colors },
  { id: mixId(m.key, true), name: m.cooked, cooked: true, colors: m.colors },
]);
export const MIX_BY_ID: Record<string, MixDef> = Object.fromEntries(MIX_DEFS.map((d) => [d.id, d]));

/** What a set of ingredients (2+, one of each picked) makes, and the hearts (hp) it fills. */
export function planMix(ings: RawFood[], cooked: boolean): { id: MixId; name: string; hp: number } | null {
  if (ings.length < 2) return null;
  const kinds = [...new Set(ings)].sort();
  const key = ings.length >= 3 ? "any3" : MIXES.some((m) => m.key === kinds.join("+")) ? kinds.join("+") : "any2";
  const m = MIXES.find((x) => x.key === key)!;
  return { id: mixId(key, cooked), name: cooked ? m.cooked : m.raw, hp: recipeHp(key, cooked) };
}

/** Hearts (hp) a recipe fills: its ingredients plus the mix bonus (generic mixes count as typical foods). */
function recipeHp(key: string, cooked: boolean) {
  const ings: RawFood[] = key === "any3" ? ["apple", "banana", "fish"] : key === "any2" ? ["apple", "fish"] : (key.split("+") as RawFood[]);
  const sum = ings.reduce((a, r) => a + RAW_HP[r], 0);
  return sum + (cooked ? MIX_BONUS.cooked : MIX_BONUS.raw) + (key === "any3" ? 4 : 0);
}
export function mixHp(id: string): number {
  const d = MIX_BY_ID[id];
  const m = d && MIXES.find((x) => mixId(x.key, d.cooked) === id);
  return m ? recipeHp(m.key, d.cooked) : 0;
}

/** Simple dish picture: a plate (raw) or a pie dish with steam (cooked), topped with the ingredient colours. */
export function mixArt(d: MixDef): { bg: string; draw: string } {
  const dots = [
    [36, 48], [52, 44], [62, 52], [44, 56], [56, 60], [30, 56], [66, 44],
  ]
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${d.cooked ? 6 : 8}" fill="${d.colors[i % d.colors.length]}"/>`)
    .join("");
  const base = d.cooked
    ? `<polygon points="14,54 82,54 74,78 22,78" fill="#8a5a2a"/><ellipse cx="48" cy="54" rx="34" ry="12" fill="#d8a060"/>`
    : `<ellipse cx="48" cy="62" rx="38" ry="16" fill="#efe6d4"/><ellipse cx="48" cy="58" rx="30" ry="11" fill="#d8d0bc"/>`;
  const steam = d.cooked ? `<polygon points="34,30 38,18 42,30" fill="#efe6d4" opacity="0.6"/><polygon points="54,28 58,14 62,28" fill="#efe6d4" opacity="0.6"/>` : "";
  return { bg: "#2a2218", draw: base + dots + steam };
}
