/**
 * NUM-8 Island Plan Phase 4 (docs/island-plan.md §5.3): "The Workshop on the Wind Cliff" — the hard early trial on top of
 * the Wind Cliff butte (islandShape.ts WIND_CLIFF, a flat 74 m top with a sheer climbing face toward Oakstead and the
 * long mesa ramp as the kind way up). Payton's design: a big, hard quest close to the start whose prize is the flying
 * gear (he changed the wings to kite cloth on 2026-11-27, so the prize is the Wind Kite the hero already uses).
 *
 * Pure data + rules only (no three.js, no store), so the node test can load it.
 *
 *   1. The Gear Lock  — three brass gear dials round a sealed floor hatch. Each dial shows a sum from the player's
 *                       grade band; Turn cycles the answer on its face. "Try the lock" at the hatch checks all three at
 *                       once (no click per dial, so it cannot be brute-forced one gear at a time). A wrong try scrambles
 *                       new sums. Saved: quests.wsLock = 1.
 *   2. The Wind Bells — the hatch opens and four bells on brass gear stands rise, each with a number. Ring them from
 *                       the smallest number to the biggest. A wrong bell rings them all quiet and deals new numbers.
 *                       Saved: quests.wsBells = 1.
 *   3. The chest      — rises out of the hatch in circling light. Prize: the Wind Kite (if you do not have one yet),
 *                       otherwise a Heart Container, otherwise rupees. Saved: quests.wsChest = 1.
 *
 * Every flag is additive (missing = not yet), so old saves just start the trial fresh; nothing is ever taken away.
 */
import { makeProblem } from "../../math";
import type { GradeBand, MathProblem } from "../../types";

export const WS = { x: 520, z: 540, top: 74 } as const;
/** The sealed floor hatch in the middle of the ruin (the chest rises out of it). */
export const WS_HATCH = { x: 520, z: 544, r: 1.7 } as const;
/** Ring the player has to be inside for the workshop to count as "here" (the flat top is ~30 m across). */
export const WS_AREA_R = 24;
export const WS_DIAL_RING = 4.3;
export const WS_BELL_RING = 5.6;
export const WS_DIAL_R = 1.7;
export const WS_BELL_R = 1.6;
export const WS_HATCH_USE_R = 2.0;
/** The crashed flyer on the south prow: the landmark you can see from the north Field. */
export const WS_WRECK = { x: 521, z: 520, yaw: 0.35 } as const;
export const WS_BENCH = { x: 529.5, z: 549, yaw: -1.2 } as const;
/** Everything draws only inside this distance (the wreck has its own longer reach, it is the landmark). */
export const WS_DRAW_R = 260;
export const WS_WRECK_DRAW_R = 900;

export const WS_Q = { lock: "wsLock", bells: "wsBells", chest: "wsChest", heart: "wsHeart" } as const;

export type WsStage = "lock" | "bells" | "chest" | "done";
type Quests = Record<string, number> | null | undefined;

export function wsStage(q: Quests): WsStage {
  const s = q ?? {};
  if (!((s[WS_Q.lock] ?? 0) > 0)) return "lock";
  if (!((s[WS_Q.bells] ?? 0) > 0)) return "bells";
  if (!((s[WS_Q.chest] ?? 0) > 0)) return "chest";
  return "done";
}

/** Dials stand on the south arc (the side you arrive on from the climb), bells on the north arc. */
const DIAL_ANG = [Math.PI - 0.72, Math.PI, Math.PI + 0.72];
const BELL_ANG = [-1.05, -0.35, 0.35, 1.05];
const ring = (a: number, r: number) => ({ x: WS_HATCH.x + Math.sin(a) * r, z: WS_HATCH.z + Math.cos(a) * r, yaw: a });
export const WS_DIALS = DIAL_ANG.map((a) => ring(a, WS_DIAL_RING));
export const WS_BELLS = BELL_ANG.map((a) => ring(a, WS_BELL_RING));

