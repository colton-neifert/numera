/**
 * NUM-146 (Kal): "the three dungeons, each dungeon, if you know how to do it, and you're doing it perfectly ... it
 * should still take you like 45 minutes." The three jewel temples (Sun Hollow / cavern, Reed Crypt / marsh, Cinder Pit /
 * crater) took about 5-7 minutes for a perfect run.
 *
 * Seal Trials: inside the temple rooms, wide rune gates bar the way across the whole room. Each gate opens only when
 * its rune stones are stepped on in the order its wall tablet shows. The order is a real little grade-school sum or
 * pattern (smallest to biggest, count by 2s/3s/5s, add up, take away, double...), fixed (never random), and a wrong
 * stone only resets that gate's run: nothing is lost.
 * A perfect player still has to read the tablet, work out the order and walk to each stone, so each trial is real play.
 * Pure data + rules (only dungeonLayout import) so node tests and the timing model can read them.
 */
// roomZ copied from dungeonLayout (no import, so node tests can load this file directly).
const roomZ = (i: number) => 16 - i * 64;
import type { WorldId } from "../types";

export type TrialRune = { id: string; x: number; z: number; n: number };
export type SealTrial = {
  id: string;
  world: WorldId;
  room: number;
  /** Gate line across the room (spans the whole width). */
  z: number;
  /** NUM-146 Seal Wings: "x" = the gate stands across a lane (blocks east-west); gx = its x, gw = its width. */
  axis?: "x";
  gx?: number;
  gw?: number;
  wing?: string;
  runes: TrialRune[];
  /** Rune numbers (n) in the order to step. */
  order: number[];
  tablet: { x: number; z: number; caption: string; nums: number[]; yaw?: number };
};

type Row = { dz: number; xs: number[]; ns: number[] };
type Def = { room: number; gateDz: number; rows: Row[]; order: number[]; caption: string; tabletX?: number };

const rz = (room: number, dz: number) => roomZ(room) + dz;

function build(world: WorldId, prefix: string, defs: Def[]): SealTrial[] {
  return defs.map((d, k) => {
    const id = prefix + "seal" + k;
    const runes: TrialRune[] = [];
    d.rows.forEach((r, ri) => r.xs.forEach((x, xi) => runes.push({ id: id + "r" + ri + "_" + xi, x, z: rz(d.room, r.dz), n: r.ns[xi]! })));
    const shown = d.rows.flatMap((r) => r.ns);
    return {
      id,
      world,
      room: d.room,
      z: rz(d.room, d.gateDz),
      runes,
      order: d.order,
      tablet: { x: d.tabletX ?? 0, z: rz(d.room, Math.max(...d.rows.map((r) => r.dz)) + 6), caption: d.caption, nums: shown },
    };
  });
}

// Rune rows sit on the entry (south, +z) side of their gate. Two rows = a longer trial.
const SUN_HOLLOW: Def[] = [
  { room: 1, gateDz: -20, rows: [{ dz: -8, xs: [-15, 0, 15], ns: [7, 3, 5] }], order: [3, 5, 7], caption: "Sun stones: step from the smallest to the biggest." },
  { room: 1, gateDz: 4, rows: [{ dz: 14, xs: [-15, 0, 15], ns: [6, 2, 4] }, { dz: 26, xs: [-9, 9], ns: [10, 8] }], order: [2, 4, 6, 8, 10], caption: "Count by twos: 2, 4, 6, ..." },
  { room: 3, gateDz: -22, rows: [{ dz: -14, xs: [-9, 9], ns: [9, 3] }, { dz: -4, xs: [-10, 10], ns: [12, 6] }], order: [3, 6, 9, 12], caption: "Count by threes.", tabletX: -8 },
  { room: 6, gateDz: -20, rows: [{ dz: -10, xs: [-14, 0, 14], ns: [4, 12, 8] }, { dz: 4, xs: [-8, 8], ns: [20, 16] }], order: [4, 8, 12, 16, 20], caption: "Count by fours, little to big." },
  { room: 6, gateDz: 8, rows: [{ dz: 18, xs: [-14, 0, 14], ns: [11, 5, 8] }], order: [5, 8, 11], caption: "Add three each time, starting at 5." },
  { room: 8, gateDz: 10, rows: [{ dz: 20, xs: [-12, 0, 12], ns: [10, 25, 15] }, { dz: 28, xs: [-7, 7], ns: [30, 20] }], order: [25, 20, 15, 10], caption: "Count DOWN by fives from 25. (One stone is a trick.)" },
  { room: 9, gateDz: -20, rows: [{ dz: -10, xs: [-9, 0, 9], ns: [6, 2, 4] }], order: [2, 4, 6], caption: "Two, and two more, and two more." },
];

