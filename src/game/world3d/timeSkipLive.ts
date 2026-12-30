/**
 * NUM-59 HERO_TIMESKIP: the knockout-to-wake time-skip cutscene director (rules and timeline in ../timeSkip.ts).
 *
 *   armKnockoutSkip()  a fight that should end in the knockout arms it; the hit that would faint him (store.hurtField)
 *                      starts the skip instead.
 *   beginTimeSkip()    starts it right now (story flow, tests). ?timeskip=1 starts it a few seconds after load (QA).
 *
 * Driven every animation frame by components/TimeSkipOverlay.tsx (which also draws the blur, eyelids, heartbeat
 * throb, black and Nana's line). The hero falls onto his back on the ground (heroProposal reads heroLie), sees the
 * world blur through slow half-blinks, it goes black, seven years go by (quests.years = 7: the village, the garden
 * and the hero change), he is put in his bed in the treehouse, wakes up, Nana talks, and he stands up at 15.
 */
import { live } from "./live";
import { useGame } from "../store";
import { sfx, playClip, setMusicDuck } from "../audio";
import { heightAt, TREE_HOME, TREE_HOUSE_H } from "./field";
import { SKIP_T, SKIP_YEARS, skipView, heroAgeOf, yearsGone, skipArm, heroLie, heroAgeNow, type SkipView } from "../timeSkip";
import { MALV, MALV_ID } from "./malverakPhases";

export const RING_CLIP = "timeskip-ring";
export const LINE_CLIP = "nana-seven-years";
/** Mattress top above the treehouse floor (bottom bunk). */
const BED_Y = 0.33;
/** Back of his body above the floor when flat (lie pose lift), and the hero model's own scale (Humanoid hero 1.1). */
const LIE_LIFT = 0.13;
const HERO_K = 1.1;

export const skipRun = {
  on: false,
  t: 0,
  swapped: false,
  placed: false,
  wait: 0,
  reason: "",
  cues: new Set<string>(),
  at: { x: 0, y: 0, z: 0, yaw: 0 },
  /** NUM-157: who he sees from the ground (King Malverak), or null to look straight ahead past his feet. */
  look: null as { x: number; z: number } | null,
  view: null as SkipView | null,
};

// Keep the voice swap in step with the save (and with the swap mid-cutscene).
heroAgeNow.age = heroAgeOf(useGame.getState().quests);
useGame.subscribe((s) => {
  heroAgeNow.age = heroAgeOf(s.quests);
});

/**
 * NUM-157 GROWUP_MALVERAK (Kal, Dec 9 + Dec 22 "it's like when you're fighting Maverick, right?"): the one Malverak
 * fight in the story is the king in the castle (keep world, the Underground Vault under the trap door). While the
 * young hero is fighting him there, the knockout is armed, so the hit that would faint him starts the seven-year
 * skip instead of sending him home. A young hero who beats him instead gets knocked down by one last really hard
 * hit (strikeFoe calls malverakKnockdownIfYoung), so the grow-up always happens in that fight.
 */
export const MALVERAK_SKIP_REASON = "malverak";
export function malverakFightOn(world: string | null | undefined) {
  return world === "keep" && MALV.introSeen && Boolean(MALV.fight) && MALV.fight?.state !== "intro";
}
function syncMalverakArm() {
  const g = useGame.getState();
  const on = malverakFightOn(g.currentWorld) && !yearsGone(g.quests) && !skipRun.on && !(g.defeated.keep ?? []).includes(MALV_ID);
  if (on) {
    if (!skipArm.on) armKnockoutSkip(MALVERAK_SKIP_REASON);
  } else if (skipArm.on && skipArm.reason === MALVERAK_SKIP_REASON && !skipArm.request) {
    disarmKnockoutSkip();
  }
}
/** The young hero landed the winning blow on Malverak: Malverak stays standing and knocks him down instead. */
export function malverakKnockdownIfYoung() {
  const g = useGame.getState();
  if (yearsGone(g.quests) || skipRun.on) return false;
  live.foeHp[MALV_ID] = 1;
  return beginTimeSkip(MALVERAK_SKIP_REASON);
}

