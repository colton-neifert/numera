/**
 * NUM-117 CASTLE_TRAPDOOR_STORY (Kal Dec 21: Zelda + Wingfeather story redesign):
 * Pure rules & state machines for:
 *  - The 3-Slot Jewel Pedestal & strict 3-Jewel Locked Floor Trap Door in the middle of Numeria Castle.
 *  - The Underground Vault & The Book of True Names altar beneath the castle.
 *  - Kal's startled-turn villain ambush cutscene (hero looking away at the Book -> Malverak walks in behind ->
 *    hero slowly turns head and gets startled -> villain reveal -> immediate Vault Boss Fight).
 * Zero DOM/Three imports so Node tests can import and verify every rule directly.
 */
import type { GemId } from "./content";

export const CASTLE_JEWELS = ["emerald", "ruby", "sapphire"] as const satisfies readonly GemId[];
export type CastleJewelId = (typeof CASTLE_JEWELS)[number];

export const JEWEL_INFO: Record<
  CastleJewelId,
  { name: string; dungeon: string; color: string; glow: string; slotX: number; slotZ: number }
> = {
  emerald: {
    name: "Forest Jewel",
    dungeon: "Sun Hollow",
    color: "#3ec464",
    glow: "#6ff594",
    slotX: -0.95,
    slotZ: -0.85,
  },
  ruby: {
    name: "Fire Jewel",
    dungeon: "Cinder Pit",
    color: "#e04838",
    glow: "#ff8068",
    slotX: 0,
    slotZ: -0.85,
  },
  sapphire: {
    name: "Water Jewel",
    dungeon: "Reed Crypt",
    color: "#3a92e8",
    glow: "#7ac4ff",
    slotX: 0.95,
    slotZ: -0.85,
  },
};

/** Local coordinates inside the castle Great Hall (keep-hall). */
export const TRAPDOOR_LOCAL = { x: 0, z: -3.55 } as const;
export const PEDESTAL_LOCAL = { x: 0, z: -0.85 } as const;

/** Strict lock rule: there is NO other way to open the castle floor trap door unless all 3 jewels are placed. */
export function castleTrapDoorOpen(gemsPlaced: readonly string[] | null | undefined): boolean {
  if (!gemsPlaced || gemsPlaced.length < 3) return false;
  return CASTLE_JEWELS.every((id) => gemsPlaced.includes(id));
}

/** True when the player holds all three dungeon jewels. */
export function hasAllCastleJewels(gems: Partial<Record<GemId, boolean>> | null | undefined): boolean {
  if (!gems) return false;
  return CASTLE_JEWELS.every((id) => Boolean(gems[id]));
}

export type PedestalStatus = {
  placed: CastleJewelId[];
  missing: CastleJewelId[];
  placedCount: number;
  total: number;
  remaining: number;
  open: boolean;
  nextPlaceable: CastleJewelId | null;
  message: string;
};

/** Inspect the 3-slot jewel pedestal state and build a clear kid-friendly prompt/toast message. */
export function pedestalStatus(
  gems: Partial<Record<GemId, boolean>> | null | undefined,
  gemsPlaced: readonly string[] | null | undefined,
): PedestalStatus {
  const placedSet = new Set(gemsPlaced ?? []);
  const placed = CASTLE_JEWELS.filter((id) => placedSet.has(id));
  const missing = CASTLE_JEWELS.filter((id) => !placedSet.has(id));
  const open = missing.length === 0;
  const nextPlaceable = missing.find((id) => Boolean(gems?.[id])) ?? null;
  let message: string;
  if (open) {
    message = "All three Ancient Jewels shine in the stand! The castle floor trap door stands open to the Underground Vault.";
  } else if (nextPlaceable) {
    message = `Place the ${JEWEL_INFO[nextPlaceable].name} into the stand! (${placed.length} of 3 placed)`;
  } else {
    const missingNames = missing.map((id) => JEWEL_INFO[id].name).join(" and ");
    message = `The floor trap door is sealed shut (${placed.length} of 3 jewels placed). Find the ${missingNames} to open it.`;
  }
  return {
    placed,
    missing,
    placedCount: placed.length,
    total: 3,
    remaining: missing.length,
    open,
    nextPlaceable,
    message,
  };
}

