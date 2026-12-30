/**
 * Pure rules for 2-player save-profile picking, independent per-half backpack & death/respawn,
 * and the Tag Mode mini-game (glowing red eyes + tag transfer + 5-second freeze & countdown).
 *
 * No Three.js and no DOM imports so Node unit tests can exercise every rule directly.
 */
import type { HeroLookPick } from "../looks";
import type { OutfitId, WeaponId } from "../types";

const FALLBACK_BOY_LOOK: HeroLookPick = {
  hair: "#d5ae6d", skin: "#e8b898", eyes: "#4a2e18", eyeShape: "sharp", lashes: "none", mouth: "cat", nose: "pointy",
  brows: "neutral", blush: "#e89088", blushAmt: 0, tunic: "#1f9d85", pants: "#4a3a5c", boots: "#5a3b22", cap: "#1f9d85",
  hairStyle: "parted", freckles: false, blushOn: false, legH: 1,
};
const FALLBACK_WEAPON: WeaponId = "reed";
const FALLBACK_OUTFIT: OutfitId = "academy";
import type { HeroOutfitId } from "../heroOutfits";
import type { SplitLayout } from "./splitCoopRules";

// =====================================================================================================================
// 1. 2-Player Save-Profile Picker
// =====================================================================================================================

export type SaveDataLike = {
  heroName: string;
  heroGender?: "boy" | "girl";
  heroLook?: HeroLookPick;
  weapon?: WeaponId;
  ownedWeapons?: WeaponId[];
  outfit?: OutfitId;
  ownedOutfits?: OutfitId[];
  heroOutfit?: HeroOutfitId | "";
  wearSuit?: "" | "water" | "heat";
  hasSword?: boolean;
  hasShield?: boolean;
  hasBow?: boolean;
  hasAxe?: boolean;
  hasBombs?: boolean;
  hasGlider?: boolean;
  hasWaterSuit?: boolean;
  hasHeatSuit?: boolean;
  arrows?: number;
  arrowsMax?: number;
  holding?: string;
  quests?: Record<string, number>;
  wood?: number;
  rocks?: number;
  parts?: Record<string, number>;
  pantry?: Record<string, number>;
  apples?: number;
  mushrooms?: number;
  fish?: number;
  cooked?: number;
  hp?: number;
  xp?: number;
  heartsExtra?: number;
  coins?: number;
};

export type FileSlotLike =
  | { empty: true }
  | { empty: false; name: string; hearts: number; worlds: number; hasSword: boolean; data: SaveDataLike };

export type P2ProfileInfo = {
  slotIndex: number;
  heroName: string;
  heroGender: "boy";
  heroLook: HeroLookPick;
  weapon: WeaponId;
  ownedWeapons: WeaponId[];
  outfit: OutfitId;
  ownedOutfits: OutfitId[];
  heroOutfit: HeroOutfitId | "";
  wearSuit: "" | "water" | "heat";
  hasSword: boolean;
  hasShield: boolean;
  hasBow: boolean;
  hasAxe: boolean;
  hasBombs: boolean;
  hasWaterSuit: boolean;
  hasHeatSuit: boolean;
  arrows: number;
  arrowsMax: number;
  holding: "none" | "sword" | "bow" | "axe";
  quests: Record<string, number>;
  wood: number;
  rocks: number;
  parts: Record<string, number>;
  pantry: Record<string, number>;
  apples: number;
  mushrooms: number;
  fish: number;
  cooked: number;
  hp: number;
  maxHp: number;
  coins: number;
};

function partnerLook(data: SaveDataLike): HeroLookPick {
  const look = { ...FALLBACK_BOY_LOOK, ...data.heroLook };
  if ((data.heroGender as string | undefined) === "girl") {
    look.lashes = FALLBACK_BOY_LOOK.lashes;
    look.nose = FALLBACK_BOY_LOOK.nose;
    look.blush = FALLBACK_BOY_LOOK.blush;
    look.blushAmt = 0.12;
  }
  if (["long", "braid", "pony", "twins", "bob"].includes(look.hairStyle)) look.hairStyle = FALLBACK_BOY_LOOK.hairStyle;
  return look;
}