export function armKnockoutSkip(reason = "knockout") {
  if (yearsGone(useGame.getState().quests)) return false;
  skipArm.on = true;
  skipArm.reason = reason;
  return true;
}
export function disarmKnockoutSkip() {
  skipArm.on = false;
  skipArm.request = false;
}

export function beginTimeSkip(reason = "knockout") {
  if (skipRun.on || yearsGone(useGame.getState().quests)) return false;
  skipArm.on = false;
  skipArm.request = false;
  Object.assign(skipRun, { on: true, t: 0, swapped: false, placed: false, wait: 0, reason, view: null });
  skipRun.cues.clear();
  skipRun.at = { x: live.x, y: live.y, z: live.z, yaw: live.yaw };
  // NUM-157 (Kal): on the ground he sees Malverak. Turn his head toward the king where he stands in the keep.
  skipRun.look = useGame.getState().currentWorld === "keep" ? { x: MALV.x, z: MALV.z } : null;
  live.knock = null;
  live.passedOut = false;
  live.wakeHome = false;
  live.reviveT = 0;
  live.talking = false;
  live.speed = 0;
  return true;
}

function cue(id: string, at: number, fn: () => void) {
  if (skipRun.t >= at && !skipRun.cues.has(id)) {
    skipRun.cues.add(id);
    try {
      fn();
    } catch {
      /* a missing sound never stops the cutscene */
    }
  }
}

/** His bed in the treehouse room (treeHouse.tsx TreeBeds: centre (-2.2, -3.35) from the treehouse, 2.35 m long along
 *  x, quilt top 0.45, pillow at the -x end). He lies with his head on the pillow, feet toward +x (yaw -pi/2: he faces
 *  +x, so lying back puts his head at -x). Feet spot, mattress height, heading, and the stand-up spot beside the bed. */
export function bedSpot() {
  const hx = TREE_HOME.x;
  const hz = TREE_HOME.z;
  const plat = heightAt(hx, hz) + TREE_HOUSE_H;
  return {
    x: hx - 1.62,
    z: hz - 3.35,
    y: plat + BED_Y,
    floor: plat,
    yaw: -Math.PI / 2,
    head: { x: hx - 3.0, z: hz - 3.35 },
    stand: { x: hx - 2.0, z: hz - 2.05 },
  };
}

function swapYears() {
  const g = useGame.getState();
  g.setQuest("years", SKIP_YEARS);
  g.healAll();
  if (useGame.getState().currentWorld !== "meadow") {
    useGame.setState({ screen: "overworld", currentWorld: "meadow", resumeAt: { x: TREE_HOME.x, y: TREE_HOME.z }, lastResult: null });
  }
}

