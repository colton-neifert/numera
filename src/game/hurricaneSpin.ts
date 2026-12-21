// NUM-113 (Kal, Dec 21): Learnable Hurricane Spin Attack & Dizzy Recovery (pure rules).
// - Learned from Ash the sword trainer in Oakstead (no magic meter or magic cost).
// - Hold attack longer and longer -> wild multi-rotation Hurricane Spin -> dizzy wobble + cartoon birds SFX.

export const SPIN_TRAINER_ID = "ash" as const;
export const SPIN_TRAINER_NAME = "Ash" as const;
export const SPIN_TRAINER_AT = { x: 12.5, z: -79.2 } as const;

/** Hold threshold (s) before charge stance & wind glow start (quick taps remain normal slashes). */
export const SPIN_CHARGE_START_S = 0.3;
/** Tier 1 hold threshold (s): quick spin attack. */
export const SPIN_QUICK_HOLD_S = 0.6;
/** Tier 2 hold threshold (s): long crazy Hurricane Spin! */
export const SPIN_HURRICANE_HOLD_S = 1.4;
/** Tier 3 hold threshold (s): max crazy Hurricane Spin! */
export const SPIN_MAX_TIER_HOLD_S = 2.2;
/** Hold duration (s) where Hurricane Spin reaches maximum spin length. */
export const SPIN_MAX_HOLD_S = 2.8;

/** Spin durations (s). */
export const SPIN_QUICK_DUR_S = 0.85;
export const SPIN_HURRICANE_MIN_DUR_S = 2.2;
export const SPIN_HURRICANE_MAX_DUR_S = 3.0;

/** Dizzy recovery duration (s) right after a Hurricane Spin finishes. */
export const SPIN_DIZZY_DUR_S = 2.0;

/** Explicitly zero magic cost — the Big Spin never uses or requires a magic meter. */
export const SPIN_MAGIC_COST = 0 as const;

export type SpinSaveLike = {
  spinLearned?: boolean | null;
  quests?: Record<string, number> | null;
};

/**
 * True once the hero has learned the Spin Attack from Ash (or on legacy saves that already
 * completed Ash's spin lesson, quests.ash >= 2). Fresh New Games start locked (false).
 */
export function hasLearnedSpin(state: SpinSaveLike | null | undefined): boolean {
  if (!state) return false;
  if (state.spinLearned) return true;
  const q = state.quests;
  if (!q) return false;
  return (q.spinLearned ?? 0) >= 1 || (q.ash ?? 0) >= 2;
}

/** Charge tier from how long the attack button has been held (seconds). */
export function spinChargeTier(holdS: number): 0 | 1 | 2 | 3 {
  if (holdS >= SPIN_MAX_TIER_HOLD_S) return 3;
  if (holdS >= SPIN_HURRICANE_HOLD_S) return 2;
  if (holdS >= SPIN_QUICK_HOLD_S) return 1;
  return 0;
}

/** True when the hold is long enough to unleash the wild Hurricane Spin. */
export function isHurricaneHold(holdS: number): boolean {
  return holdS >= SPIN_HURRICANE_HOLD_S;
}

/** Continuous 0..1 visual charge intensity while holding attack. */
export function spinChargeProgress(holdS: number): number {
  if (holdS <= SPIN_CHARGE_START_S) return 0;
  return Math.max(0, Math.min(1, (holdS - SPIN_CHARGE_START_S) / (SPIN_MAX_HOLD_S - SPIN_CHARGE_START_S)));
}

/** Duration (s) of the spin released after holding for holdS seconds. */
export function spinDurationForHold(holdS: number): number {
  if (!isHurricaneHold(holdS)) return SPIN_QUICK_DUR_S;
  const k = Math.max(0, Math.min(1, (holdS - SPIN_HURRICANE_HOLD_S) / (SPIN_MAX_HOLD_S - SPIN_HURRICANE_HOLD_S)));
  return SPIN_HURRICANE_MIN_DUR_S + k * (SPIN_HURRICANE_MAX_DUR_S - SPIN_HURRICANE_MIN_DUR_S);
}

