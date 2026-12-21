/**
 * Pure rules for 2-player save-profile picking, independent per-half backpack & death/respawn,
 * interactive synced partner emotes (2P split-screen + online multiplayer ready),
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
const FALLBACK_GIRL_LOOK: HeroLookPick = {
  hair: "#8a4a26", skin: "#f1c9a5", eyes: "#24345e", eyeShape: "round", lashes: "short", mouth: "smile", nose: "round",
  brows: "neutral", blush: "#e89088", blushAmt: 0.3, tunic: "#9a82c8", pants: "#4a3a5c", boots: "#5a3b22", cap: "#9a82c8",
  hairStyle: "braid", freckles: false, blushOn: true, legH: 1,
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
  heroGender: "boy" | "girl";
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

export function profileMaxHp(data: SaveDataLike): number {
  const base = 12 + Math.max(0, Math.floor((data.heartsExtra ?? 0) * 4));
  return Math.max(12, Math.min(80, base));
}

export function profileFromSaveData(slotIndex: number, data: SaveDataLike): P2ProfileInfo {
  const gender: "boy" | "girl" = data.heroGender === "girl" ? "girl" : "boy";
  const fallbackLook = gender === "girl" ? FALLBACK_GIRL_LOOK : FALLBACK_BOY_LOOK;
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
    heroGender: gender,
    heroLook: data.heroLook ? { ...fallbackLook, ...data.heroLook } : { ...fallbackLook },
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

// =====================================================================================================================
// 3. Interactive Partner Emotes (2P Split-Screen + Online Multiplayer Ready)
// =====================================================================================================================

export type PartnerEmoteId = "hug" | "highfive" | "circle_dance" | "backflip_over";

export type PartnerEmoteDef = {
  id: PartnerEmoteId;
  label: string;
  shortLabel: string;
  icon: string;
  duration: number;
  accent: string;
  peakU: number;
};

export const PARTNER_EMOTES: readonly PartnerEmoteDef[] = Object.freeze([
  { id: "hug", label: "Hug", shortLabel: "Hug", icon: "🤗", duration: 2.2, accent: "#ff8fb1", peakU: 0.45 },
  { id: "highfive", label: "Jump-up High Five", shortLabel: "High Five", icon: "🙌", duration: 1.6, accent: "#ffd54a", peakU: 0.5 },
  { id: "circle_dance", label: "Circle Dance", shortLabel: "Circle Dance", icon: "💃", duration: 3.2, accent: "#4be8c8", peakU: 0.5 },
  { id: "backflip_over", label: "Backflip Over", shortLabel: "Backflip Over", icon: "🤸", duration: 1.9, accent: "#a88bff", peakU: 0.5 },
]);

export const PARTNER_EMOTE_RANGE = 3.2;

export type Vec3Lite = { x: number; y: number; z: number };

export function partnerEmoteDef(id: PartnerEmoteId): PartnerEmoteDef {
  return PARTNER_EMOTES.find((e) => e.id === id) ?? PARTNER_EMOTES[0]!;
}

/** Whether two players are close enough (and able) to pop up the interactive partner emote picker. */
export function canOfferPartnerEmote(
  a: Vec3Lite,
  b: Vec3Lite,
  opts?: { aDead?: boolean; bDead?: boolean; activeEmote?: boolean; range?: number },
): boolean {
  if (opts?.aDead || opts?.bDead || opts?.activeEmote) return false;
  const maxR = opts?.range ?? PARTNER_EMOTE_RANGE;
  const d = Math.hypot(a.x - b.x, a.z - b.z);
  const dy = Math.abs(a.y - b.y);
  return Number.isFinite(d) && d <= maxR && dy < 1.8;
}

export type PartnerEmoteSession = {
  id: PartnerEmoteId;
  initiator: string;
  partner: string;
  elapsed: number;
  duration: number;
  midX: number;
  midY: number;
  midZ: number;
  /** Direction from initiator (A) to partner (B) in XZ plane: atan2(dx, dz). */
  axisYaw: number;
  burstFired: boolean;
  active: boolean;
};

/** Serializable packet for online multiplayer (P2P data channel) so remote peers can trigger the exact same synced emote. */
export type PartnerEmotePacket = {
  type: "partner_emote";
  id: PartnerEmoteId;
  initiator: string;
  partner: string;
  midX: number;
  midY: number;
  midZ: number;
  axisYaw: number;
};

