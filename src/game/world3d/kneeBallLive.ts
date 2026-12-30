/**
 * NUM-186: shared state for the hero's knee ball match. No THREE and no React, so node tests can load it.
 * Match side (KneeBall.tsx, hero join/pose/clean-up) owns: match, playing, level, message, result.
 * Input side (stick, keys, touch, aim line, HUD) owns: move, aim, passRequest, tackleRequest, quitRequest.
 */
import { clampThrowDist, planThrow, THROW_MIN, type ThrowArc } from "./kneeBallRules";
import { heroOf, holderOf, throwBall, tryTackle, type KneeMatch } from "./kneeBallSim";
import { HOLD_Y } from "./kneeBallRules";

export type KneeAim = { yaw: number; dist: number };

export const kneeLive = {
  /** The one match in the world (set by KneeBall.tsx while it is mounted). */
  match: null as KneeMatch | null,
  /** World height of the pitch; ball and arc heights are measured from here. */
  level: 0,
  /** True from "Play" until the hero stands up again. */
  playing: false,
  /** Picked Play indoors; the outdoor field has not mounted yet. */
  pendingJoin: false,
  /** World-space walking-stick direction, length 0..1. */
  move: { dx: 0, dz: 0 },
  /** Set while the pass button is held and the hero has the ball. */
  aim: null as KneeAim | null,
  passRequest: null as KneeAim | null,
  tackleRequest: false,
  quitRequest: false,
  message: "" as string,
  messageT: 0,
  /** Set when the flag man's last line should close by itself, so the match can start. */
  closeTalk: false,
};

export function heroHasBall() {
  const m = kneeLive.match;
  return !!(m && m.heroIn && holderOf(m) === heroOf(m));
}

/** The exact throw the current aim would make: draw this, then throw this. Heights are relative to kneeLive.level. */
export function aimArc(): ThrowArc | null {
  const m = kneeLive.match;
  const a = kneeLive.aim;
  if (!m || !a || !heroHasBall()) return null;
  const h = heroOf(m);
  return planThrow(m.field, h.x, HOLD_Y, h.z, a.yaw, clampThrowDist(a.dist));
}

/** Run once per frame just before stepMatch. */
export function applyKneeRequests() {
  const m = kneeLive.match;
  if (m && kneeLive.playing && m.phase === "play" && m.pause <= 0) {
    if (kneeLive.passRequest && heroHasBall()) {
      throwBall(m, heroOf(m), kneeLive.passRequest.yaw, clampThrowDist(kneeLive.passRequest.dist));
    }
    if (kneeLive.tackleRequest) tryTackle(m, heroOf(m));
  }
  kneeLive.passRequest = null;
  kneeLive.tackleRequest = false;
}

export function resetKneeInput() {
  kneeLive.move.dx = 0;
  kneeLive.move.dz = 0;
  kneeLive.aim = null;
  kneeLive.passRequest = null;
  kneeLive.tackleRequest = false;
  kneeLive.quitRequest = false;
}

export { THROW_MIN };

/** Input modules register their cleanup here, avoiding imports back into them. */
const inputResets = new Set<() => void>();
export function onKneeInputReset(fn: () => void) {
  inputResets.add(fn);
  return () => { inputResets.delete(fn); };
}
export function setKneePlaying(playing: boolean) {
  kneeLive.playing = playing;
  resetKneeInput();
  for (const fn of inputResets) fn();
}

/** Game lifecycle calls this synchronous hook without importing the match module. */
let matchEnder: ((reason: "load" | "death") => void) | null = null;
export function registerKneeEnd(fn: (reason: "load" | "death") => void) {
  matchEnder = fn;
}
let standingUp = false;
export function kneeStandingUp() { return standingUp; }
export function setKneeStandingUp(v: boolean) { standingUp = v; }
let allPosesReset: (() => void) | null = null;
export function registerKneePosesReset(fn: () => void) { allPosesReset = fn; }
export function resetAllRegisteredKneePoses() { allPosesReset?.(); }

export function endActiveKneeBall(reason: "load" | "death") {
  if (kneeLive.pendingJoin) {
    kneeLive.pendingJoin = false;
    matchEnder?.(reason);
    return;
  }
  if (kneeLive.playing || standingUp) matchEnder?.(reason);
}
