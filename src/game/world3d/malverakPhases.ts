/**
 * NUM-61 MALVERAK_PHASES (Kal): the keep fight gets real phases. Pure rules, no imports (node tests load it).
 *
 *   intro    -> he talks first (babble voice + thin words over his head), the hero waits, boss music starts
 *   person   -> a short greatsword bout (the shared warden lunge rules in WorldCanvas FoeBody)
 *   rise     -> he bursts into a REALLY BIG swirling dark-dust ghost
 *   ghost    -> a script of powers: dust-orb volleys, a sweeping shockwave ring (hop it or block), a ground slam on
 *               your spot (step away) and HEAVY strikes with a glint + rumble that you must BLOCK with your shield.
 *               You can hit him the whole time. Block a whole heavy chain and he reels and falls early.
 *   fall     -> the dust pours back down into the man
 *   breather -> he is a person again, hands on his knees, breathing hard: the big attack window (x2 damage)
 *   ...then he stands up and cycles back, one phase meaner each time (max 3): faster wind-ups, more heavies in a row,
 *   more orbs, shorter breathers.
 */

export type MalvState = "intro" | "person" | "rise" | "ghost" | "fall" | "breather";
export type MalvMove = "volley" | "sweep" | "slam" | "heavy";
export type MalvStage = "wind" | "strike" | "rest";
export type MalvMood = "grumble" | "mad" | "neutral";

export const MALV_ID = "keep-malverak";

/** What he says before the fight (shown as thin words over his head, one babble chunk per line). */
export const MALV_INTRO: readonly { text: string; mood: MalvMood; dur: number }[] = [
  { text: "Well done, little hero. You opened the castle trap door right on schedule.", mood: "grumble", dur: 3.2 },
  { text: "Three jewels in the stand, and now the Book of True Names is within my reach!", mood: "mad", dur: 3.4 },
  { text: "With its pages, I will rewrite every name in Numeria into my shadow army!", mood: "mad", dur: 3.2 },
  { text: "Step aside—or see what a true king can do!", mood: "mad", dur: 2.8 },
];
export const MALV_INTRO_S = MALV_INTRO.reduce((a, l) => a + l.dur, 0);
/** The talk starts when the hero walks this close. */
export const MALV_TALK_NEAR = 16;
/** His low, slow babble voice (pitch / rate for the "man" clip). */
export const MALV_VOICE = { type: "man" as const, pitch: 0.74, rate: 0.84 };

export const RISE_S = 1.3;
export const FALL_S = 1.1;
export const STAGGER_S = 0.75;

/** 1..3 from cycles done and hp left: never easier than the hp says. */
export function phaseFor(cycles: number, hpFrac: number) {
  const byHp = hpFrac <= 0.34 ? 3 : hpFrac <= 0.67 ? 2 : 1;
  return Math.min(3, Math.max(1 + cycles, byHp));
}
/** Heavy strikes in a row (each must be blocked). */
export function heavyCount(phase: number) {
  return Math.min(3, Math.max(1, phase));
}
/** Heavy wind-up (glint to strike), seconds: readable, then faster each phase. */
export function heavyWind(phase: number) {
  return [1.15, 0.9, 0.7][Math.min(3, Math.max(1, phase)) - 1]!;
}
/** Dust orbs per volley. */
export function volleyCount(phase: number) {
  return [3, 5, 7][Math.min(3, Math.max(1, phase)) - 1]!;
}
export function breatherDur(phase: number) {
  return [5.2, 4.4, 3.7][Math.min(3, Math.max(1, phase)) - 1]!;
}
export function personDur(phase: number) {
  return [6.5, 5.0, 4.0][Math.min(3, Math.max(1, phase)) - 1]!;
}
/** Shockwave ring speed, m/s. */
export function sweepSpeed(phase: number) {
  return [7.5, 9, 10.5][Math.min(3, Math.max(1, phase)) - 1]!;
}
export const SWEEP_MAX_R = 16;
export const SWEEP_BAND = 0.9;
export const SLAM_R = 2.7;
/** Heavy strike reach from his middle (wide claw sweep: you can't just step out, so you block). */
export const HEAVY_REACH = 7.5;