export function startPartnerEmote(
  id: PartnerEmoteId,
  initiator: string,
  partner: string,
  posA: Vec3Lite,
  posB: Vec3Lite,
): PartnerEmoteSession {
  const def = partnerEmoteDef(id);
  const dx = posB.x - posA.x;
  const dz = posB.z - posA.z;
  const axisYaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : 0;
  return {
    id,
    initiator,
    partner,
    elapsed: 0,
    duration: def.duration,
    midX: (posA.x + posB.x) * 0.5,
    midY: Math.min(posA.y, posB.y),
    midZ: (posA.z + posB.z) * 0.5,
    axisYaw,
    burstFired: false,
    active: true,
  };
}

export function emoteToPacket(s: PartnerEmoteSession): PartnerEmotePacket {
  return {
    type: "partner_emote",
    id: s.id,
    initiator: s.initiator,
    partner: s.partner,
    midX: s.midX,
    midY: s.midY,
    midZ: s.midZ,
    axisYaw: s.axisYaw,
  };
}

export function emoteFromPacket(p: PartnerEmotePacket): PartnerEmoteSession {
  const def = partnerEmoteDef(p.id);
  return {
    id: p.id,
    initiator: p.initiator,
    partner: p.partner,
    elapsed: 0,
    duration: def.duration,
    midX: p.midX,
    midY: p.midY,
    midZ: p.midZ,
    axisYaw: p.axisYaw,
    burstFired: false,
    active: true,
  };
}

export function stepPartnerEmote(
  session: PartnerEmoteSession | null,
  dt: number,
): { session: PartnerEmoteSession | null; completed: boolean; burstEvent: PartnerEmoteId | null } {
  if (!session || !session.active) return { session: null, completed: false, burstEvent: null };
  const def = partnerEmoteDef(session.id);
  const elapsed = session.elapsed + Math.max(0, dt);
  const u = elapsed / Math.max(0.01, session.duration);
  let burstEvent: PartnerEmoteId | null = null;
  let burstFired = session.burstFired;
  if (!burstFired && u >= def.peakU) {
    burstFired = true;
    burstEvent = session.id;
  }
  if (elapsed >= session.duration) {
    return { session: null, completed: true, burstEvent };
  }
  return {
    session: { ...session, elapsed, burstFired },
    completed: false,
    burstEvent,
  };
}

export type EmoteHeroPose = {
  x: number;
  y: number;
  z: number;
  /** Facing angle in +Z forward convention (atan2(dx, dz)). */
  yaw: number;
  /** Forward/backward pitch (e.g. -2*PI for a full backflip). */
  pitch: number;
  lArmX: number;
  rArmX: number;
  lArmZ: number;
  rArmZ: number;
  lLegX: number;
  rLegX: number;
  torsoBob: number;
};

