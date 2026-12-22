/**
 * NUM-45 SPLIT_COOP (Run 545) + NUM-94 Partner Emotes, Tag Mode, 2P Save-Profile Picker & Independent Split-Screen:
 * live state for local 2-player split screen. No three.js and no input imports here, so input.ts can read the flag
 * cheaply. Split screen is OFF by default and is not saved: a fresh load is always 1-player.
 */
import { cameraInvert, p2PadLook } from "../cameraSettings";
import { NO_INPUT, freshP2, padSlots, padToInput, type CoopInput, type P2Slash, type P2State, type SplitLayout } from "./splitCoopRules";
import { freshBombBall, type BombBallState } from "../bombBall";
import {
  createSplitUiState,
  createTagModeState,
  damageSplitPlayer,
  respawnSplitPlayerNow,
  setPlayerBackpackOpen,
  startPartnerEmote,
  toggleTagMode,
  type P2ProfileInfo,
  type PartnerEmoteId,
  type PartnerEmoteSession,
  type SplitIndependentState,
  type SplitPlayerId,
  type TagModeState,
  type Vec3Lite,
} from "./partnerTagRules";

export type SplitStats = { p1Calls: number; p2Calls: number; frames: number };

export const splitCoop = {
  on: false,
  layout: "stack" as SplitLayout, // NUM-93: top / bottom
  p2: freshP2(0, 0, 0) as P2State,
  /** True only after CoopP2 has synced P2 into P1's current room (prevents frame-0 origin flash). */
  p2Synced: false,
  /** Real save-slot profile loaded for Player 2 (null only when started via test hook without picker). */
  p2Profile: null as P2ProfileInfo | null,
  /** Independent per-half backpack and death/respawn state for P1 and P2. */
  ui: createSplitUiState() as SplitIndependentState,
  /** Active synced partner emote between P1 and P2 (or null). */
  emote: null as PartnerEmoteSession | null,
  /** Active Tag Mode mini-game state. */
  tag: createTagModeState("p1") as TagModeState,
  /** Last time P2 was damaged (playT) for invulnerability frames. */
  p2HurtT: -10,
  /** Set true when P1's 2P death respawn should warp P1 to safe spawn. */
  p1NeedRespawnWarp: false,
  /** Set true when P2's 2P death respawn should place P2 beside P1. */
  p2NeedRespawnWarp: false,
  /** Whether P1 & P2 are currently close enough to show the partner emote picker. */
  emoteNear: false,
  cam2: { yaw: 0, pitch: 0.32 },
  /** Player 2 camera world position (for tests / overlay). */
  cam2Pos: { x: 0, y: 0, z: 0 },
  /** The room Player 2 last synced into (see roomKey). */
  room: null as string | null,
  /** Test hook input for Player 2 (window.__gameTest.split.input). */
  testInput: null as CoopInput | null,
  /** Last merged Player 2 input. */
  lastInput: { ...NO_INPUT } as CoopInput,
  /** Index of the gamepad driving Player 2 (null = keyboard only). */
  p2Pad: null as number | null,
  stats: { p1Calls: 0, p2Calls: 0, frames: 0 } as SplitStats,
  syncs: 0,
  /** Run 546: Player 2's sword hit circle this frame (null outside a swing, and always null in 1-player). */
  p2Slash: null as P2Slash | null,
  /** Run 546: playT of Player 2's last hit per foe (Player 2's own hit cooldown). */
  p2FoeHitT: {} as Record<string, number>,
  /** Run 546: foes Player 2's sword has hit (QA). */
  p2Hits: 0,
  /** Run 546: smoothed fraction of Player 2's camera distance kept clear of walls / cliffs (QA). */
  cam2Keep: 1,
  /** NUM-114: Player 2's own rechargeable square bomb state (1.2s cooldown, infinite bombs, no count). */
  p2Bomb: freshBombBall() as BombBallState,
  /** NUM-114: Callback registered by WorldCanvas so P2's bomb detonations trigger full world explosions + foe damage. */
  p2BlastCb: null as ((x: number, y: number, z: number) => void) | null,
  /** NUM-114: Live co-op distance pull tether status for 3D visual tether & HUD pill. */
  tether: { active: false, dist: 0, strength: 0 },
};

const listeners = new Set<() => void>();

