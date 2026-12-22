/**
 * NUM-134: Pure state, timing, and soft-blanket cloth math for hero and villager bed routines.
 * Zero Three.js / React imports so node tests can verify every phase and deformation curve.
 */

export type BlanketPose = {
  /** 0 = pushed/folded down at the foot of the bed, 1 = pulled up to the sleeper's chest/chin. */
  pull: number;
  /** 0 = empty flat/draped bed, 1 = someone tucked cozily underneath (creates soft body mound). */
  tuck: number;
  /** 0..1 intensity of alternating leg kicks billowing the blanket. */
  kickAmt: number;
  /** Phase angle (radians) of the leg kick cycle. */
  kickPhase: number;
  /** Gentle breathing cycle (radians) while asleep. */
  breath: number;
};

export type BedMode = "bedtime" | "sleep" | "wakeup" | "day";

export const OAK_HOUSE_VILLAGERS: Record<string, string> = {
  oak0: "Wren",
  oak1: "Cole",
  oak2: "Tess",
  oak3: "Brin",
  oak4: "Oat",
  oak5: "Nell",
  oak6: "Reed",
};

export const DEFAULT_BLANKET: BlanketPose = {
  pull: 0.72,
  tuck: 0,
  kickAmt: 0,
  kickPhase: 0,
  breath: 0,
};

/** Shared live blanket state per house id, updated by HeroBedAnimator / IndoorBedVillager and read by SoftBlanket. */
export const bedBlanketState: Record<string, BlanketPose> = {};

export function setHouseBlanket(houseId: string, pose: Partial<BlanketPose>) {
  const cur = bedBlanketState[houseId] ?? { ...DEFAULT_BLANKET };
  bedBlanketState[houseId] = {
    pull: pose.pull ?? cur.pull,
    tuck: pose.tuck ?? cur.tuck,
    kickAmt: pose.kickAmt ?? cur.kickAmt,
    kickPhase: pose.kickPhase ?? cur.kickPhase,
    breath: pose.breath ?? cur.breath,
  };
}

export function resetHouseBlanket(houseId: string) {
  bedBlanketState[houseId] = { ...DEFAULT_BLANKET };
}

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth01(v: number) {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
}

/**
 * Determine which routine an Oakstead house villager runs for a given game-clock hour (0..24).
 *  - 20:00..21:30  bedtime (walk to bed, hands on bed, jump in, pull blanket up)
 *  - 21:30..05:30  sleep   (tucked under blanket, eyes closed, gentle breathing)
 *  - 05:30..07:30  wakeup  (yawn & stretch, kick blanket away, jump out, start day)
 *  - 07:30..20:00  day     (villager is outside)
 */
export function bedModeForHour(hour: number): BedMode {
  if (!Number.isFinite(hour)) return "day";
  const h = ((hour % 24) + 24) % 24;
  if (h >= 20.0 && h < 21.5) return "bedtime";
  if (h >= 21.5 || h < 5.5) return "sleep";
  if (h >= 5.5 && h < 7.5) return "wakeup";
  return "day";
}

export type BedActorPose = {
  phase: "walk" | "hands" | "jump" | "pull" | "settle" | "sleep" | "yawn" | "kick" | "jumpOut" | "startDay";
  /** 0 = standing at bedside, 1 = centered on mattress. */
  bedLerp: number;
  /** Extra vertical hop height (m) during jump-in or jump-out. */
  hopY: number;
  /** 0 = upright standing, 1 = lying flat on back along mattress. */
  lieTilt: number;
  /** Forward torso lean (radians) when placing hands on bed. */
  leanFwd: number;
  /** Arm raise / stretch (0..1) during yawn/stretch or blanket pull. */
  armRaise: number;
  /** Left / right leg kick pitch (radians) when kicking blanket away. */
  legKickL: number;
  legKickR: number;
  /** Head pitch (radians, negative = tilt back during yawn). */
  headPitch: number;
  /** True while walking to/from bed. */
  walking: boolean;
  /** True while eyes should be closed. */
  sleeping: boolean;
  /** Blanket deformation state for this moment. */
  blanket: BlanketPose;
  /** True once the hero's get-into-bed sequence is ready to fade to black. */
  done: boolean;
};

/** Total duration (s) of the hero's get-into-bed routine before sleepFade begins. */
export const HERO_BED_ENTER_SEC = 2.75;