export function profileMaxHp(data: SaveDataLike): number {
  const base = 12 + Math.max(0, Math.floor((data.heartsExtra ?? 0) * 4));
  return Math.max(12, Math.min(80, base));
}

export function profileFromSaveData(slotIndex: number, data: SaveDataLike): P2ProfileInfo {
  const fallbackLook = FALLBACK_BOY_LOOK;
  const maxHp = profileMaxHp(data);
  const rawHp = typeof data.hp === "number" && Number.isFinite(data.hp) && data.hp > 0 ? data.hp : maxHp;
  const rawHold = data.holding;
  const holding: P2ProfileInfo["holding"] =
    rawHold === "sword" || rawHold === "bow" || rawHold === "axe" || rawHold === "none"
      ? rawHold
      : data.hasSword !== false
        ? "sword"
        : "none";
  const wearSuit: "" | "water" | "heat" =
    data.wearSuit === "water" || data.wearSuit === "heat" ? data.wearSuit : "";
  return {
    slotIndex,
    heroName: (data.heroName || "Player 2").trim() || "Player 2",
    heroGender: "boy",
    heroLook: data.heroLook && typeof data.heroLook === "object" ? partnerLook(data) : { ...fallbackLook },
    weapon: data.weapon ?? FALLBACK_WEAPON,
    ownedWeapons: Array.isArray(data.ownedWeapons) && data.ownedWeapons.length ? [...data.ownedWeapons] : [data.weapon ?? FALLBACK_WEAPON],
    outfit: data.outfit ?? FALLBACK_OUTFIT,
    ownedOutfits: Array.isArray(data.ownedOutfits) && data.ownedOutfits.length ? [...data.ownedOutfits] : [data.outfit ?? FALLBACK_OUTFIT],
    heroOutfit: data.heroOutfit ?? "",
    wearSuit,
    hasSword: Boolean(data.hasSword),
    hasShield: Boolean(data.hasShield),
    hasBow: Boolean(data.hasBow),
    hasAxe: Boolean(data.hasAxe),
    hasBombs: data.hasBombs !== false,
    hasWaterSuit: Boolean(data.hasWaterSuit),
    hasHeatSuit: Boolean(data.hasHeatSuit),
    arrows: Math.max(0, Math.floor(data.arrows ?? 0)),
    arrowsMax: Math.max(30, Math.floor(data.arrowsMax ?? 30)),
    holding,
    quests: data.quests ? { ...data.quests } : {},
    wood: Math.max(0, Math.floor(data.wood ?? 0)),
    rocks: Math.max(0, Math.floor(data.rocks ?? 0)),
    parts: data.parts ? { ...data.parts } : {},
    pantry: data.pantry ? { ...data.pantry } : {},
    apples: Math.max(0, Math.floor(data.apples ?? 0)),
    mushrooms: Math.max(0, Math.floor(data.mushrooms ?? 0)),
    fish: Math.max(0, Math.floor(data.fish ?? 0)),
    cooked: Math.max(0, Math.floor(data.cooked ?? 0)),
    hp: Math.min(maxHp, Math.max(1, rawHp)),
    maxHp,
    coins: Math.max(0, Math.floor(data.coins ?? 0)),
  };
}

/** NUM-114: Resolve the outfit kit string for HeroLookCtx.outfitOverride ("suit-water" | "suit-heat" | HeroOutfitId | ""). */
export function p2VisualOutfitId(profile: P2ProfileInfo | null | undefined): string {
  if (!profile) return "";
  if (profile.wearSuit) return `suit-${profile.wearSuit}`;
  return profile.heroOutfit || "";
}

/** NUM-114: Equip a hero outfit or temple suit on P2 and return the updated profile + save patch. */
export function equipP2Outfit(
  profile: P2ProfileInfo,
  heroOutfit: HeroOutfitId | "",
  wearSuit: "" | "water" | "heat" = "",
): { profile: P2ProfileInfo; patch: Partial<SaveDataLike> } {
  const next: P2ProfileInfo = { ...profile, heroOutfit, wearSuit };
  return { profile: next, patch: { heroOutfit, wearSuit } };
}