export function subscribeSplit(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function notifySplit() {
  for (const fn of listeners) fn();
}

export function isSplitOn(): boolean {
  return splitCoop.on;
}

export function setP2Profile(profile: P2ProfileInfo | null) {
  splitCoop.p2Profile = profile;
  if (profile) {
    splitCoop.ui = {
      ...splitCoop.ui,
      p2: {
        ...splitCoop.ui.p2,
        hp: profile.hp,
        maxHp: profile.maxHp,
        dead: false,
        respawnTimer: 0,
      },
    };
  }
  notifySplit();
}

export function setSplitBackpack(player: SplitPlayerId, open: boolean) {
  const next = setPlayerBackpackOpen(splitCoop.ui, player, open);
  if (next === splitCoop.ui) return;
  splitCoop.ui = next;
  notifySplit();
}

export function damageSplit(player: SplitPlayerId, amount: number) {
  const next = damageSplitPlayer(splitCoop.ui, player, amount);
  if (next === splitCoop.ui) return;
  splitCoop.ui = next;
  notifySplit();
}

export function respawnSplitNow(player: SplitPlayerId) {
  if (!splitCoop.ui[player].dead) return;
  splitCoop.ui = respawnSplitPlayerNow(splitCoop.ui, player);
  if (player === "p1") splitCoop.p1NeedRespawnWarp = true;
  else splitCoop.p2NeedRespawnWarp = true;
  notifySplit();
}

export function triggerPartnerEmote(id: PartnerEmoteId, posA: Vec3Lite, posB: Vec3Lite, initiator = "p1", partner = "p2") {
  splitCoop.emote = startPartnerEmote(id, initiator, partner, posA, posB);
  notifySplit();
}

export function setTagMode(on: boolean, initialTagger = "p1") {
  splitCoop.tag = toggleTagMode(splitCoop.tag, on, initialTagger);
  notifySplit();
}

export function setSplitScreen(on: boolean, profile?: P2ProfileInfo | null) {
  if (profile !== undefined) {
    splitCoop.p2Profile = profile;
  }
  // NUM-131: never start 2-player without a real save-slot profile.
  if (on && !splitCoop.p2Profile) {
    return;
  }
  if (!on && profile === undefined) {
    splitCoop.p2Profile = null;
  }
  if (splitCoop.on === on) {
    if (profile !== undefined) notifySplit();
    return;
  }
  splitCoop.on = on;
  splitCoop.p2Synced = false;
  splitCoop.room = null; // spawn beside Player 1 on the next frame
  splitCoop.testInput = null;
  splitCoop.p2Slash = null;
  splitCoop.p2FoeHitT = {};
  splitCoop.cam2Keep = 1;
  splitCoop.p2Bomb = freshBombBall();
  splitCoop.tether = { active: false, dist: 0, strength: 0 };
  splitCoop.emote = null;
  splitCoop.emoteNear = false;
  splitCoop.p1NeedRespawnWarp = false;
  splitCoop.p2NeedRespawnWarp = false;
  splitCoop.tag = toggleTagMode(splitCoop.tag, false);
  const p2Hp = splitCoop.p2Profile?.hp ?? 12;
  const p2Max = splitCoop.p2Profile?.maxHp ?? 12;
  splitCoop.ui = createSplitUiState(12, 12, p2Hp, p2Max);
  splitCoop.stats = { p1Calls: 0, p2Calls: 0, frames: 0 };
  notifySplit();
}

export function toggleSplitScreen() {
  setSplitScreen(!splitCoop.on);
}

type PadLike = { index: number; connected: boolean; mapping?: string; buttons: readonly { pressed: boolean }[]; axes: readonly number[] } | null;

function pads(): readonly PadLike[] {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return [];
  return Array.from(navigator.getGamepads() ?? []) as unknown as PadLike[];
}

/** Gamepad index of Player 1's pad (the first connected standard pad, same as the 1-player poll). */
export function p1PadIndex(): number | null {
  return padSlots(pads()).p1;
}

/** Player 2's controller this frame (second connected pad), or null. */
export function readP2Pad(): CoopInput | null {
  const list = pads();
  const { p2 } = padSlots(list);
  splitCoop.p2Pad = p2;
  if (p2 === null) return null;
  const gp = list.find((p) => p && p.index === p2);
  if (!gp) return null;
  const inp = padToInput({ buttons: Array.from(gp.buttons, (b) => Boolean(b?.pressed)), axes: gp.axes });
  // NUM-119: Invert Right Stick X / Y settings (both off by default). Pad only; the [ ] keys are untouched.
  return { ...inp, ...p2PadLook(inp.lookX, inp.lookY, cameraInvert()) };
}

/** How many pads are connected (for the "Player 2 controller connected" note). */
export function connectedPadCount(): number {
  return pads().filter((p) => p && p.connected).length;
}