/** Number of full 360-degree rotations for the spin animation. */
export function spinTurnsForDuration(durS: number, hurricane: boolean): number {
  if (!hurricane) return 3;
  return Math.max(9, Math.round(durS * 4.5));
}

export type SpinStepState = {
  chargeHold: number;
  charging: boolean;
  chargeU: number;
  chargeLvl: number;
  spinning: boolean;
  spinU: number;
  spinLvl: number;
  spinDur: number;
  spinHurricane: boolean;
  spinTurns: number;
  dizzyT: number;
};

export type SpinStepInput = {
  dt: number;
  held: boolean;
  learned: boolean;
  canCharge: boolean;
};

export type SpinStepResult = {
  startedSpin: boolean;
  startedHurricane: boolean;
  startedDizzy: boolean;
  lockedHoldHint: boolean;
  tierUp: number;
};

/**
 * Pure frame step for Hurricane Spin charging, release, spin progression, and dizzy finish.
 * Takes no magic parameter because the Big Spin never checks or spends magic.
 */
export function stepHurricaneSpin(st: SpinStepState, inp: SpinStepInput): SpinStepResult {
  const res: SpinStepResult = {
    startedSpin: false,
    startedHurricane: false,
    startedDizzy: false,
    lockedHoldHint: false,
    tierUp: 0,
  };
  const dt = Math.max(0, inp.dt);

  if (st.dizzyT > 0) {
    st.dizzyT = Math.max(0, st.dizzyT - dt);
  }

  // Cannot start or hold a spin charge while dizzy, locked, or unable to charge.
  if (!inp.learned) {
    if (inp.held && inp.canCharge && !st.spinning) {
      st.chargeHold += dt;
      if (st.chargeHold >= 0.55) res.lockedHoldHint = true;
    } else {
      st.chargeHold = 0;
    }
    st.charging = false;
    st.chargeU = 0;
    st.chargeLvl = 0;
  } else if (inp.held && inp.canCharge && !st.spinning && st.dizzyT <= 0) {
    st.chargeHold += dt;
    if (st.chargeHold >= SPIN_CHARGE_START_S) {
      st.charging = true;
      st.chargeU = spinChargeProgress(st.chargeHold);
      const lvl = spinChargeTier(st.chargeHold);
      if (lvl > st.chargeLvl) res.tierUp = lvl;
      st.chargeLvl = lvl;
    }
  } else if (!inp.held && st.charging) {
    const heldS = st.chargeHold;
    const lvl = spinChargeTier(heldS);
    st.charging = false;
    if (lvl >= 1) {
      const hurricane = isHurricaneHold(heldS);
      const dur = spinDurationForHold(heldS);
      st.spinLvl = lvl;
      st.spinDur = dur;
      st.spinHurricane = hurricane;
      st.spinTurns = spinTurnsForDuration(dur, hurricane);
      st.spinning = true;
      st.spinU = 0;
      res.startedSpin = true;
      res.startedHurricane = hurricane;
    } else {
      st.chargeU = 0;
    }
    st.chargeHold = 0;
    st.chargeLvl = 0;
  } else if (!inp.held || !inp.canCharge || st.dizzyT > 0) {
    st.charging = false;
    st.chargeU = 0;
    st.chargeHold = 0;
    st.chargeLvl = 0;
  }

  if (st.spinning) {
    const dur = Math.max(0.2, st.spinDur || SPIN_QUICK_DUR_S);
    st.spinU += dt / dur;
    if (st.spinU >= 1) {
      const wasHurricane = st.spinHurricane;
      st.spinning = false;
      st.spinU = 0;
      st.chargeU = 0;
      st.spinHurricane = false;
      if (wasHurricane) {
        st.dizzyT = SPIN_DIZZY_DUR_S;
        res.startedDizzy = true;
      }
    }
  }

  return res;
}
