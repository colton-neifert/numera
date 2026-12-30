/**
 * NUM-245 NO_BOMBS (Kal): bombs are gone. Everything a bomb used to open (cracked walls, weak rocks, grotto holes,
 * boards...) now breaks with weapon hits instead: ONE spear-flurry strike (hold the attack with a spear, let go),
 * or THREE normal weapon hits (sword, stick or spear taps). Nothing needs a spear, so nothing becomes unbeatable.
 *
 * Each target calls smashHit(id, x, z, reach) every frame until it breaks. A hit is the moment a swing's slash
 * turns on (live.slash is a fresh object every frame while the blade is out, so the rising edge is one swing).
 */
import { live } from "./live";
import { spearFlurry } from "./spearFlurry";

export const SMASH_HITS = 3;

type Target = { hits: number; lastHitAt: number };
const targets = new Map<string, Target>();
let slashWas = false;
let swingSeq = 0;
let swingFlurry = false;
let swingAt = { x: 0, z: 0, r: 2 };

let lastSeq = -1;

/**
 * Notice a new swing. live.swingSeq goes up when each swing (and each flurry stab) starts; the slash shows a
 * few frames later. Targets only poll while the hero is near, so this never relies on seeing the gap.
 */
function sync() {
  const s = live.slash;
  const on = Boolean(s) && live.holding === "sword";
  const seq = live.swingSeq ?? 0;
  if (seq !== lastSeq) {
    lastSeq = seq;
    pending = true;
  }
  if (on && s && (pending || (!slashWas && seq === 0))) {
    swingSeq++;
    swingFlurry = spearFlurry.phase === "flurry";
    swingAt = { x: s.x, z: s.z, r: s.r ?? 2 };
    pending = false;
  }
  slashWas = on;
}
let pending = false;

const seenBy = new Map<string, number>();

export type SmashResult = { broke: boolean; hit: boolean; hits: number };

let breakSound: (() => void) | null = null;
let lastBreakSound = -1e9;
export function setSmashBreakSound(fn: () => void) {
  breakSound = fn;
}
function brokeSound() {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (now - lastBreakSound < 150) return;
  lastBreakSound = now;
  breakSound?.();
}

/**
 * Call every frame for a smashable target. Returns broke=true on the frame it should break.
 * reach: how close the swing's slash point must be to (x, z).
 */
export function smashHit(id: string, x: number, z: number, reach = 2.6): SmashResult {
  sync();
  const t = targets.get(id) ?? { hits: 0, lastHitAt: -1e9 };
  targets.set(id, t);
  if (!slashWas) return { broke: false, hit: false, hits: t.hits };
  if (seenBy.get(id) === swingSeq) return { broke: false, hit: false, hits: t.hits };
  const d = Math.hypot(swingAt.x - x, swingAt.z - z);
  // Also count standing right next to it facing it: the slash point sits ~1.55 m in front of the hero.
  const dh = Math.hypot(live.x - x, live.z - z);
  if (d > reach + swingAt.r * 0.25 && dh > reach + 0.6) return { broke: false, hit: false, hits: t.hits };
  seenBy.set(id, swingSeq);
  if (swingFlurry) {
    targets.delete(id);
    brokeSound();
    return { broke: true, hit: true, hits: SMASH_HITS };
  }
  t.hits++;
  t.lastHitAt = live.playT;
  if (t.hits >= SMASH_HITS) {
    targets.delete(id);
    brokeSound();
    return { broke: true, hit: true, hits: SMASH_HITS };
  }
  return { broke: false, hit: true, hits: t.hits };
}

export function smashHits(id: string) {
  return targets.get(id)?.hits ?? 0;
}

export function resetSmash() {
  targets.clear();
  seenBy.clear();
  slashWas = false;
  swingSeq = 0;
  lastSeq = -1;
  pending = false;
}