/** Computes synchronized world positions and limb poses for both heroes during a partner emote. */
export function samplePartnerEmotePoses(session: PartnerEmoteSession): { a: EmoteHeroPose; b: EmoteHeroPose } {
  const u = Math.max(0, Math.min(1, session.elapsed / Math.max(0.01, session.duration)));
  const sx = Math.sin(session.axisYaw);
  const sz = Math.cos(session.axisYaw);
  const faceB = session.axisYaw;
  const faceA = session.axisYaw + Math.PI;

  if (session.id === "hug") {
    // Smoothly step close together, wrap arms around each other, sway gently, then step back slightly.
    const env = Math.sin(u * Math.PI);
    const halfDist = 0.72 - 0.32 * env;
    const sway = Math.sin(u * Math.PI * 4) * 0.08 * env;
    const armReach = -1.35 * env;
    const armWrap = 0.45 * env;
    return {
      a: {
        x: session.midX - sx * halfDist,
        y: session.midY,
        z: session.midZ - sz * halfDist,
        yaw: faceB + sway,
        pitch: 0.1 * env,
        lArmX: armReach,
        rArmX: armReach,
        lArmZ: armWrap,
        rArmZ: -armWrap,
        lLegX: 0,
        rLegX: 0,
        torsoBob: 0.03 * Math.abs(Math.sin(u * Math.PI * 4)) * env,
      },
      b: {
        x: session.midX + sx * halfDist,
        y: session.midY,
        z: session.midZ + sz * halfDist,
        yaw: faceA - sway,
        pitch: 0.1 * env,
        lArmX: armReach,
        rArmX: armReach,
        lArmZ: armWrap,
        rArmZ: -armWrap,
        lLegX: 0,
        rLegX: 0,
        torsoBob: 0.03 * Math.abs(Math.sin(u * Math.PI * 4)) * env,
      },
    };
  }

  if (session.id === "highfive") {
    // Crouch (0..0.18), leap up & slap right hands at apex (0.5), land cleanly (0.85..1).
    const halfDist = 0.56;
    let dy = 0;
    let crouch = 0;
    let rArm = 0;
    let lArm = 0;
    let leg = 0;
    if (u < 0.18) {
      crouch = Math.sin((u / 0.18) * Math.PI * 0.5) * 0.14;
      rArm = 0.35 * (u / 0.18);
    } else if (u < 0.85) {
      const ju = (u - 0.18) / 0.67;
      dy = Math.sin(ju * Math.PI) * 1.15;
      const slap = Math.sin(ju * Math.PI);
      rArm = -2.85 * slap;
      lArm = -0.7 * slap;
      leg = 0.45 * slap;
    } else {
      const lu = (u - 0.85) / 0.15;
      crouch = Math.sin((1 - lu) * Math.PI * 0.5) * 0.1;
    }
    return {
      a: {
        x: session.midX - sx * halfDist,
        y: session.midY + dy,
        z: session.midZ - sz * halfDist,
        yaw: faceB,
        pitch: 0,
        lArmX: lArm,
        rArmX: rArm,
        lArmZ: -0.25,
        rArmZ: 0.15,
        lLegX: leg,
        rLegX: -leg * 0.6,
        torsoBob: -crouch,
      },
      b: {
        x: session.midX + sx * halfDist,
        y: session.midY + dy,
        z: session.midZ + sz * halfDist,
        yaw: faceA,
        pitch: 0,
        lArmX: lArm,
        rArmX: rArm,
        lArmZ: -0.25,
        rArmZ: 0.15,
        lLegX: leg,
        rLegX: -leg * 0.6,
        torsoBob: -crouch,
      },
    };
  }

  if (session.id === "circle_dance") {
    // Grab both hands & orbit around the midpoint for 2 joyful revolutions with skipping hops.
    const r = 0.72;
    const spin = u * Math.PI * 4;
    const angA = session.axisYaw + Math.PI + spin;
    const angB = session.axisYaw + spin;
    const hop = Math.abs(Math.sin(u * Math.PI * 8)) * 0.24;
    const step = Math.sin(u * Math.PI * 8) * 0.55;
    return {
      a: {
        x: session.midX + Math.sin(angA) * r,
        y: session.midY + hop,
        z: session.midZ + Math.cos(angA) * r,
        yaw: angB,
        pitch: -0.08,
        lArmX: -1.35,
        rArmX: -1.35,
        lArmZ: 0.22,
        rArmZ: -0.22,
        lLegX: step,
        rLegX: -step,
        torsoBob: 0.04 * Math.abs(Math.sin(u * Math.PI * 8)),
      },
      b: {
        x: session.midX + Math.sin(angB) * r,
        y: session.midY + hop,
        z: session.midZ + Math.cos(angB) * r,
        yaw: angA,
        pitch: -0.08,
        lArmX: -1.35,
        rArmX: -1.35,
        lArmZ: 0.22,
        rArmZ: -0.22,
        lLegX: -step,
        rLegX: step,
        torsoBob: 0.04 * Math.abs(Math.sin(u * Math.PI * 8)),
      },
    };
  }

  // "backflip_over": initiator A vaults cleanly over partner B's head with a full 360° backflip!
  const span = 1.05;
  const along = -span + u * (span * 2);
  const flipArc = Math.sin(u * Math.PI);
  const dyA = flipArc * 2.15;
  const pitchA = -u * Math.PI * 2;
  const duckB = flipArc * 0.22;
  const cheerB = u > 0.72 ? Math.sin(((u - 0.72) / 0.28) * Math.PI) : 0;
  return {
    a: {
      x: session.midX + sx * along,
      y: session.midY + dyA,
      z: session.midZ + sz * along,
      yaw: u > 0.85 ? faceA : faceB,
      pitch: pitchA,
      lArmX: -2.2 * flipArc,
      rArmX: -2.2 * flipArc,
      lArmZ: -0.35,
      rArmZ: 0.35,
      lLegX: 0.85 * flipArc,
      rLegX: 0.85 * flipArc,
      torsoBob: 0,
    },
    b: {
      x: session.midX,
      y: session.midY + cheerB * 0.35,
      z: session.midZ,
      yaw: u > 0.5 ? faceB : faceA,
      pitch: 0.22 * flipArc,
      lArmX: cheerB > 0 ? -2.4 * cheerB : -0.5 * flipArc,
      rArmX: cheerB > 0 ? -2.4 * cheerB : -0.5 * flipArc,
      lArmZ: -0.3,
      rArmZ: 0.3,
      lLegX: 0,
      rLegX: 0,
      torsoBob: -duckB,
    },
  };
}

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
