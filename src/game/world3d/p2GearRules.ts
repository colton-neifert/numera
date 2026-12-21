/**
 * NUM-114: Player 2 real equipped HeroGear melee/bow helpers (pure TS, no Three.js/DOM).
 * Kept separate from partnerTagRules.ts so partnerTagRules.ts stays zero-runtime-import for direct Node tests.
 */
import { GEAR, equippedGear, setEquipped, type Gear } from "../heroGear";
import type { P2ProfileInfo, SaveDataLike } from "./partnerTagRules";

/** Resolve P2's currently equipped HeroGear melee weapon (or null for standard Hero's Sword). */
export function p2EquippedMelee(profile: P2ProfileInfo | null | undefined): Gear | null {
  if (!profile) return null;
  const id = equippedGear(profile.quests, "melee");
  return id ? (GEAR[id] ?? null) : null;
}

/** Resolve P2's currently equipped HeroGear bow (or null for standard Bow). */
export function p2EquippedBow(profile: P2ProfileInfo | null | undefined): Gear | null {
  if (!profile) return null;
  const id = equippedGear(profile.quests, "bow");
  return id ? (GEAR[id] ?? null) : null;
}

/** Compute P2's active melee attack power from equipped gear (1 = Hero's Sword). */
export function p2AttackPower(profile: P2ProfileInfo | null | undefined): number {
  const g = p2EquippedMelee(profile);
  return g ? g.attack : 1;
}

/** Equip a melee gear weapon (or null for Hero's Sword) on P2 and return the updated profile + save patch. */
export function equipP2Melee(
  profile: P2ProfileInfo,
  gearId: string | null,
): { profile: P2ProfileInfo; patch: Partial<SaveDataLike> } {
  const nextQuests = { ...profile.quests };
  setEquipped(nextQuests, "melee", gearId);
  const next: P2ProfileInfo = { ...profile, quests: nextQuests, holding: "sword" };
  return { profile: next, patch: { quests: nextQuests, holding: "sword" } };
}

/** Equip a bow gear weapon (or null for standard Bow) on P2 and return the updated profile + save patch. */
export function equipP2Bow(
  profile: P2ProfileInfo,
  gearId: string | null,
): { profile: P2ProfileInfo; patch: Partial<SaveDataLike> } {
  const nextQuests = { ...profile.quests };
  setEquipped(nextQuests, "bow", gearId);
  const next: P2ProfileInfo = { ...profile, quests: nextQuests, holding: "bow" };
  return { profile: next, patch: { quests: nextQuests, holding: "bow" } };
}
