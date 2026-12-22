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
  /** Forward/backward body pitch in +Z forward convention (e.g. -2*PI for a full backward somersault). */
  pitch: number;
  /** Upper-arm X in +Z convention (negative raises arm forward/up; rig negates for -Z). */
  lArmX: number;
  rArmX: number;
  /** Upper-arm Y twist (inward wrap for hug, outward open for balance). */
  lArmY: number;
  rArmY: number;
  /** Upper-arm Z splay/wrap. */
  lArmZ: number;
  rArmZ: number;
  /** Elbow bend (+X bends forearm forward/up toward chest/face). */
  lForeX: number;
  rForeX: number;
  /** Thigh X in +Z convention (negative lifts knee forward/up; rig negates for -Z). */
  lLegX: number;
  rLegX: number;
  /** Knee bend (-X bends shin backward/under thigh, e.g. -2.0 for tight backflip tuck). */
  lShinX: number;
  rShinX: number;
  /** Ankle tilt to keep soles level on bent knees. */
  lBootX: number;
  rBootX: number;
  /** Torso pitch/twist/sway in HeroProposalRig convention (+X leans back, -X leans forward). */
  torsoX: number;
  torsoY: number;
  torsoZ: number;
  /** Head pitch/turn/tilt (+X looks up, -X tucks chin). */
  headX: number;
  headY: number;
  headZ: number;
  torsoBob: number;
  /** Optional phase label for tests / QA ("crouch" | "launch" | "tuck" | "land" | etc.). */
  phase?: string;
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / Math.max(1e-5, b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Computes synchronized world positions and full multi-bone poses for both heroes during a partner emote. */
export function samplePartnerEmotePoses(session: PartnerEmoteSession): { a: EmoteHeroPose; b: EmoteHeroPose } {
  const u = clamp01(session.elapsed / Math.max(0.01, session.duration));
  const sx = Math.sin(session.axisYaw);
  const sz = Math.cos(session.axisYaw);
  const faceB = session.axisYaw;
  const faceA = session.axisYaw + Math.PI;

  if (session.id === "hug") {
    // NUM-120: Real warm shoulder-to-shoulder hug — approach cleanly to ~0.64m separation (never clipping inside
    // each other), reach both arms forward and wrap bent forearms around each other's shoulders/back, tilt heads
    // gently to opposite sides so foreheads never bonk, cozy sway, then step back smoothly.
    const inW = ss(0.0, 0.22, u);
    const outW = 1 - ss(0.76, 1.0, u);
    const hold = inW * outW;
    const stepStr = u < 0.22 ? Math.sin((u / 0.22) * Math.PI) : u > 0.76 ? Math.sin(((u - 0.76) / 0.24) * Math.PI) : 0;
    const halfDist = mix(0.78, 0.32, hold); // 0.64m total separation at peak (< 1.0m, zero body overlap)
    const sway = Math.sin(u * Math.PI * 5) * 0.08 * hold;
    const armReach = -1.38 * hold;
    const foreWrap = 1.48 * hold + 0.22 * (1 - hold);
    const armInY = 0.55 * hold;
    const armWrapZ = 0.42 * hold;
    const lean = -0.14 * hold;
    const kneeFlex = -0.14 * hold;
    const bob = -0.03 * hold + Math.abs(Math.sin(u * Math.PI * 5)) * 0.025 * hold;
    return {
      a: {
        x: session.midX - sx * halfDist,
        y: session.midY,
        z: session.midZ - sz * halfDist,
        yaw: faceB + sway * 0.6,
        pitch: 0.06 * hold,
        lArmX: armReach,
        rArmX: armReach - 0.14 * hold, // one arm slightly higher over shoulder, one around waist
        lArmY: -armInY,
        rArmY: armInY,
        lArmZ: armWrapZ,
        rArmZ: -armWrapZ,
        lForeX: foreWrap,
        rForeX: foreWrap,
        lLegX: stepStr * 0.32,
        rLegX: -stepStr * 0.24,
        lShinX: kneeFlex - stepStr * 0.25,
        rShinX: kneeFlex,
        lBootX: 0,
        rBootX: 0,
        torsoX: lean,
        torsoY: sway * 0.7,
        torsoZ: sway * 1.1,
        headX: -0.08 * hold,
        headY: 0.12 * hold,
        headZ: 0.22 * hold, // rest head gently to side of partner's shoulder
        torsoBob: bob,
        phase: u < 0.22 ? "approach" : u < 0.76 ? "embrace" : "release",
      },
      b: {
        x: session.midX + sx * halfDist,
        y: session.midY,
        z: session.midZ + sz * halfDist,
        yaw: faceA - sway * 0.6,
        pitch: 0.06 * hold,
        lArmX: armReach - 0.14 * hold,
        rArmX: armReach,
        lArmY: -armInY,
        rArmY: armInY,
        lArmZ: armWrapZ,
        rArmZ: -armWrapZ,
        lForeX: foreWrap,
        rForeX: foreWrap,
        lLegX: -stepStr * 0.24,
        rLegX: stepStr * 0.32,
        lShinX: kneeFlex,
        rShinX: kneeFlex - stepStr * 0.25,
        lBootX: 0,
        rBootX: 0,
        torsoX: lean,
        torsoY: -sway * 0.7,
        torsoZ: -sway * 1.1,
        headX: -0.08 * hold,
        headY: 0.12 * hold,
        headZ: 0.22 * hold, // same local side = opposite world side when facing each other!
        torsoBob: bob,
        phase: u < 0.22 ? "approach" : u < 0.76 ? "embrace" : "release",
      },
    };
  }

  if (session.id === "highfive") {
    // NUM-120: Real athletic jump-up high five — deep crouch, explosive leap with tucked knees, crisp palm slap at apex,
    // and knee-absorbing landing!
    const halfDist = 0.56;
    let dy = 0;
    let crouch = 0;
    let rArm = 0;
    let lArm = 0;
    let rFore = 0.24;
    let lFore = 0.24;
    let lLeg = 0;
    let rLeg = 0;
    let lShin = -0.08;
    let rShin = -0.08;
    let torsoX = 0;
    let torsoY = 0;
    let headX = 0;
    let phase = "crouch";
    if (u < 0.18) {
      const cu = ss(0, 0.18, u);
      crouch = cu * 0.24;
      rArm = 0.55 * cu;
      lArm = 0.45 * cu;
      rFore = 0.35 + 0.5 * cu;
      lFore = 0.35 + 0.4 * cu;
      lLeg = -0.52 * cu;
      rLeg = -0.52 * cu;
      lShin = -1.12 * cu;
      rShin = -1.12 * cu;
      torsoX = -0.26 * cu;
      headX = 0.22 * cu;
      phase = "crouch";
    } else if (u < 0.84) {
      const ju = (u - 0.18) / 0.66;
      const arc = Math.sin(ju * Math.PI);
      dy = arc * 1.28;
      const slap = Math.pow(arc, 0.75);
      rArm = -2.88 * slap;
      lArm = -0.85 * slap;
      rFore = 0.22 + (1 - slap) * 0.45;
      lFore = 0.65 * slap + 0.22;
      lLeg = -0.58 * slap;
      rLeg = 0.32 * slap;
      lShin = -0.95 * slap;
      rShin = -0.45 * slap;
      torsoX = 0.16 * slap;
      torsoY = -0.22 * slap;
      headX = 0.32 * slap;
      phase = "jump";
    } else {
      const lu = (u - 0.84) / 0.16;
      const absorb = Math.sin(lu * Math.PI);
      crouch = absorb * 0.2;
      rArm = -0.45 * (1 - lu);
      lArm = -0.25 * (1 - lu);
      rFore = 0.45;
      lFore = 0.45;
      lLeg = -0.42 * absorb;
      rLeg = -0.42 * absorb;
      lShin = -0.92 * absorb;
      rShin = -0.92 * absorb;
      torsoX = -0.18 * absorb;
      phase = "land";
    }
    const poseFor = (side: -1 | 1): EmoteHeroPose => ({
      x: session.midX + side * sx * halfDist,
      y: session.midY + dy,
      z: session.midZ + side * sz * halfDist,
      yaw: side < 0 ? faceB : faceA,
      pitch: 0,
      lArmX: lArm,
      rArmX: rArm,
      lArmY: 0,
      rArmY: -0.15,
      lArmZ: -0.32,
      rArmZ: 0.14,
      lForeX: lFore,
      rForeX: rFore,
      lLegX: lLeg,
      rLegX: rLeg,
      lShinX: lShin,
      rShinX: rShin,
      lBootX: crouch > 0.02 ? 0.35 : 0,
      rBootX: crouch > 0.02 ? 0.35 : 0,
      torsoX,
      torsoY,
      torsoZ: 0,
      headX,
      headY: 0,
      headZ: 0,
      torsoBob: -crouch,
      phase,
    });
    return { a: poseFor(-1), b: poseFor(1) };
  }

  if (session.id === "circle_dance") {
    // NUM-120: Joyful hand-in-hand skipping circle dance with bent elbows, alternating knee-lifts, and joyful bounce!
    const r = 0.72;
    const spin = u * Math.PI * 4;
    const angA = session.axisYaw + Math.PI + spin;
    const angB = session.axisYaw + spin;
    const beat = u * Math.PI * 8;
    const hop = Math.abs(Math.sin(beat)) * 0.28;
    const step = Math.sin(beat);
    const lLiftA = Math.max(0, step);
    const rLiftA = Math.max(0, -step);
    const headBob = Math.sin(beat * 2) * 0.12;
    const leanOut = 0.18;
    return {
      a: {
        x: session.midX + Math.sin(angA) * r,
        y: session.midY + hop,
        z: session.midZ + Math.cos(angA) * r,
        yaw: angB,
        pitch: -0.06,
        lArmX: -1.32,
        rArmX: -1.32,
        lArmY: -0.22,
        rArmY: 0.22,
        lArmZ: 0.22,
        rArmZ: -0.22,
        lForeX: 0.62,
        rForeX: 0.62,
        lLegX: -lLiftA * 0.78 + rLiftA * 0.28,
        rLegX: -rLiftA * 0.78 + lLiftA * 0.28,
        lShinX: -lLiftA * 1.15 - 0.12,
        rShinX: -rLiftA * 1.15 - 0.12,
        lBootX: 0,
        rBootX: 0,
        torsoX: leanOut,
        torsoY: step * 0.16,
        torsoZ: step * 0.1,
        headX: 0.12 + headBob,
        headY: 0,
        headZ: step * 0.14,
        torsoBob: 0.03 * Math.abs(step),
        phase: "dance",
      },
      b: {
        x: session.midX + Math.sin(angB) * r,
        y: session.midY + hop,
        z: session.midZ + Math.cos(angB) * r,
        yaw: angA,
        pitch: -0.06,
        lArmX: -1.32,
        rArmX: -1.32,
        lArmY: -0.22,
        rArmY: 0.22,
        lArmZ: 0.22,
        rArmZ: -0.22,
        lForeX: 0.62,
        rForeX: 0.62,
        lLegX: -rLiftA * 0.78 + lLiftA * 0.28,
        rLegX: -lLiftA * 0.78 + rLiftA * 0.28,
        lShinX: -rLiftA * 1.15 - 0.12,
        rShinX: -lLiftA * 1.15 - 0.12,
        lBootX: 0,
        rBootX: 0,
        torsoX: leanOut,
        torsoY: -step * 0.16,
        torsoZ: -step * 0.1,
        headX: 0.12 + headBob,
        headY: 0,
        headZ: -step * 0.14,
        torsoBob: 0.03 * Math.abs(step),
        phase: "dance",
      },
    };
  }

  // NUM-120: Real 4-phase athletic backflip ("backflip_over"):
  //   Phase 1 (0.00..0.16): Deep crouch / anticipation (knees deeply bent, arms swing back, torso dips).
  //   Phase 2 (0.16..0.30): Explosive big jump upward (legs snap straight, arms whip overhead, clears partner cleanly).
  //   Phase 3 (0.30..0.72): Tight midair curl-up / tuck (knees & shins pulled tight to chest, arms wrapped around shins,
  //                         head tucked, crisp full 2*PI backward somersault at peak height > 2.3m above crouched B).
  //   Phase 4 (0.72..1.00): Untuck, extend legs to meet the ground, stick the landing with knee-bend absorption!
  // Zero clipping: A stays clear at -span during crouch, rises above +1.6m before crossing B's deeply crouched position,
  // peaks at +2.38m directly overhead (2.7m vertical clearance from crouched B), and lands cleanly at +span!
  const span = 1.18;
  let along = -span;
  let dyA = 0;
  let pitchA = 0;
  let lArmX = 0, rArmX = 0, lArmZ = -0.22, rArmZ = 0.22, lForeX = 0.24, rForeX = 0.24;
  let lLegX = 0, rLegX = 0, lShinX = -0.08, rShinX = -0.08, lBootX = 0, rBootX = 0;
  let torsoX = 0, headX = 0, torsoBobA = 0;
  let phaseA: string = "crouch";

  if (u < 0.16) {
    // Phase 1: Deep athletic crouch / coil before takeoff
    const c = ss(0, 0.16, u);
    phaseA = "crouch";
    along = -span;
    dyA = 0;
    pitchA = 0;
    torsoBobA = -0.34 * c;
    torsoX = -0.32 * c;
    headX = 0.2 * c;
    lLegX = -0.78 * c;
    rLegX = -0.78 * c;
    lShinX = -1.42 * c;
    rShinX = -1.42 * c;
    lBootX = 0.62 * c;
    rBootX = 0.62 * c;
    lArmX = 0.85 * c; // arms swing down & back ready to explode up
    rArmX = 0.85 * c;
    lForeX = 0.28 + 0.35 * c;
    rForeX = 0.28 + 0.35 * c;
  } else if (u < 0.86) {
    // Phases 2 & 3 & early 4 (airborne arc from u=0.16 to u=0.86; apex at u=0.51)
    const airU = (u - 0.16) / 0.7; // 0..1 across full airborne flight
    // Smooth horizontal travel that moves cleanly from -span to +span while high in the air
    const travel = ss(0.05, 0.95, airU);
    along = mix(-span, span, travel);
    // High athletic parabolic arc: peaks at +2.38m around u = 0.51 (clears crouched partner by >1.4m!)
    dyA = 4 * airU * (1 - airU) * 2.38;
    // Crisp backward somersault concentrated through launch & tight tuck, finishing right before touchdown
    const spinU = ss(0.06, 0.88, airU);
    pitchA = -spinU * Math.PI * 2;

    if (u < 0.3) {
      // Phase 2: Big explosive launch — legs snap straight, arms whip overhead, chest opens back
      const lu = ss(0.16, 0.3, u);
      phaseA = "launch";
      lLegX = mix(-0.78, 0.18, lu);
      rLegX = mix(-0.78, 0.12, lu);
      lShinX = mix(-1.42, -0.18, lu);
      rShinX = mix(-1.42, -0.18, lu);
      lArmX = mix(0.85, -2.65, lu);
      rArmX = mix(0.85, -2.65, lu);
      lArmZ = mix(-0.22, -0.36, lu);
      rArmZ = mix(0.22, 0.36, lu);
      lForeX = mix(0.63, 0.32, lu);
      rForeX = mix(0.63, 0.32, lu);
      torsoX = mix(-0.32, 0.28, lu);
      headX = mix(0.2, 0.35, lu);
    } else if (u < 0.72) {
      // Phase 3: Tight midair curl-up / tuck ball! Knees pulled to chest, shins tucked, arms wrapped around shins!
      const tuckIn = ss(0.3, 0.4, u);
      const tuckOut = 1 - ss(0.62, 0.72, u);
      const tuck = tuckIn * tuckOut;
      phaseA = "tuck";
      lLegX = mix(0.15, -1.68, tuck);
      rLegX = mix(0.1, -1.68, tuck);
      lShinX = mix(-0.2, -2.08, tuck);
      rShinX = mix(-0.2, -2.08, tuck);
      lArmX = mix(-2.2, -1.42, tuck);
      rArmX = mix(-2.2, -1.42, tuck);
      lArmZ = mix(-0.32, 0.24, tuck); // pull arms inward around tucked knees
      rArmZ = mix(0.32, -0.24, tuck);
      lForeX = mix(0.35, 1.78, tuck); // elbows folded tightly across shins
      rForeX = mix(0.35, 1.78, tuck);
      torsoX = mix(0.22, -0.52, tuck); // curl spine into tight tuck ball
      headX = mix(0.25, -0.58, tuck); // tuck chin
    } else {
      // Early Phase 4: Untuck & extend legs down toward the landing spot
      const eu = ss(0.72, 0.86, u);
      phaseA = "untuck";
      lLegX = mix(-1.2, -0.28, eu);
      rLegX = mix(-1.2, -0.18, eu);
      lShinX = mix(-1.5, -0.35, eu);
      rShinX = mix(-1.5, -0.25, eu);
      lArmX = mix(-1.3, -0.75, eu);
      rArmX = mix(-1.3, -0.75, eu);
      lArmZ = mix(0.1, -0.58, eu); // flare arms out for balance
      rArmZ = mix(-0.1, 0.58, eu);
      lForeX = mix(1.2, 0.35, eu);
      rForeX = mix(1.2, 0.35, eu);
      torsoX = mix(-0.3, -0.12, eu);
      headX = mix(-0.3, 0.05, eu);
    }
  } else {
    // Phase 4: Stick the landing — knees absorb impact, arms balance, then stand tall!
    const lu = (u - 0.86) / 0.14;
    const absorb = Math.sin(lu * Math.PI);
    phaseA = "land";
    along = span;
    dyA = 0;
    pitchA = -Math.PI * 2;
    torsoBobA = -0.26 * absorb;
    torsoX = -0.22 * absorb;
    headX = 0.12 * absorb;
    lLegX = -0.58 * absorb;
    rLegX = -0.58 * absorb;
    lShinX = -1.12 * absorb;
    rShinX = -1.12 * absorb;
    lBootX = 0.48 * absorb;
    rBootX = 0.48 * absorb;
    lArmX = -0.55 * absorb;
    rArmX = -0.55 * absorb;
    lArmZ = -0.55 * absorb - 0.2 * (1 - absorb);
    rArmZ = 0.55 * absorb + 0.2 * (1 - absorb);
    lForeX = 0.35 + 0.25 * absorb;
    rForeX = 0.35 + 0.25 * absorb;
  }

  // Partner B: drops into a deep, safe crouch while A vaults high overhead, then pops up cheering on landing!
  const duckIn = ss(0.06, 0.22, u);
  const duckOut = 1 - ss(0.68, 0.82, u);
  const duck = duckIn * duckOut;
  const cheer = u > 0.78 ? Math.sin(clamp01((u - 0.78) / 0.22) * Math.PI) : 0;

  return {
    a: {
      x: session.midX + sx * along,
      y: session.midY + dyA,
      z: session.midZ + sz * along,
      yaw: u > 0.86 ? faceA : faceB,
      pitch: pitchA,
      lArmX,
      rArmX,
      lArmY: 0,
      rArmY: 0,
      lArmZ,
      rArmZ,
      lForeX,
      rForeX,
      lLegX,
      rLegX,
      lShinX,
      rShinX,
      lBootX,
      rBootX,
      torsoX,
      torsoY: 0,
      torsoZ: 0,
      headX,
      headY: 0,
      headZ: 0,
      torsoBob: torsoBobA,
      phase: phaseA,
    },
    b: {
      x: session.midX,
      y: session.midY + cheer * 0.38,
      z: session.midZ,
      yaw: u > 0.55 ? faceB : faceA,
      pitch: 0.14 * duck,
      lArmX: cheer > 0 ? -2.55 * cheer : -0.65 * duck,
      rArmX: cheer > 0 ? -2.55 * cheer : -0.65 * duck,
      lArmY: 0,
      rArmY: 0,
      lArmZ: -0.35 - cheer * 0.2,
      rArmZ: 0.35 + cheer * 0.2,
      lForeX: cheer > 0 ? 0.35 : 0.95 * duck + 0.22,
      rForeX: cheer > 0 ? 0.35 : 0.95 * duck + 0.22,
      lLegX: -0.75 * duck,
      rLegX: -0.75 * duck,
      lShinX: -1.45 * duck - cheer * 0.35,
      rShinX: -1.45 * duck - cheer * 0.35,
      lBootX: 0.55 * duck,
      rBootX: 0.55 * duck,
      torsoX: -0.45 * duck + 0.14 * cheer,
      torsoY: 0,
      torsoZ: 0,
      headX: -0.45 * duck + 0.25 * cheer,
      headY: 0,
      headZ: 0,
      torsoBob: -0.38 * duck,
      phase: duck > 0.2 ? "duck" : cheer > 0.1 ? "cheer" : "ready",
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