export type P2FoodKind = "apples" | "mushrooms" | "fish" | "cooked";
export const P2_FOOD_HEAL: Record<P2FoodKind, number> = { apples: 4, mushrooms: 4, fish: 6, cooked: 12 };

/** NUM-114: Eat one food item from P2's backpack, healing HP and returning the updated profile + save patch. */
export function eatP2Food(
  profile: P2ProfileInfo,
  kind: P2FoodKind,
  currentHp: number,
  maxHp: number,
): { ok: boolean; profile: P2ProfileInfo; nextHp: number; patch: Partial<SaveDataLike> } {
  const count = profile[kind] ?? 0;
  if (count <= 0) return { ok: false, profile, nextHp: currentHp, patch: {} };
  const nextCount = Math.max(0, count - 1);
  const nextHp = Math.min(maxHp, currentHp + P2_FOOD_HEAL[kind]);
  const next: P2ProfileInfo = { ...profile, [kind]: nextCount, hp: nextHp };
  return { ok: true, profile: next, nextHp, patch: { [kind]: nextCount, hp: nextHp } };
}

/** NUM-114: Spend arrows when P2 fires their bow, returning the updated profile + save patch. */
export function consumeP2Arrow(
  profile: P2ProfileInfo,
  cost = 1,
): { ok: boolean; profile: P2ProfileInfo; patch: Partial<SaveDataLike> } {
  const need = Math.max(1, Math.floor(cost));
  if (!profile.hasBow || profile.arrows < need) {
    return { ok: false, profile, patch: {} };
  }
  const nextArrows = Math.max(0, profile.arrows - need);
  const next: P2ProfileInfo = { ...profile, arrows: nextArrows };
  return { ok: true, profile: next, patch: { arrows: nextArrows } };
}

export type EligibleP2Slots = {
  filled: { slotIndex: number; profile: P2ProfileInfo; worlds: number }[];
  empty: number[];
};

/** Lists all save slots that Player 2 can join with (never Player 1's active slot). */
export function eligibleP2Slots(slots: readonly FileSlotLike[], p1SlotIndex: number): EligibleP2Slots {
  const filled: EligibleP2Slots["filled"] = [];
  const empty: number[] = [];
  for (let i = 0; i < slots.length; i++) {
    if (i === p1SlotIndex) continue;
    const s = slots[i];
    if (!s || s.empty) {
      empty.push(i);
    } else {
      filled.push({ slotIndex: i, profile: profileFromSaveData(i, s.data), worlds: s.worlds });
    }
  }
  return { filled, empty };
}

export type P2SlotValidation =
  | { ok: true; profile: P2ProfileInfo }
  | { ok: false; reason: "same_as_p1" | "out_of_range" | "empty_slot"; message: string };

/** Enforces that Player 2 picks a DIFFERENT real save profile from Player 1. */
export function validateP2SlotChoice(
  slots: readonly FileSlotLike[],
  p1SlotIndex: number,
  chosenSlotIndex: number,
): P2SlotValidation {
  if (!Number.isInteger(chosenSlotIndex) || chosenSlotIndex < 0 || chosenSlotIndex >= slots.length) {
    return { ok: false, reason: "out_of_range", message: "Choose a valid save slot for Player 2." };
  }
  if (chosenSlotIndex === p1SlotIndex) {
    return {
      ok: false,
      reason: "same_as_p1",
      message: "Player 2 must pick a different save profile than Player 1.",
    };
  }
  const slot = slots[chosenSlotIndex];
  if (!slot || slot.empty) {
    return {
      ok: false,
      reason: "empty_slot",
      message: "That slot is empty. Create a new hero profile in it first.",
    };
  }
  return { ok: true, profile: profileFromSaveData(chosenSlotIndex, slot.data) };
}

// =====================================================================================================================
// 2. Independent Per-Half Backpack & Per-Player Death / Respawn
// =====================================================================================================================

export type SplitPlayerId = "p1" | "p2";
export const SPLIT_RESPAWN_SECONDS = 3.0;

export type SplitPlayerUiState = {
  backpackOpen: boolean;
  dead: boolean;
  respawnTimer: number;
  hp: number;
  maxHp: number;
  respawns: number;
};

export type SplitIndependentState = {
  p1: SplitPlayerUiState;
  p2: SplitPlayerUiState;
};