const REED_CRYPT: Def[] = [
  { room: 2, gateDz: -20, rows: [{ dz: -10, xs: [-16, 0, 16], ns: [8, 2, 5] }], order: [2, 5, 8], caption: "Add three each time, starting at 2." },
  { room: 5, gateDz: -22, rows: [{ dz: -14, xs: [-1.8, 1.8], ns: [9, 1] }, { dz: -4, xs: [-1.8, 1.8], ns: [3, 6] }], order: [1, 3, 6, 9], caption: "On the middle deck: smallest to biggest." },
  { room: 6, gateDz: -20, rows: [{ dz: -10, xs: [-16, 0, 16], ns: [10, 40, 20] }, { dz: 2, xs: [-9, 9], ns: [50, 30] }], order: [10, 20, 30, 40, 50], caption: "Count by tens." },
  { room: 6, gateDz: 8, rows: [{ dz: 18, xs: [-15, 0, 15], ns: [7, 14, 3] }], order: [3, 7, 14], caption: "Double it each time, starting at 3." },
  { room: 7, gateDz: -20, rows: [{ dz: -10, xs: [-15, 0, 15], ns: [12, 4, 8] }, { dz: 2, xs: [-8, 8], ns: [20, 16] }], order: [4, 8, 12, 16, 20], caption: "Count by fours." },
  { room: 7, gateDz: 8, rows: [{ dz: 18, xs: [-14, 0, 14], ns: [6, 18, 12] }], order: [18, 12, 6], caption: "Take away 6 each time, starting at 18." },
  { room: 8, gateDz: -20, rows: [{ dz: -10, xs: [-16, 0, 16], ns: [15, 5, 10] }, { dz: 2, xs: [-9, 9], ns: [25, 20] }], order: [5, 10, 15, 20, 25], caption: "Count by fives." },
  { room: 9, gateDz: -20, rows: [{ dz: -10, xs: [-15, 0, 15], ns: [9, 27, 18] }, { dz: 2, xs: [-8, 8], ns: [45, 36] }], order: [9, 18, 27, 36, 45], caption: "Count by nines." },
  { room: 9, gateDz: 8, rows: [{ dz: 18, xs: [-14, 0, 14], ns: [16, 4, 8] }], order: [4, 8, 16], caption: "Double it each time." },
  { room: 10, gateDz: -22, rows: [{ dz: -12, xs: [-16, 0, 16], ns: [30, 10, 20] }, { dz: 0, xs: [-9, 9], ns: [50, 40] }], order: [10, 20, 30, 40, 50], caption: "Add ten each time." },
];