/** Hero getting into bed: hands on bed -> jump in -> pull blanket up -> cozy settle. */
export function stepHeroBedEnter(t: number): BedActorPose {
  if (t < 0.55) {
    const u = smooth01(t / 0.55);
    return {
      phase: "hands",
      bedLerp: 0,
      hopY: 0,
      lieTilt: 0,
      leanFwd: 0.45 * u,
      armRaise: 0.4 * u,
      legKickL: 0,
      legKickR: 0,
      headPitch: 0.25 * u,
      walking: false,
      sleeping: false,
      blanket: { pull: 0.22, tuck: 0, kickAmt: 0, kickPhase: 0, breath: 0 },
      done: false,
    };
  }
  if (t < 1.25) {
    const u = clamp01((t - 0.55) / 0.70);
    const s = smooth01(u);
    return {
      phase: "jump",
      bedLerp: s,
      hopY: Math.sin(u * Math.PI) * 0.58,
      lieTilt: smooth01((u - 0.2) / 0.8),
      leanFwd: 0.45 * (1 - s),
      armRaise: 0.35 * (1 - s),
      legKickL: Math.sin(u * Math.PI) * 0.35,
      legKickR: -Math.sin(u * Math.PI) * 0.25,
      headPitch: 0,
      walking: false,
      sleeping: false,
      blanket: { pull: 0.22, tuck: 0.25 * s, kickAmt: 0, kickPhase: 0, breath: 0 },
      done: false,
    };
  }
  if (t < 2.15) {
    const u = smooth01((t - 1.25) / 0.90);
    return {
      phase: "pull",
      bedLerp: 1,
      hopY: 0,
      lieTilt: 1,
      leanFwd: 0,
      armRaise: Math.sin(u * Math.PI) * 0.55,
      legKickL: 0,
      legKickR: 0,
      headPitch: 0,
      walking: false,
      sleeping: u > 0.7,
      blanket: { pull: 0.22 + 0.74 * u, tuck: 0.25 + 0.75 * u, kickAmt: 0, kickPhase: 0, breath: t * 1.6 },
      done: false,
    };
  }
  const u = clamp01((t - 2.15) / (HERO_BED_ENTER_SEC - 2.15));
  return {
    phase: "settle",
    bedLerp: 1,
    hopY: 0,
    lieTilt: 1,
    leanFwd: 0,
    armRaise: 0,
    legKickL: 0,
    legKickR: 0,
    headPitch: 0,
    walking: false,
    sleeping: true,
    blanket: { pull: 0.96, tuck: 1, kickAmt: 0, kickPhase: 0, breath: t * 1.6 },
    done: u >= 1,
  };
}

/** Villager bedtime routine: walk to bed -> hands on bed -> jump in -> pull blanket up -> sleep. */
export function stepVillagerBedtime(t: number): BedActorPose {
  if (t < 0.85) {
    return {
      phase: "walk",
      bedLerp: 0,
      hopY: 0,
      lieTilt: 0,
      leanFwd: 0,
      armRaise: 0,
      legKickL: 0,
      legKickR: 0,
      headPitch: 0,
      walking: true,
      sleeping: false,
      blanket: { pull: 0.22, tuck: 0, kickAmt: 0, kickPhase: 0, breath: 0 },
      done: false,
    };
  }
  const p = stepHeroBedEnter(t - 0.85);
  if (t >= 0.85 + HERO_BED_ENTER_SEC) {
    return {
      ...p,
      phase: "sleep",
      sleeping: true,
      blanket: { pull: 0.96, tuck: 1, kickAmt: 0, kickPhase: 0, breath: t * 1.5 },
      done: true,
    };
  }
  return p;
}

/** Villager morning wake-up routine: yawn & stretch -> push blanket & kick legs -> jump out -> start day. */
export function stepVillagerWakeup(t: number): BedActorPose {
  if (t < 1.80) {
    // Yawn & stretch under blanket
    const u = clamp01(t / 1.80);
    const stretch = Math.sin(u * Math.PI);
    return {
      phase: "yawn",
      bedLerp: 1,
      hopY: 0,
      lieTilt: 1 - 0.18 * stretch,
      leanFwd: 0,
      armRaise: 0.95 * stretch,
      legKickL: 0,
      legKickR: 0,
      headPitch: -0.38 * stretch,
      walking: false,
      sleeping: u < 0.15,
      blanket: { pull: 0.96 - 0.08 * stretch, tuck: 1, kickAmt: 0, kickPhase: 0, breath: t * 2.2 },
      done: false,
    };
  }
  if (t < 3.90) {
    // Push blanket away and kick legs back and forth!
    const u = clamp01((t - 1.80) / 2.10);
    const s = smooth01(u);
    const kickEnv = Math.sin(u * Math.PI) * 0.85 + 0.15 * (1 - u);
    const phase = (t - 1.80) * 14.5;
    return {
      phase: "kick",
      bedLerp: 1,
      hopY: 0,
      lieTilt: 1 - 0.35 * s,
      leanFwd: 0,
      armRaise: 0.45 * Math.abs(Math.cos(phase * 0.5)),
      legKickL: Math.sin(phase) * 0.72 * kickEnv,
      legKickR: -Math.sin(phase) * 0.72 * kickEnv,
      headPitch: 0.1 * s,
      walking: false,
      sleeping: false,
      blanket: {
        pull: 0.92 - 0.78 * s,
        tuck: 1 - 0.82 * s,
        kickAmt: kickEnv,
        kickPhase: phase,
        breath: 0,
      },
      done: false,
    };
  }
  if (t < 4.95) {
    // Jump out of bed onto the floor!
    const u = clamp01((t - 3.90) / 1.05);
    const s = smooth01(u);
    return {
      phase: "jumpOut",
      bedLerp: 1 - s,
      hopY: Math.sin(u * Math.PI) * 0.62,
      lieTilt: 0.65 * (1 - s),
      leanFwd: 0.2 * Math.sin(u * Math.PI),
      armRaise: 0.5 * Math.sin(u * Math.PI),
      legKickL: Math.sin(u * Math.PI) * 0.3,
      legKickR: -Math.sin(u * Math.PI) * 0.3,
      headPitch: 0,
      walking: false,
      sleeping: false,
      blanket: { pull: 0.14, tuck: 0.18 * (1 - s), kickAmt: 0, kickPhase: 0, breath: 0 },
      done: false,
    };
  }
  // Start their day: walk away from bed into the room
  const u = clamp01((t - 4.95) / 1.6);
  return {
    phase: "startDay",
    bedLerp: 0,
    hopY: 0,
    lieTilt: 0,
    leanFwd: 0,
    armRaise: u < 0.25 ? Math.sin((u / 0.25) * Math.PI) * 0.35 : 0,
    legKickL: 0,
    legKickR: 0,
    headPitch: 0,
    walking: u >= 0.25 && u < 1,
    sleeping: false,
    blanket: { pull: 0.14, tuck: 0, kickAmt: 0, kickPhase: 0, breath: 0 },
    done: u >= 1,
  };
}

