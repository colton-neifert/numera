/**
 * Pure save/continue rules (no React, three or store imports) so node tests can exercise them directly.
 * - normalizeLook: keep the player's custom look across save → continue → reload.
 * - placeIsSafe / defaultPlace: never resume at the live-state default (0,12) or a junk position.
 * - entryKit: grant the finished-game kit once per file instead of on every overworld entry.
 */
import {
  BROWS,
  clampLegH,
  EYE_SHAPES,
  HAIR_STYLES,
  LASHES,
  MOUTHS,
  NOSES,
  BOY_LOOK,
  type HeroLookPick,
} from "./looks";

const HEX = /^#[0-9a-f]{6}$/i;

function pickId<T extends string>(v: unknown, list: { id: T }[], fallback: T): T {
  return typeof v === "string" && list.some((o) => o.id === v) ? (v as T) : fallback;
}

function pickHex(v: unknown, fallback: string): string {
  return typeof v === "string" && HEX.test(v) ? v : fallback;
}

/** The saved look over the hero's official look; every field validated. Removed hairstyles fall back to his default. */
export function normalizeLook(saved: Partial<HeroLookPick> | null | undefined, _legacyGender?: unknown): HeroLookPick {
  const base = BOY_LOOK;
  const s = (saved && typeof saved === "object" ? saved : {}) as Partial<HeroLookPick>;
  const blushAmt = typeof s.blushAmt === "number" && Number.isFinite(s.blushAmt) ? Math.max(0, Math.min(1, s.blushAmt)) : base.blushAmt;
  return {
    hair: pickHex(s.hair, base.hair),
    skin: pickHex(s.skin, base.skin),
    eyes: pickHex(s.eyes, base.eyes),
    eyeShape: pickId(s.eyeShape, EYE_SHAPES, base.eyeShape),
    lashes: pickId(s.lashes, LASHES, base.lashes),
    mouth: pickId(s.mouth, MOUTHS, base.mouth),
    nose: pickId(s.nose, NOSES, base.nose),
    brows: pickId(s.brows, BROWS, base.brows),
    // An empty blush means "none" in the creator.
    blush: s.blush === "" ? "" : pickHex(s.blush, base.blush),
    blushAmt,
    tunic: pickHex(s.tunic, base.tunic),
    pants: pickHex(s.pants, base.pants),
    boots: pickHex(s.boots, base.boots),
    // No hats in the creator; a stale cap from an old build stays off.
    cap: "",
    hairStyle: pickId(s.hairStyle, HAIR_STYLES, base.hairStyle),
    // Run 547 CUSTOMIZER: saves from before the customizer have neither, so both stay off (look unchanged).
    freckles: typeof s.freckles === "boolean" ? s.freckles : base.freckles,
    blushOn: typeof s.blushOn === "boolean" ? s.blushOn : base.blushOn,
    // NUM-93: Leg Height slider (old saves: 1, the designed legs).
    legH: clampLegH(s.legH),
  };
}

/** A legacy girl hero's face details become the boy hero's; colours and other shared customisation are kept. */
export function migrateHeroLook(saved: Partial<HeroLookPick> | null | undefined, legacyGender: unknown): HeroLookPick {
  const look = normalizeLook(saved);
  if (legacyGender !== "girl") return look;
  return { ...look, lashes: BOY_LOOK.lashes, nose: BOY_LOOK.nose, blush: BOY_LOOK.blush, blushAmt: BOY_LOOK.blushAmt };
}

/** Old saved heroes (including the removed girl hero) become the boy hero; names, progress and shared customisation stay. */
export function migrateHero<T extends { heroGender?: unknown; heroLook?: HeroLookPick }>(data: T): T {
  const hair = data.heroLook && typeof data.heroLook === "object" ? data.heroLook.hairStyle : undefined;
  const removedHair = hair !== undefined && !HAIR_STYLES.some((h) => h.id === hair);
  if (data.heroGender === "boy" && !removedHair) return data;
  return {
    ...data,
    heroGender: "boy",
    ...(data.heroLook !== undefined ? { heroLook: migrateHeroLook(data.heroLook, data.heroGender) } : {}),
  };
}

export type SavedPlace = { world: string; x: number; z: number; house: string | null } | null | undefined;

/** live.ts starts the hero at (0, 12); a place recorded before the spawn ran carries exactly that. */
export const LIVE_DEFAULT_SPOT = { x: 0, z: 12 } as const;

/**
 * Is a saved place worth warping to? Finite, inside generous world limits, and not the untouched live
 * default on the meadow (that spot is in the castle approach, not where anyone was standing).
 * `ground` lets the caller add a terrain check (water, moat) without this module importing the field.
 */
export function placeIsSafe(place: SavedPlace, ground?: (world: string, x: number, z: number) => boolean): boolean {
  if (!place || typeof place.world !== "string" || !place.world) return false;
  const { x, z } = place;
  if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (Math.abs(x) > 20000 || Math.abs(z) > 20000) return false;
  if (place.world === "meadow" && !place.house && Math.abs(x - LIVE_DEFAULT_SPOT.x) < 0.01 && Math.abs(z - LIVE_DEFAULT_SPOT.z) < 0.01) {
    return false;
  }
  if (ground && !place.house && !ground(place.world, x, z)) return false;
  return true;
}

export type KitFlags = { complete: boolean; testGear: boolean };

/**
 * What to apply when the overworld opens. The finished-game kit (hp, coins, songs, quests…) is granted
 * once per file and remembered with kitGiven; afterwards only the dev gear switches are re-asserted so
 * TEST_ALL_GEAR still means "every tool in hand" without refilling ammo, hearts or rupees each entry.
 */
export function entryKit<P extends Record<string, unknown>, G extends Record<string, unknown>>(
  state: { kitGiven?: boolean },
  flags: KitFlags,
  completePatch: () => P,
  gearPatch: () => G,
): { patch: Partial<P> & { kitGiven?: boolean }; first: boolean } | null {
  if (flags.complete) {
    if (!state.kitGiven) return { patch: { ...completePatch(), kitGiven: true }, first: true };
    return flags.testGear ? { patch: gearOnly(gearPatch()) as unknown as Partial<P>, first: false } : null;
  }
  if (flags.testGear) {
    if (!state.kitGiven) return { patch: { ...(gearPatch() as unknown as Partial<P>), kitGiven: true }, first: true };
    return { patch: gearOnly(gearPatch()) as unknown as Partial<P>, first: false };
  }
  return null;
}

/** Just the has* switches — never the counts or caps the player has been spending or growing. */
function gearOnly<G extends Record<string, unknown>>(g: G): Partial<G> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(g)) {
    if (k.startsWith("has")) out[k] = v;
  }
  return out as Partial<G>;
}

/**
 * Is a saved "horse left here" spot usable? Finite, inside generous limits, and passing the caller's
 * ground check (inside the field, dry, not on the drawbridge). Anything else means "back in her paddock".
 */
export function horseSpotIsSafe(spot: { x: number; z: number } | null | undefined, ground?: (x: number, z: number) => boolean): boolean {
  if (!spot || typeof spot !== "object") return false;
  const { x, z } = spot;
  if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  if (Math.abs(x) > 20000 || Math.abs(z) > 20000) return false;
  return ground ? ground(x, z) : true;
}