/** The ghost's moves for this phase, in order. */
export function ghostScript(phase: number): MalvMove[] {
  const h = Array.from({ length: heavyCount(phase) }, () => "heavy" as MalvMove);
  if (phase <= 1) return ["volley", ...h, "sweep"];
  if (phase === 2) return ["volley", "sweep", ...h, "slam"];
  return ["volley", "slam", ...h, "sweep", "volley", "slam"];
}
/** Wind-up / strike / rest seconds for one move. */
export function moveTimes(m: MalvMove, phase: number) {
  const k = 1 - (Math.min(3, Math.max(1, phase)) - 1) * 0.15;
  if (m === "heavy") return { wind: heavyWind(phase), strike: 0.3, rest: 0.45 * k };
  if (m === "volley") return { wind: 0.7 * k, strike: 0.2, rest: 0.8 * k };
  if (m === "sweep") return { wind: 0.85 * k, strike: SWEEP_MAX_R / sweepSpeed(phase), rest: 0.5 * k };
  return { wind: 1.0 * k, strike: 0.25, rest: 0.7 * k };
}

/** Damage multiplier for a hit landing in this state (the breather is the big window). */
export function damageMult(state: MalvState, staggered = false) {
  if (state === "intro") return 0;
  if (state === "breather") return 2;
  if (staggered) return 1.5;
  return 1;
}
/** You can hit him in every form once the talk is over (including the giant ghost). */
export function hittable(state: MalvState) {
  return state !== "intro";
}

/** True when the shockwave ring passed the hero this frame (r0 -> r1), the hero at distance d. */
export function ringCrosses(r0: number, r1: number, d: number, band = SWEEP_BAND) {
  return d >= r0 - band && d <= r1 + band && r1 > 0.6;
}

export type MalvFight = {
  state: MalvState;
  t: number;
  phase: number;
  cycles: number;
  script: MalvMove[];
  moveI: number;
  stage: MalvStage;
  stageT: number;
  /** heavies blocked in the current chain / heavies in it */
  chainBlocked: number;
  chainLen: number;
  staggerT: number;
  introI: number;
  /** 0 man .. 1 giant ghost */
  morph: number;
  ringR: number;
  slam: { x: number; z: number } | null;
};

export function newFight(skipIntro = false): MalvFight {
  return {
    state: skipIntro ? "person" : "intro",
    t: 0,
    phase: 1,
    cycles: 0,
    script: [],
    moveI: 0,
    stage: "wind",
    stageT: 0,
    chainBlocked: 0,
    chainLen: 0,
    staggerT: 0,
    introI: -1,
    morph: 0,
    ringR: -1,
    slam: null,
  };
}

export type MalvEvent =
  | { e: "talk"; i: number }
  | { e: "talkDone" }
  | { e: "rise" }
  | { e: "ghost" }
  | { e: "wind"; move: MalvMove }
  | { e: "strike"; move: MalvMove }
  | { e: "fall" }
  | { e: "breather" }
  | { e: "recover" };

export function currentMove(f: MalvFight): MalvMove | null {
  return f.state === "ghost" ? (f.script[f.moveI] ?? null) : null;
}

function enter(f: MalvFight, s: MalvState) {
  f.state = s;
  f.t = 0;
}