/**
 * Compute soft, organic 3D cloth height & length-compression for a blanket vertex.
 * @param u 0..1 along the blanket from head-edge (0) to foot-edge (1)
 * @param v -1..1 across the blanket width (-1 left edge, +1 right edge)
 * @param pose current BlanketPose
 * @returns { y: height above mattress top (m), uMapped: effective position along bed 0..1 }
 */
export function softBlanketVertex(u: number, v: number, pose: BlanketPose): { y: number; uMapped: number } {
  const pull = clamp01(pose.pull);
  const tuck = clamp01(pose.tuck);
  const kick = clamp01(pose.kickAmt);

  // When pulled down (pull -> 0.14), the head edge slides down toward the foot of the bed and bunches softly.
  const headStart = 0.14 + (1 - pull) * 0.58; // 0.14 when fully pulled up, 0.72 when pushed to foot
  const uMapped = headStart + u * (1 - headStart);

  // Base soft quilt thickness + slight organic cloth ripples
  let y = 0.045 + 0.012 * Math.sin(u * Math.PI * 3.0) * Math.cos(v * Math.PI * 1.5);

  // Bunching fold when pushed down toward the foot of the bed
  const bunch = (1 - pull) * Math.exp(-Math.pow((u - 0.18) / 0.22, 2)) * 0.13 * (1 - 0.3 * v * v);
  y += bunch;

  // Body mound underneath when someone is tucked in!
  if (tuck > 0.001) {
    // Sleeper's chest/hips/legs span uMapped ~ 0.24..0.88, centered around v = 0
    const along = Math.exp(-Math.pow((uMapped - 0.50) / 0.28, 2));
    const across = Math.exp(-Math.pow(v / 0.56, 2));
    const breathLift = 0.018 * Math.sin(pose.breath) * Math.exp(-Math.pow((uMapped - 0.34) / 0.14, 2));
    // Soft twin leg ridges toward the lower half
    const legZone = smooth01((uMapped - 0.45) / 0.22) * (1 - smooth01((uMapped - 0.86) / 0.12));
    const legsRidge = 0.045 * legZone * (Math.exp(-Math.pow((v - 0.22) / 0.18, 2)) + Math.exp(-Math.pow((v + 0.22) / 0.18, 2)));
    y += tuck * (0.26 * along * across + legsRidge + breathLift * across);
  }

  // Alternating leg kick billows! Left leg (v < 0) and right leg (v > 0) lift the blanket out of phase
  if (kick > 0.001) {
    const kickZone = Math.exp(-Math.pow((uMapped - 0.62) / 0.24, 2));
    const leftLift = Math.max(0, Math.sin(pose.kickPhase)) * Math.exp(-Math.pow((v + 0.26) / 0.28, 2));
    const rightLift = Math.max(0, -Math.sin(pose.kickPhase)) * Math.exp(-Math.pow((v - 0.26) / 0.28, 2));
    const billow = 0.24 * kick * kickZone * (leftLift + rightLift);
    const ripple = 0.035 * kick * Math.sin(u * 10 - pose.kickPhase * 1.2) * (1 - 0.5 * v * v);
    y += billow + ripple;
  }

  // Soft edge drape over the sides and foot of the mattress
  const sideEdge = Math.max(0, Math.abs(v) - 0.82) / 0.18;
  const footEdge = Math.max(0, u - 0.90) / 0.10;
  y -= (sideEdge * sideEdge * 0.16 + footEdge * footEdge * 0.12);

  return { y, uMapped };
}