export function inWorkshop(x: number, z: number) {
  return Math.hypot(x - WS.x, z - WS.z) < WS_AREA_R;
}

/* ------------------------------ 1. the Gear Lock ------------------------------ */

export type Dial = { p: MathProblem; shown: number };
export type LockState = { dials: Dial[]; tries: number };

/** A dial never starts on its right answer (you have to work it out). */
export function makeDial(p: MathProblem, rnd: () => number = Math.random): Dial {
  // Skip every choice that equals the answer (a band can repeat the answer among the choices).
  const wrong = p.choices.map((_, i) => i).filter((i) => p.choices[i] !== p.answer);
  const shown = wrong.length ? wrong[Math.floor(rnd() * wrong.length) % wrong.length]! : 0;
  return { p, shown };
}

/** Three different sums from the player's grade band (falls back to simple sums if a band ever repeats a lot). */
export function makeLock(grade: GradeBand, rung?: number, rnd: () => number = Math.random, mk = makeProblem): LockState {
  const seen = new Set<string>();
  const dials: Dial[] = [];
  for (let k = 0; dials.length < 3 && k < 40; k++) {
    const p = mk(grade, rung);
    if (!p || !p.choices || p.choices.length < 2 || !p.choices.includes(p.answer) || seen.has(p.prompt)) continue;
    seen.add(p.prompt);
    dials.push(makeDial(p, rnd));
  }
  while (dials.length < 3) {
    const a = 2 + dials.length * 3;
    const b = 4 + dials.length;
    const ans = String(a + b);
    dials.push(makeDial({ prompt: a + " + " + b, answer: ans, choices: [String(a + b - 1), ans, String(a + b + 1), String(a + b + 2)], topic: "add" }, rnd));
  }
  return { dials, tries: 0 };
}

export function turnDial(s: LockState, i: number): string {
  const d = s.dials[i];
  if (!d) return "";
  d.shown = (d.shown + 1) % d.p.choices.length;
  return d.p.choices[d.shown]!;
}

export function dialShows(d: Dial): string {
  return d.p.choices[d.shown] ?? "";
}

export function dialRight(d: Dial): boolean {
  return dialShows(d) === d.p.answer;
}

/** How many dials are right (the lock only tells you "all" or "not yet", never which one). */
export function lockRightCount(s: LockState): number {
  return s.dials.filter(dialRight).length;
}

export function lockOpens(s: LockState): boolean {
  return s.dials.length === 3 && lockRightCount(s) === 3;
}

/** Prompt the dial shows when you stand at it: the sum and the number turned up on its face. */
export function dialLabel(d: Dial): string {
  const q = d.p.prompt.trim();
  if (/=\s*\?$/.test(q)) return q.replace(/\?$/, dialShows(d));
  return q + "  ➜ " + dialShows(d);
}

/* ------------------------------ 2. the Wind Bells ------------------------------ */

export type Bells = { labels: string[]; values: number[]; rung: number[] };

const DECIMALS = [0.05, 0.5, 0.45, 0.405, 0.54, 0.054, 1.2, 0.12, 0.9, 0.09, 0.75, 0.7, 0.25, 0.205];

function pickDistinct(n: number, gen: () => number): number[] {
  const out: number[] = [];
  for (let k = 0; out.length < n && k < 200; k++) {
    const v = gen();
    if (!out.some((o) => Math.abs(o - v) < 1e-9)) out.push(v);
  }
  return out;
}