export function createSplitUiState(
  p1Hp = 12,
  p1MaxHp = 12,
  p2Hp = 12,
  p2MaxHp = 12,
): SplitIndependentState {
  return {
    p1: { backpackOpen: false, dead: false, respawnTimer: 0, hp: p1Hp, maxHp: p1MaxHp, respawns: 0 },
    p2: { backpackOpen: false, dead: false, respawnTimer: 0, hp: p2Hp, maxHp: p2MaxHp, respawns: 0 },
  };
}

/** Toggle ONLY one player's backpack; never pauses or modifies the other player. */
export function setPlayerBackpackOpen(
  state: SplitIndependentState,
  player: SplitPlayerId,
  open: boolean,
): SplitIndependentState {
  const cur = state[player];
  if (cur.dead && open) return state;
  return {
    ...state,
    [player]: { ...cur, backpackOpen: open },
  };
}

export function togglePlayerBackpack(
  state: SplitIndependentState,
  player: SplitPlayerId,
): SplitIndependentState {
  return setPlayerBackpackOpen(state, player, !state[player].backpackOpen);
}

/** Only THAT player's movement/combat input is blocked while their backpack is open or they are dead. */
export function isPlayerInputBlocked(state: SplitIndependentState, player: SplitPlayerId): boolean {
  const s = state[player];
  return s.backpackOpen || s.dead;
}

/** Damage one player in 2P; if HP reaches 0, ONLY that player dies and starts their independent respawn timer. */
export function damageSplitPlayer(
  state: SplitIndependentState,
  player: SplitPlayerId,
  amount: number,
  respawnSeconds = SPLIT_RESPAWN_SECONDS,
): SplitIndependentState {
  const cur = state[player];
  if (cur.dead || amount <= 0) return state;
  const nextHp = Math.max(0, cur.hp - amount);
  if (nextHp <= 0) {
    return {
      ...state,
      [player]: {
        ...cur,
        hp: 0,
        dead: true,
        backpackOpen: false,
        respawnTimer: respawnSeconds,
      },
    };
  }
  return {
    ...state,
    [player]: { ...cur, hp: nextHp },
  };
}

/** Step respawn timers independently for each player. */
export function stepSplitRespawn(
  state: SplitIndependentState,
  dt: number,
): { state: SplitIndependentState; respawned: SplitPlayerId[] } {
  const respawned: SplitPlayerId[] = [];
  const stepOne = (id: SplitPlayerId, s: SplitPlayerUiState): SplitPlayerUiState => {
    if (!s.dead) return s;
    const left = Math.max(0, s.respawnTimer - Math.max(0, dt));
    if (left <= 0) {
      respawned.push(id);
      return { ...s, dead: false, respawnTimer: 0, hp: s.maxHp, respawns: s.respawns + 1 };
    }
    return { ...s, respawnTimer: left };
  };
  const nextP1 = stepOne("p1", state.p1);
  const nextP2 = stepOne("p2", state.p2);
  if (nextP1 === state.p1 && nextP2 === state.p2) return { state, respawned };
  return { state: { p1: nextP1, p2: nextP2 }, respawned };
}

export function respawnSplitPlayerNow(
  state: SplitIndependentState,
  player: SplitPlayerId,
): SplitIndependentState {
  const cur = state[player];
  if (!cur.dead) return state;
  return {
    ...state,
    [player]: { ...cur, dead: false, respawnTimer: 0, hp: cur.maxHp, respawns: cur.respawns + 1 },
  };
}

export type HalfBox = { top: string; left: string; width: string; height: string };

/** Strict CSS box for rendering a player's backpack or respawn screen strictly inside their own split-screen half. */
export function halfViewportBox(player: SplitPlayerId, layout: SplitLayout): HalfBox {
  if (layout === "side") {
    return player === "p1"
      ? { top: "0%", left: "0%", width: "50%", height: "100%" }
      : { top: "0%", left: "50%", width: "50%", height: "100%" };
  }
  return player === "p1"
    ? { top: "0%", left: "0%", width: "100%", height: "50%" }
    : { top: "50%", left: "0%", width: "100%", height: "50%" };
}

