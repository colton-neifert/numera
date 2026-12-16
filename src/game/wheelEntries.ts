/**
 * Run 503 HERO_GEAR (NUM-72): the quick-select wheel lists the C items, then the weapons he can swap to in one move
 * (Hero's Sword, owned gear weapons, Hero's Bow, owned gear bows, best first). Used by the wheel (touch / mouse click)
 * and the pad (RB hold, stick, A) so both pick the same thing.
 */
import { cSlots, pressC, type CItem } from "./cButtons";
import { setSelectedC } from "./padState";
import { useGame } from "./store";
import { GEAR, ownedGear, type GearKind } from "./heroGear";
import { selectWeapon } from "./weaponWear";

export type WheelEntry =
  | { k: "c"; it: CItem; i: number }
  | { k: "weapon"; kind: GearKind; id: string | null; name: string; icon: "sword" | "bow"; tint?: string };

const MAX_GEAR = 6;
type G = ReturnType<typeof useGame.getState>;

export function wheelEntries(g: G): WheelEntry[] {
  const out: WheelEntry[] = [];
  cSlots(g).forEach((it, i) => {
    if (it) out.push({ k: "c", it, i });
  });
  const melee = ownedGear(g.quests, "melee").slice(0, MAX_GEAR);
  const bows = ownedGear(g.quests, "bow").slice(0, Math.max(2, MAX_GEAR - melee.length));
  if (melee.length) {
    if (g.hasSword) out.push({ k: "weapon", kind: "melee", id: null, name: "Hero’s Sword", icon: "sword" });
    for (const m of melee) out.push({ k: "weapon", kind: "melee", id: m.id, name: m.name, icon: "sword", tint: rarityTint(m.id) });
  }
  if (bows.length) {
    if (g.hasBow) out.push({ k: "weapon", kind: "bow", id: null, name: "Hero’s Bow", icon: "bow" });
    for (const b of bows) out.push({ k: "weapon", kind: "bow", id: b.id, name: b.name, icon: "bow", tint: rarityTint(b.id) });
  }
  return out;
}

const TINT: Record<string, string> = { common: "#d9d9d9", uncommon: "#5fd35a", rare: "#4aa8ff", epic: "#b46cff", legendary: "#ff9a2a", mythical: "#ffd84a" };
function rarityTint(id: string) {
  return TINT[GEAR[id]?.rarity ?? "common"];
}

export function pickWheelEntry(e: WheelEntry) {
  if (e.k === "c") {
    setSelectedC(e.i);
    pressC(e.i);
  } else selectWeapon(e.kind, e.id);
}
