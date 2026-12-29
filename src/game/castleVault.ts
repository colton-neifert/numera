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

/** Caelan (482uNsgswFPs3grclyBu), eleven_v4. Captions and mouth levels follow the installed recordings. */
export type VaultRecordedVoice = {
  clip: string;
  duration: number;
  captions: readonly { at: number; text: string }[];
  /** Mouth opening, 0–100, sampled every 20 ms. */
  mouth: readonly number[];
};

export type VaultVoiceSync = {
  state: "loading" | "playing" | "ended" | "fallback";
  time: number;
};

export const VAULT_OPENING_VOICE: VaultRecordedVoice = {
  clip: "cutscenes/vault-1-caelan",
  duration: 5.198,
  captions: [{ at: 0, text: "Well done, little hero." }, { at: 2.4, text: "I knew you would open the trap door for me." }],
  mouth: [0,0,17,15,15,44,52,45,59,43,38,43,53,64,93,100,98,82,69,54,42,30,26,23,21,23,8,1,1,25,41,51,45,46,51,63,85,99,99,61,18,16,16,15,17,37,39,45,48,48,45,43,26,22,20,18,27,57,44,33,14,14,18,37,44,47,49,19,12,10,8,7,7,8,8,55,47,47,52,52,60,67,63,64,69,40,28,26,22,21,28,24,28,34,39,33,29,12,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,28,53,42,36,36,42,51,74,92,93,77,62,51,42,36,37,45,55,67,86,99,92,80,64,51,40,39,46,58,69,75,83,50,25,16,16,34,31,35,29,33,50,100,95,48,40,18,18,18,25,61,85,96,55,29,10,5,5,4,14,51,36,30,31,24,31,68,57,13,12,12,54,67,80,43,22,22,65,56,22,17,14,6,0,0,0,0,0,0,0,7,33,47,52,64,72,51,53,44,39,21,10,10,21,39,48,47,54,99,99,69,23,21,19,26,32,40,40,47,28,27,27,23,10,6,5,3,0,0],
};

export const VAULT_MAKER_VOICE: VaultRecordedVoice = {
  clip: "cutscenes/vault-6-caelan-maker",
  duration: 6.06,
  captions: [{ at: 0, text: "Your time is short, young man." }, { at: 2.76, text: "Let me send you back to your..." }, { at: 5.0, text: "...MAKER!" }],
  mouth: [0,1,22,30,41,60,67,73,59,41,39,30,16,11,11,13,98,89,33,22,18,17,18,54,79,92,92,90,81,64,50,39,36,39,50,64,67,69,61,49,49,50,43,41,50,60,75,87,95,78,55,47,38,31,29,49,59,55,47,36,31,15,8,6,3,3,3,20,70,84,37,25,21,15,14,55,47,41,24,21,16,17,20,37,41,44,35,34,34,41,41,47,43,36,33,20,16,10,10,10,13,21,23,25,18,13,12,29,23,13,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,28,35,40,44,75,59,21,9,6,6,31,47,43,45,54,61,72,91,100,87,67,55,45,40,35,58,64,76,60,62,60,64,51,47,41,48,57,68,82,93,95,34,12,0,0,0,0,0,0,21,95,100,76,22,20,31,28,7,0,0,26,28,0,0,19,73,59,32,17,18,46,55,60,35,25,23,30,44,49,36,52,39,64,74,80,49,48,29,25,16,16,19,25,30,47,38,33,6,3,2,0,0,0,0,0,0,0,0,7,30,35,32,31,37,47,45,36,38,49,49,56,64,54,47,38,39,47,39,42,26,0,0,0,55,47,45,33,39,74,83,81,65,40,35,28,27,31,32,39,23,15,12,11,1,0,0,0,0,0],
};

export function vaultRecordedFrame(voice: VaultRecordedVoice, time: number) {
  if (time < 0 || time >= voice.duration) return { caption: "", mouth: 0 };
  let caption = "";
  for (const c of voice.captions) {
    if (time >= c.at) caption = c.text;
    else break;
  }
  return { caption, mouth: (voice.mouth[Math.floor(time * 50)] ?? 0) / 100 };
}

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
  syncedVoice?: VaultRecordedVoice;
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
    dur: 5.45,
    syncedVoice: VAULT_OPENING_VOICE,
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
    say: "Your time is short, young man. Let me send you back to your... MAKER!",
    dur: 6.31,
    syncedVoice: VAULT_MAKER_VOICE,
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
export function stepVaultAmbush(state: VaultAmbushState, dt: number, sync?: VaultVoiceSync | null): VaultAmbushFrame {
  let enteredBeat: number | null = null;
  if (state.totalT === 0 && state.beatIndex === 0 && state.beatT === 0) {
    enteredBeat = 0;
  }
  let delta = Math.max(0, dt);
  const current = VAULT_AMBUSH_BEATS[state.beatIndex];
  if (current?.syncedVoice && sync) {
    if (sync.state === "loading") delta = 0;
    else if (sync.state === "playing") {
      // Follow the actual audio clock; only the audio's end releases this beat.
      delta = Math.max(0, Math.min(sync.time, current.syncedVoice.duration - 0.001) - state.beatT);
    } else if (sync.state === "ended") {
      delta += Math.max(0, current.syncedVoice.duration - state.beatT);
    }
  }
  state.beatT += delta;
  state.totalT += delta;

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