export function tickTimeSkip(dtIn: number) {
  syncMalverakArm();
  if (skipArm.request && !skipRun.on) beginTimeSkip(skipArm.reason || "knockout");
  if (!skipRun.on) return null;
  const dt = Math.min(0.1, Math.max(0, dtIn));
  // Hold in the dark until he is home in his treehouse (a world switch can take a few seconds), at most 10 s.
  const holding = skipRun.swapped && !skipRun.placed && skipRun.t >= SKIP_T.wake - 0.05 && skipRun.wait < 10;
  if (holding) skipRun.wait += dt;
  else skipRun.t += dt;
  const t = skipRun.t;
  const v = skipView(t);
  skipRun.view = v;
  // Frozen the whole way: no control, no faint, no dying.
  live.bedLie = true;
  live.speed = 0;
  live.vx = 0;
  live.knock = null;
  live.passedOut = false;
  live.swinging = false;
  if (useGame.getState().hp < 1) useGame.setState({ hp: 1 });

  cue("hit", 0, () => {
    live.trauma = 1;
    live.heroFlash = 1;
    sfx.material("flesh", true);
    setMusicDuck(true);
  });
  cue("ring", SKIP_T.ring, () => playClip(RING_CLIP, 0.9));
  cue("swap", SKIP_T.swap, () => {
    skipRun.swapped = true;
    swapYears();
  });
  if (skipRun.swapped && !skipRun.placed && useGame.getState().currentWorld === "meadow" && !live.warpTo && (live.house === "yours" || skipRun.wait > 0.4 || useGame.getState().currentWorld === "meadow")) {
    // Into his treehouse room (the same placement WorldCanvas uses when the meadow mounts at home).
    const plat = heightAt(TREE_HOME.x, TREE_HOME.z) + TREE_HOUSE_H;
    live.house = "yours";
    live.houseY = heightAt(TREE_HOME.x, TREE_HOME.z);
    live.doorUse = null;
    live.x = TREE_HOME.x;
    live.z = TREE_HOME.z + 1.15;
    live.y = plat + 0.04;
    skipRun.placed = true;
  }
  cue("line", SKIP_T.line, () => playClip(LINE_CLIP, 1));
  cue("morning", SKIP_T.stood, () => sfx.morning());

  heroLie.k = v.lie;
  if (v.where === "ground") {
    heroLie.y = LIE_LIFT;
    // He falls back where he stood; the camera is his eyes, sinking with him and looking up past his feet.
    const a = skipRun.at;
    const fx = -Math.sin(a.yaw);
    const fz = -Math.cos(a.yaw);
    live.x = a.x;
    live.z = a.z;
    live.yaw = a.yaw;
    let lx = a.x + fx * 6;
    let lz = a.z + fz * 6;
    if (skipRun.look && Math.hypot(skipRun.look.x - a.x, skipRun.look.z - a.z) > 0.3) {
      lx = skipRun.look.x;
      lz = skipRun.look.z;
    }
    const back = 1.2 * v.lie;
    const shake = v.shake * 0.06;
    live.shotCam = {
      x: a.x - fx * back + Math.sin(t * 41) * shake,
      y: a.y + 1.5 - 0.95 * v.lie + Math.sin(t * 37) * shake,
      z: a.z - fz * back,
      lx,
      ly: a.y + 1.6 + 0.5 * v.lie,
      lz,
    };
  } else if (skipRun.placed) {
    const b = bedSpot();
    const k = v.lie;
    // In bed, then up and onto his feet beside it.
    const u = 1 - k;
    const e = u * u * (3 - 2 * u);
    live.x = b.x + (b.stand.x - b.x) * e;
    live.z = b.z + (b.stand.z - b.z) * e;
    // The controller keeps his feet on the floor, so the mattress height rides in the lie pose (heroLie.y).
    live.y = b.floor + 0.04;
    heroLie.y = LIE_LIFT + (b.y - b.floor) / HERO_K;
    live.yaw = k > 0.35 ? b.yaw : Math.PI;
    live.vx = 0;
    live.shotCam = { x: b.head.x + 1.15 + 0.5 * e, y: b.y + 1.2 + 0.35 * e, z: b.z + 1.75 + 0.5 * e, lx: b.head.x + 0.3 + 0.7 * e, ly: b.y + 0.25 + 0.75 * e, lz: b.z + 0.5 * e };
  }

  if (t >= SKIP_T.end) endTimeSkip();
  return v;
}

export function endTimeSkip() {
  skipRun.on = false;
  skipRun.view = null;
  heroLie.k = 0;
  heroLie.y = LIE_LIFT;
  live.bedLie = false;
  live.shotCam = null;
  skipRun.look = null;
  setMusicDuck(false);
  // NUM-157: Malverak was left standing in the keep; the grown-up hero comes back to fight him fresh.
  if (skipRun.reason === MALVERAK_SKIP_REASON) {
    MALV.fight = null;
    delete live.foeHp[MALV_ID];
  }
  if (yearsGone(useGame.getState().quests)) live.hint = "Seven years went by. You're fifteen now.";
}

// QA / story hooks: ?timeskip=1 starts it once, ~3 s after the game loads; window.numeriaTimeSkip for tests.
if (typeof window !== "undefined") {
  (window as unknown as { numeriaTimeSkip?: unknown }).numeriaTimeSkip = { begin: beginTimeSkip, arm: armKnockoutSkip, run: skipRun };
  try {
    if (new URLSearchParams(window.location.search).get("timeskip") === "1") window.setTimeout(() => beginTimeSkip("qa"), 3000);
  } catch {
    /* no URL */
  }
}
