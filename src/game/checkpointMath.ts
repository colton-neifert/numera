/**
 * NUM-146 (Kal): checkpoint math. "Find as many places you can put math problems, and it shouldn't make it be a math
 * problem every time. It should be like every checkpoint, basically. Like, going through a door has a randomizer ...
 * So like, if you go to your map, or if you go to your backpack, or ... sitting cooking. sleeping".
 *
 * Every checkpoint (door, map, backpack, sit, cook, sleep, chest, mailbox, leaving a house, temple door, mounting,
 * eatery menu, pause) rolls a die. One shared clock since the last math problem of ANY kind keeps the pace:
 *   - nothing in the first QUIET_MS (2.5 min) after a problem,
 *   - then a chance that starts low and grows with time and with how many checkpoints you passed,
 *   - by SURE_MS (5.5 min) the next checkpoint always asks.
 * Tuned by simulation (scripts/num146-checkpoint-sim.mjs) to about one problem every 4-5 minutes.
 * Right, wrong or closed, the thing you were doing then happens (finishCheckpoint), so a problem never blocks play.
 */
import { useGame } from "./store";
import { live } from "./world3d/live";
import { nextLetter } from "./mail";
import { sfx } from "./audio";
import { mathBlockReason, mathSave, noteMathAsked } from "./mathSpots";

export { CHECK_QUIET_MS, CHECK_SURE_MS, CHECK_P0, CHECK_TIME_GAIN, CHECK_PASS_GAIN, CHECK_WEIGHT, checkpointChance } from "./checkpointRules";
export type { CheckpointKind } from "./checkpointRules";
import { CHECK_QUIET_MS, checkpointChance, type CheckpointKind } from "./checkpointRules";

let lastAt = Date.now();
let passed = 0;
let pending: (() => void) | null = null;

/** Test/QA: pretend the last problem was this long ago. */
export function resetCheckpointClock(agoMs = 0, now = Date.now()) {
  lastAt = now - agoMs;
  passed = 0;
}

/** Ms since the last math problem of any kind (checkpoint or an older talk/sign/door quiz via mathSpots "any"). */
export function sinceLastMath(now = Date.now()): number {
  let last = lastAt;
  try {
    const any = mathSave().at?.any;
    if (typeof any === "number" && any <= now && any > last) last = any;
  } catch {
    /* no save yet */
  }
  return now - last;
}

function blocked(): boolean {
  const g = useGame.getState();
  if (g.doorQuiz || live.doorMath) return true;
  if (pending) return true;
  const why = mathBlockReason();
  // "quiz" is covered above; a calm spot otherwise (no fight, boss, cutscene, horse...).
  return Boolean(why) && why !== "quiz";
}

/**
 * Call at a checkpoint, right before doing the thing. Returns true when a problem opened: then do NOT do the thing
 * now, it runs from `then` once the problem closes. Returns false when no problem: do the thing as usual.
 */
export function checkpointMath(kind: CheckpointKind, then: () => void, roll = Math.random(), now = Date.now()): boolean {
  if (blocked()) return false;
  const since = sinceLastMath(now);
  if (since >= CHECK_QUIET_MS) passed++;
  const p = checkpointChance(kind, since, passed - 1);
  if (!(roll < p)) return false;
  pending = then;
  lastAt = now;
  passed = 0;
  try {
    noteMathAsked(`check:${kind}`);
  } catch {
    /* ignore */
  }
  live.doorMath = true;
  live.paused = true;
  useGame.setState({ doorQuiz: { houseId: `check:${kind}`, tries: 2, kind: "check" } });
  return true;
}

/** The checkpoint problem closed (solved, missed twice, or closed): do the thing you were doing. */
export function finishCheckpoint() {
  const f = pending;
  pending = null;
  lastAt = Date.now();
  if (!f) return;
  try {
    f();
  } catch {
    /* never break play */
  }
}

/** Open the mailbox with no problem: the same letter flow a solved mailbox problem gives. */
export function openMailboxNow() {
  const g = useGame.getState();
  const got = g.mailGot ?? [];
  const wait = g.mailWait ?? [];
  const custom = g.mailCustom ?? [];
  const letter = nextLetter(got, wait, g.metNpcs ?? [], g.worldsCleared ?? [], custom);
  if (letter) {
    useGame.setState({ mailGot: [...got, letter.id], mailWait: wait.filter((id) => id !== letter.id) });
    live.letter = { from: letter.from, lines: letter.lines(g.heroName || "Scholar") };
  } else {
    live.letter = null;
  }
  live.mailAct = "open";
  live.mailT = 0;
  live.mailReady = true;
  sfx.open();
}

/** Open the eatery menu with no problem (what a solved menu problem does). */
export function openMenuNow() {
  live.menuOpen = true;
  if (live.dine) live.dine.phase = "order";
  live.hint = "The menu opens.";
  sfx.open();
}

if (typeof window !== "undefined") {
  (window as unknown as { __checkpointMath?: unknown }).__checkpointMath = { checkpointChance, sinceLastMath, resetCheckpointClock };
}