/** Four bell numbers for the grade band. Older bands get look-alike numbers (47 / 74, 315 / 351, 0.5 / 0.45). */
export function makeBells(grade: GradeBand, rnd: () => number = Math.random): Bells {
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  let values: number[];
  if (grade === "k1") values = pickDistinct(4, () => int(1, 20));
  else if (grade === "g23") {
    const a = int(1, 8);
    const b = int(a + 1, 9);
    values = pickDistinct(4, () => [a * 10 + b, b * 10 + a, int(10, 99), int(10, 99)][int(0, 3)]!);
  } else if (grade === "g45") {
    const d = [int(1, 3), int(4, 6), int(7, 9)];
    const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map(([i, j, k]) => d[i!]! * 100 + d[j!]! * 10 + d[k!]!);
    values = pickDistinct(4, () => perms[int(0, perms.length - 1)]!);
  } else values = pickDistinct(4, () => DECIMALS[int(0, DECIMALS.length - 1)]!);
  while (values.length < 4) values.push((values[values.length - 1] ?? 0) + 1);
  const labels = values.map((v) => String(v));
  const order = values.map((_, i) => i).sort((i, j) => values[i]! - values[j]!);
  return { labels, values, rung: order };
}

export type BellRing = "ok" | "wrong" | "done" | "again";

/**
 * Ring bell i. next is how many bells are already rung in the right order. Ringing a bell that is already rung
 * does nothing ("again"); the wrong bell resets the row.
 */
export function ringBell(b: Bells, next: number, i: number): { res: BellRing; next: number } {
  const done = b.rung.slice(0, next);
  if (done.includes(i)) return { res: "again", next };
  if (b.rung[next] !== i) return { res: "wrong", next: 0 };
  const n = next + 1;
  return { res: n >= b.rung.length ? "done" : "ok", next: n };
}

/** Bell pitch (playback rate) from the smallest (lowest note) to the biggest (highest note) — a rising little tune. */
export function bellRate(orderIndex: number): number {
  return 1.35 + orderIndex * 0.28;
}

/* ------------------------------ 3. the prize ------------------------------ */

export type WsPrize = "kite" | "container" | "coins";
export const WS_COINS = 50;

export function wsPrize(hasGlider: boolean, heartFree: boolean): WsPrize {
  if (!hasGlider) return "kite";
  if (heartFree) return "container";
  return "coins";
}

export const WS_LINES = {
  arrive: "The Workshop on the Wind Cliff! An old flyer locked a prize in here. Turn the three gear dials, then try the lock.",
  arriveBells: "The Wind Bells are up. Ring them from the smallest number to the biggest.",
  arriveChest: "The flyer's chest is waiting on the hatch!",
  lockWrong: "Clunk! At least one gear is wrong. The lock scrambles new sums.",
  lockOpen: "Click, click, CLICK! The hatch grinds open and four bells rise up!",
  bellWrong: "Bonnng... wrong bell. They go quiet and show new numbers. Smallest first!",
  bellsDone: "The bells sing! Something rises out of the hatch...",
  kite: "The Wind Kite! Run off the cliff edge and it pops open by itself. Steer with the stick.",
  container: "The flyer left a Golden Heart too!",
  coins: "A purse of glimmers from the old flyer!",
} as const;

/** NUM-205: Solid collision for Wind Cliff Workshop props (wreck, workbench, dial pedestals, bell stands). */
export function collideWindWorkshop(nx: number, nz: number, py: number = WS.top): { x: number; z: number } | null {
  if (!inWorkshop(nx, nz) || py < WS.top - 4 || py > WS.top + 8) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  const cyl = (cx: number, cz: number, r: number, topH: number) => {
    if (py >= WS.top + topH) return;
    const dx = x - cx;
    const dz = z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      const d = Math.sqrt(d2);
      x = cx + (d > 1e-4 ? (dx / d) * r : r);
      z = cz + (d > 1e-4 ? (dz / d) * r : 0);
      hit = true;
    }
  };
  cyl(WS_WRECK.x, WS_WRECK.z, 2.1, 3.2);
  cyl(WS_BENCH.x, WS_BENCH.z, 1.35, 1.6);
  for (const d of WS_DIALS) cyl(d.x, d.z, 0.65, 1.8);
  for (const b of WS_BELLS) cyl(b.x, b.z, 0.58, 2.2);
  return hit ? { x, z } : null;
}