export type Vec3Lite = { x: number; y: number; z: number };

// =====================================================================================================================
// 4. Tag Mode Mini-Game (Glowing Red Eyes + Tag Transfer + 5-Second Freeze & Countdown)
// =====================================================================================================================

export const TAG_TOUCH_RADIUS = 1.15;
export const TAG_FREEZE_SECONDS = 5.0;

export type TagModeState = {
  active: boolean;
  tagger: string;
  frozenPlayer: string | null;
  freezeLeft: number;
  tagCount: number;
};

/** Serializable packet for online multiplayer (P2P data channel). */
export type TagModePacket = {
  type: "tag_mode";
  active: boolean;
  tagger: string;
  frozenPlayer: string | null;
  freezeLeft: number;
  tagCount: number;
};

export function createTagModeState(initialTagger = "p1"): TagModeState {
  return {
    active: false,
    tagger: initialTagger,
    frozenPlayer: null,
    freezeLeft: 0,
    tagCount: 0,
  };
}

export function toggleTagMode(state: TagModeState, on: boolean, initialTagger = "p1"): TagModeState {
  if (!on) {
    return { active: false, tagger: state.tagger, frozenPlayer: null, freezeLeft: 0, tagCount: 0 };
  }
  return {
    active: true,
    tagger: initialTagger,
    frozenPlayer: null,
    freezeLeft: 0,
    tagCount: 0,
  };
}

/** True ONLY for the current tagger ("It") while Tag Mode is active — drives the glowing red eyes! */
export function isPlayerTagger(state: TagModeState, playerId: string): boolean {
  return state.active && state.tagger === playerId;
}

/** True while the newly tagged player is frozen in place for 5 seconds. */
export function isPlayerTagFrozen(state: TagModeState, playerId: string): boolean {
  return state.active && state.frozenPlayer === playerId && state.freezeLeft > 0;
}

/** Whole-second countdown (5..1, or 0 when not frozen) for the HUD indicator. */
export function tagFreezeCountdown(state: TagModeState, playerId: string): number {
  if (!isPlayerTagFrozen(state, playerId)) return 0;
  return Math.max(1, Math.min(Math.ceil(TAG_FREEZE_SECONDS), Math.ceil(state.freezeLeft)));
}

export function stepTagMode(
  state: TagModeState,
  players: Record<string, Vec3Lite>,
  dt: number,
  touchRadius = TAG_TOUCH_RADIUS,
): { state: TagModeState; tagged: { from: string; to: string } | null } {
  if (!state.active) return { state, tagged: null };

  let frozenPlayer = state.frozenPlayer;
  let freezeLeft = state.freezeLeft;
  if (frozenPlayer && freezeLeft > 0) {
    freezeLeft = Math.max(0, freezeLeft - Math.max(0, dt));
    if (freezeLeft <= 0) {
      frozenPlayer = null;
      freezeLeft = 0;
    }
  }

  // While the current tagger is still frozen in their 5-second head-start countdown, they cannot tag anyone.
  if (frozenPlayer === state.tagger && freezeLeft > 0) {
    return {
      state: { ...state, frozenPlayer, freezeLeft },
      tagged: null,
    };
  }

  const taggerPos = players[state.tagger];
  if (!taggerPos) {
    return { state: { ...state, frozenPlayer, freezeLeft }, tagged: null };
  }

  for (const [id, pos] of Object.entries(players)) {
    if (id === state.tagger) continue;
    const d = Math.hypot(pos.x - taggerPos.x, pos.z - taggerPos.z);
    const dy = Math.abs(pos.y - taggerPos.y);
    if (Number.isFinite(d) && d <= touchRadius && dy < 1.8) {
      const next: TagModeState = {
        active: true,
        tagger: id,
        frozenPlayer: id,
        freezeLeft: TAG_FREEZE_SECONDS,
        tagCount: state.tagCount + 1,
      };
      return { state: next, tagged: { from: state.tagger, to: id } };
    }
  }

  if (frozenPlayer !== state.frozenPlayer || freezeLeft !== state.freezeLeft) {
    return { state: { ...state, frozenPlayer, freezeLeft }, tagged: null };
  }
  return { state, tagged: null };
}
