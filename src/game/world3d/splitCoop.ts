/**
 * NUM-45 SPLIT_COOP (Run 545): live state for local 2-player split screen. No three.js and no input imports here, so
 * input.ts can read the flag cheaply. Split screen is OFF by default and is not saved: a fresh load is always 1-player.
 */
import { NO_INPUT, freshP2, padSlots, padToInput, type CoopInput, type P2Slash, type P2State, type SplitLayout } from "./splitCoopRules";

export type SplitStats = { p1Calls: number; p2Calls: number; frames: number };

export const splitCoop = {
  on: false,
  layout: "stack" as SplitLayout, // NUM-93: top / bottom
  p2: freshP2(0, 0, 0) as P2State,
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
};

const listeners = new Set<() => void>();

export function subscribeSplit(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function isSplitOn(): boolean {
  return splitCoop.on;
}

export function setSplitScreen(on: boolean) {
  if (splitCoop.on === on) return;
  splitCoop.on = on;
  splitCoop.room = null; // spawn beside Player 1 on the next frame
  splitCoop.testInput = null;
  splitCoop.p2Slash = null;
  splitCoop.p2FoeHitT = {};
  splitCoop.cam2Keep = 1;
  splitCoop.stats = { p1Calls: 0, p2Calls: 0, frames: 0 };
  for (const fn of listeners) fn();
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
  return padToInput({ buttons: Array.from(gp.buttons, (b) => Boolean(b?.pressed)), axes: gp.axes });
}

/** How many pads are connected (for the "Player 2 controller connected" note). */
export function connectedPadCount(): number {
  return pads().filter((p) => p && p.connected).length;
}