/** Advance the fight. near = hero close enough to start the talk; hpFrac = hp left 0..1. */
export function stepFight(f: MalvFight, dt: number, inp: { near: boolean; hpFrac: number }): MalvEvent[] {
  const out: MalvEvent[] = [];
  f.t += dt;
  if (f.staggerT > 0) f.staggerT = Math.max(0, f.staggerT - dt);
  const wantMorph = f.state === "rise" || f.state === "ghost" ? 1 : 0;
  if (f.state === "rise") f.morph = Math.min(1, f.t / RISE_S);
  else if (f.state === "fall") f.morph = Math.max(0, 1 - f.t / FALL_S);
  else f.morph += (wantMorph - f.morph) * Math.min(1, dt * 6);
  switch (f.state) {
    case "intro": {
      if (!inp.near && f.introI < 0) {
        f.t = 0;
        break;
      }
      let acc = 0;
      let i = 0;
      for (; i < MALV_INTRO.length; i++) {
        acc += MALV_INTRO[i]!.dur;
        if (f.t < acc) break;
      }
      if (i >= MALV_INTRO.length) {
        out.push({ e: "talkDone" });
        enter(f, "person");
        break;
      }
      if (i !== f.introI) {
        f.introI = i;
        out.push({ e: "talk", i });
      }
      break;
    }
    case "person":
      f.phase = phaseFor(f.cycles, inp.hpFrac);
      if (f.t >= personDur(f.phase)) {
        enter(f, "rise");
        out.push({ e: "rise" });
      }
      break;
    case "rise":
      if (f.t >= RISE_S) {
        enter(f, "ghost");
        f.phase = phaseFor(f.cycles, inp.hpFrac);
        f.script = ghostScript(f.phase);
        f.moveI = 0;
        f.stage = "wind";
        f.stageT = 0;
        f.chainBlocked = 0;
        f.chainLen = 0;
        f.morph = 1;
        out.push({ e: "ghost" });
        out.push({ e: "wind", move: f.script[0]! });
      }
      break;
    case "ghost": {
      const m = f.script[f.moveI];
      if (!m) {
        enter(f, "fall");
        out.push({ e: "fall" });
        break;
      }
      if (f.staggerT > 0) break; // reeling from a blocked heavy: his clock waits
      f.stageT += dt;
      const tm = moveTimes(m, f.phase);
      if (f.stage === "wind" && f.stageT >= tm.wind) {
        f.stage = "strike";
        f.stageT = 0;
        if (m === "heavy") f.chainLen++;
        if (m === "sweep") f.ringR = 0;
        out.push({ e: "strike", move: m });
      } else if (f.stage === "strike") {
        if (m === "sweep") f.ringR = Math.min(SWEEP_MAX_R, f.stageT * sweepSpeed(f.phase));
        if (f.stageT >= tm.strike) {
          f.stage = "rest";
          f.stageT = 0;
          if (m === "sweep") f.ringR = -1;
          if (m === "slam") f.slam = null;
        }
      } else if (f.stage === "rest" && f.stageT >= tm.rest) {
        const next = f.script[f.moveI + 1];
        // Blocked every heavy of the chain: he reels and collapses early (the reward for blocking).
        if (m === "heavy" && next !== "heavy" && f.chainLen > 0 && f.chainBlocked >= f.chainLen) {
          enter(f, "fall");
          out.push({ e: "fall" });
          break;
        }
        f.moveI++;
        f.stage = "wind";
        f.stageT = 0;
        if (f.script[f.moveI]) out.push({ e: "wind", move: f.script[f.moveI]! });
        else {
          enter(f, "fall");
          out.push({ e: "fall" });
        }
      }
      break;
    }
    case "fall":
      if (f.t >= FALL_S) {
        f.morph = 0;
        f.ringR = -1;
        f.slam = null;
        enter(f, "breather");
        out.push({ e: "breather" });
      }
      break;
    case "breather":
      if (f.t >= breatherDur(f.phase)) {
        f.cycles++;
        f.phase = phaseFor(f.cycles, inp.hpFrac);
        enter(f, "person");
        out.push({ e: "recover" });
      }
      break;
  }
  return out;
}

/** The hero's shield met a heavy strike: count it and make him reel. */
export function heavyBlocked(f: MalvFight) {
  f.chainBlocked++;
  f.staggerT = STAGGER_S;
}

/** Shared with the art (malverakBoss.tsx): where he is and what the world fx show. Written by WorldCanvas. */
export const MALV = {
  fight: null as MalvFight | null,
  x: 0,
  z: -9.2,
  y: 0,
  yaw: 0,
  /** 1 on a heavy wind-up glint, fades */
  glint: 0,
  /** words over his head during the talk */
  words: "",
  wordsA: 0,
  /** last hit time (playT) for the ghost's own flash */
  hitT: -9,
  /** playT, for the art */
  now: 0,
  introSeen: false,
};