// ------------------------------------------------------------------------------------------------ Underground Vault
/** Raised central altar holding The Book of True Names inside worldId === "keep". */
export const BOOK_OF_TRUE_NAMES_AT = { x: 0, z: -3.2 } as const;
/** Where the hero steps off the stone stairs beneath the opened castle floor trap door. */
export const VAULT_ENTRY_AT = { x: 0, z: 8.4 } as const;
export const VAULT_AMBUSH_TRIGGER_DIST = 5.0;
export const VAULT_EXPLORE_MIN_S = 1.6;
export const VAULT_EXPLORE_AUTO_S = 7.5;

/**
 * Let the player walk around and explore the Underground Vault for a bit before approaching The Book of True Names
 * and triggering Kal's startled-turn villain cutscene.
 */
export function shouldTriggerVaultAmbush(
  exploreS: number,
  heroX: number,
  heroZ: number,
  ambushDone: boolean,
): boolean {
  if (ambushDone) return false;
  if (exploreS < VAULT_EXPLORE_MIN_S) return false;
  const dBook = Math.hypot(heroX - BOOK_OF_TRUE_NAMES_AT.x, heroZ - BOOK_OF_TRUE_NAMES_AT.z);
  return dBook <= VAULT_AMBUSH_TRIGGER_DIST || exploreS >= VAULT_EXPLORE_AUTO_S;
}

export type VaultAmbushPhase = "gaze" | "footsteps" | "turn" | "reveal" | "scheme" | "stand" | "challenge";

export type VaultAmbushBeat = {
  id: string;
  phase: VaultAmbushPhase;
  who: "{name}" | "King Malverak";
  say: string;
  dur: number;
  /** Hero's facing state: looking away at the Book, slowly turning back, or facing Malverak. */
  heroFacing: "book" | "turning" | "villain";
  /** 0 = looking at Book (away from entrance), 1 = fully turned toward Malverak behind them. */
  headTurn: number;
  /** True on the beat where the hero gasps and jumps back startled. */
  startled: boolean;
  /** Malverak's Z coordinate in the vault at the start and end of this beat (walking from south trap door +Z toward hero). */
  villainZ0: number;
  villainZ1: number;
};

export const VAULT_AMBUSH_BEATS: readonly VaultAmbushBeat[] = [
  {
    id: "vault-0",
    phase: "gaze",
    who: "{name}",
    say: "The Book of True Names... it's really down here.",
    dur: 3.0,
    heroFacing: "book",
    headTurn: 0,
    startled: false,
    villainZ0: 12.6,
    villainZ1: 11.4,
  },
  {
    id: "vault-1",
    phase: "footsteps",
    who: "King Malverak",
    say: "Well done, little hero. I knew you would open the trap door for me.",
    dur: 4.0,
    heroFacing: "book",
    headTurn: 0,
    startled: false,
    villainZ0: 11.4,
    villainZ1: 5.4,
  },
  {
    id: "vault-2",
    phase: "turn",
    who: "{name}",
    say: "King Malverak! You followed me down here?!",
    dur: 3.0,
    heroFacing: "turning",
    headTurn: 1,
    startled: true,
    villainZ0: 5.4,
    villainZ1: 4.6,
  },
  {
    id: "vault-3",
    phase: "reveal",
    who: "King Malverak",
    say: "Three jewels were all that kept this vault shut. And you placed them right in the stand.",
    dur: 4.2,
    heroFacing: "villain",
    headTurn: 1,
    startled: false,
    villainZ0: 4.6,
    villainZ1: 3.0,
  },
  {
    id: "vault-4",
    phase: "scheme",
    who: "King Malverak",
    say: "With the Book of True Names, I can rewrite every name in Numeria and turn the whole kingdom into my shadow army!",
    dur: 4.8,
    heroFacing: "villain",
    headTurn: 1,
    startled: false,
    villainZ0: 3.0,
    villainZ1: 2.0,
  },
  {
    id: "vault-5",
    phase: "stand",
    who: "{name}",
    say: "Not a chance! You're not touching a single page of that Book!",
    dur: 3.2,
    heroFacing: "villain",
    headTurn: 1,
    startled: false,
    villainZ0: 2.0,
    villainZ1: 2.0,
  },
  {
    id: "vault-6",
    phase: "challenge",
    who: "King Malverak",
    say: "Then let us see if a little hero can stop a king!",
    dur: 3.2,
    heroFacing: "villain",
    headTurn: 1,
    startled: false,
    villainZ0: 2.0,
    villainZ1: 1.5,
  },
];