const CINDER_PIT: Def[] = [
  { room: 2, gateDz: -20, rows: [{ dz: -10, xs: [-16, 0, 16], ns: [9, 3, 6] }], order: [3, 6, 9], caption: "Count by threes." },
  { room: 4, gateDz: -22, rows: [{ dz: -14, xs: [-18, 18], ns: [2, 8] }, { dz: -4, xs: [-18, 18], ns: [6, 4] }], order: [2, 4, 6, 8], caption: "Count by twos around the lava." },
  { room: 5, gateDz: -20, rows: [{ dz: -10, xs: [-15, 0, 15], ns: [20, 5, 15] }, { dz: 2, xs: [-8, 8], ns: [10, 25] }], order: [5, 10, 15, 20, 25], caption: "Count by fives." },
  { room: 5, gateDz: 8, rows: [{ dz: 18, xs: [-15, 0, 15], ns: [12, 3, 6] }, { dz: 27, xs: [-8, 8], ns: [24, 9] }], order: [3, 6, 12, 24], caption: "Double the fire each time. (One stone is a trick.)" },
  { room: 6, gateDz: -22, rows: [{ dz: -12, xs: [-14, 0, 14], ns: [14, 2, 7] }], order: [2, 7, 14], caption: "Double it, then double it again." },
  { room: 6, gateDz: 8, rows: [{ dz: 18, xs: [-14, 0, 14], ns: [8, 24, 16] }, { dz: 27, xs: [-8, 8], ns: [40, 32] }], order: [8, 16, 24, 32, 40], caption: "Count by eights." },
  { room: 8, gateDz: -20, rows: [{ dz: -10, xs: [-13, 0, 13], ns: [21, 7, 14] }, { dz: 2, xs: [-7, 7], ns: [35, 28] }], order: [7, 14, 21, 28, 35], caption: "Count by sevens." },
  { room: 8, gateDz: 8, rows: [{ dz: 18, xs: [-13, 0, 13], ns: [50, 20, 40] }, { dz: 27, xs: [-7, 7], ns: [10, 30] }], order: [50, 40, 30, 20, 10], caption: "Count DOWN by tens from 50." },
];

export const SEAL_TRIALS: SealTrial[] = [
  ...build("cavern", "cv", SUN_HOLLOW),
  ...build("marsh", "rc", REED_CRYPT),
  ...build("crater", "cp", CINDER_PIT),
];

export function trialsFor(world: string): SealTrial[] {
  return SEAL_TRIALS.filter((t) => t.world === world);
}

/** NUM-146 Seal Wings register their lane trials here (sealWings.ts), so this file stays free of imports. */
const EXTRA_TRIALS: SealTrial[] = [];
export function registerTrials(ts: SealTrial[]) {
  for (const t of ts) if (!EXTRA_TRIALS.some((q) => q.id === t.id)) EXTRA_TRIALS.push(t);
}

export function trialById(id: string): SealTrial | undefined {
  return SEAL_TRIALS.find((t) => t.id === id) ?? EXTRA_TRIALS.find((t) => t.id === id);
}

/** Progress key in the puzzle runtime's opened set: rune k (1-based) of this trial is done in order. */
export const trialKey = (id: string, k: number) => id + "#" + k;

export function trialDone(opened: Set<string>, t: SealTrial): boolean {
  return opened.has(t.id + "#done");
}

export function trialProgress(opened: Set<string>, t: SealTrial): number {
  let k = 0;
  while (k < t.order.length && opened.has(trialKey(t.id, k + 1))) k++;
  return k;
}

/** Step on rune n of trial t. "good" = next, "done" = gate opens, "reset" = wrong stone, "same" = no change. */
export function stepTrial(opened: Set<string>, t: SealTrial, n: number): "good" | "done" | "reset" | "same" {
  if (trialDone(opened, t)) return "same";
  const k = trialProgress(opened, t);
  if (k > 0 && t.order[k - 1] === n) return "same";
  if (t.order[k] === n) {
    opened.add(trialKey(t.id, k + 1));
    if (k + 1 >= t.order.length) {
      opened.add(t.id + "#done");
      return "done";
    }
    return "good";
  }
  for (let j = 1; j <= t.order.length; j++) opened.delete(trialKey(t.id, j));
  if (t.order[0] === n) {
    opened.add(trialKey(t.id, 1));
    return t.order.length === 1 ? "done" : "good";
  }
  return "reset";
}