export const VAULT_AMBUSH_TOTAL_S = VAULT_AMBUSH_BEATS.reduce((a, b) => a + b.dur, 0);

export type VaultAmbushState = {
  active: boolean;
  done: boolean;
  beatIndex: number;
  beatT: number;
  totalT: number;
};

export function newVaultAmbush(): VaultAmbushState {
  return { active: true, done: false, beatIndex: 0, beatT: 0, totalT: 0 };
}

export type VaultAmbushFrame = {
  beatIndex: number;
  beat: VaultAmbushBeat;
  beatU: number;
  villainZ: number;
  /** Hero yaw in radians: 0 faces north (-Z, toward Book of True Names), PI faces south (+Z, toward Malverak). */
  heroYaw: number;
  headTurn: number;
  startled: boolean;
  enteredBeat: number | null;
  done: boolean;
};

/** Advance the Vault Ambush cutscene by dt seconds and compute poses for hero and villain. */
export function stepVaultAmbush(state: VaultAmbushState, dt: number): VaultAmbushFrame {
  let enteredBeat: number | null = null;
  if (state.totalT === 0 && state.beatIndex === 0 && state.beatT === 0) {
    enteredBeat = 0;
  }
  state.beatT += Math.max(0, dt);
  state.totalT += Math.max(0, dt);

  while (state.beatIndex < VAULT_AMBUSH_BEATS.length && state.beatT >= VAULT_AMBUSH_BEATS[state.beatIndex]!.dur) {
    state.beatT -= VAULT_AMBUSH_BEATS[state.beatIndex]!.dur;
    state.beatIndex += 1;
    if (state.beatIndex < VAULT_AMBUSH_BEATS.length) {
      enteredBeat = state.beatIndex;
    }
  }

  if (state.beatIndex >= VAULT_AMBUSH_BEATS.length) {
    state.active = false;
    state.done = true;
    const last = VAULT_AMBUSH_BEATS[VAULT_AMBUSH_BEATS.length - 1]!;
    return {
      beatIndex: VAULT_AMBUSH_BEATS.length - 1,
      beat: last,
      beatU: 1,
      villainZ: last.villainZ1,
      heroYaw: Math.PI,
      headTurn: 1,
      startled: false,
      enteredBeat: null,
      done: true,
    };
  }

  const beat = VAULT_AMBUSH_BEATS[state.beatIndex]!;
  const beatU = Math.max(0, Math.min(1, state.beatT / beat.dur));
  const smooth = beatU * beatU * (3 - 2 * beatU);
  const villainZ = beat.villainZ0 + (beat.villainZ1 - beat.villainZ0) * smooth;

  // Hero faces north (0) looking at the Book of True Names, then slowly turns back to south (PI) on the "turn" beat.
  let heroYaw = 0;
  let headTurn = beat.headTurn;
  if (beat.heroFacing === "book") {
    heroYaw = 0;
    headTurn = 0;
  } else if (beat.heroFacing === "turning") {
    // Slow head turn over the first 55% of the beat, then startled spin + hop back!
    const turnU = Math.min(1, beatU / 0.55);
    const turnSmooth = turnU * turnU * (3 - 2 * turnU);
    heroYaw = Math.PI * turnSmooth;
    headTurn = turnSmooth;
  } else {
    heroYaw = Math.PI;
    headTurn = 1;
  }

  return {
    beatIndex: state.beatIndex,
    beat,
    beatU,
    villainZ,
    heroYaw,
    headTurn,
    startled: beat.startled && beatU >= 0.45 && beatU <= 0.85,
    enteredBeat,
    done: false,
  };
}
