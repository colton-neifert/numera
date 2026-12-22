/**
 * NUM-131: Pure bridge that feeds Player 2's own movement, combat, and save-profile state into the shared `live`
 * object while Player 2's real Hero (<Humanoid hero /> -> <AuthoredHeroPart /> -> <HeroProposalRig />) runs its
 * useFrame animation pass, then restores Player 1's exact `live` state immediately afterward.
 *
 * Zero Three.js or DOM imports so Node unit tests can exercise every mapping and round-trip invariant directly.
 */
import { P2_TUNE, type P2State } from "./splitCoopRules";
import type { P2ProfileInfo } from "./partnerTagRules";
import { p2EquippedBow, p2EquippedMelee } from "./p2GearRules";

export type P2AnimScratch = {
  footPhase: number;
  swimPhase: number;
  swimBreath: number;
  standLift: number;
  hemLag: number;
  hairLag: number;
  blinkN: number;
  aimWink: boolean;
  bottleLook: number;
  bottleSwish: number;
  idleKicks: number;
  turnStopFx: number;
  glance: number;
  cheerT: number;
  bowAt: unknown;
  horseWhip: number;
  reinOk: boolean;
};

export function createP2AnimScratch(): P2AnimScratch {
  return {
    footPhase: 0,
    swimPhase: 0,
    swimBreath: 0,
    standLift: 0,
    hemLag: 0,
    hairLag: 0,
    blinkN: 0,
    aimWink: false,
    bottleLook: 0,
    bottleSwish: 0,
    idleKicks: 0,
    turnStopFx: 0,
    glance: 0,
    cheerT: 0,
    bowAt: null,
    horseWhip: 0,
    reinOk: false,
  };
}

const SCRATCH_KEYS = [
  "footPhase",
  "swimPhase",
  "swimBreath",
  "standLift",
  "hemLag",
  "hairLag",
  "blinkN",
  "aimWink",
  "bottleLook",
  "bottleSwish",
  "idleKicks",
  "turnStopFx",
  "glance",
  "cheerT",
  "bowAt",
  "horseWhip",
  "reinOk",
] as const;

export type P2HeldState = {
  hasSword: boolean;
  hasShield: boolean;
  hasBow: boolean;
  holding: "none" | "sword" | "bow" | "axe" | "bomb";
  blade: "steel";
  bladeMode: "gear" | "steel";
};

/** Resolve Player 2's active held item & sword blade mode purely from P2's own real save profile. */
export function p2HeldState(profile: P2ProfileInfo, bombHeld: boolean, swingT: number): P2HeldState {
  const meleeGear = p2EquippedMelee(profile);
  const bowGear = p2EquippedBow(profile);
  const hasSword = Boolean(profile.hasSword || meleeGear);
  const hasShield = Boolean(profile.hasShield);
  const hasBow = Boolean(profile.hasBow || bowGear);
  let holding: P2HeldState["holding"] = "none";
  if (bombHeld) {
    holding = "bomb";
  } else if (swingT > 0 && hasSword) {
    holding = "sword";
  } else if (profile.holding === "sword" && hasSword) {
    holding = "sword";
  } else if (profile.holding === "bow" && hasBow) {
    holding = "bow";
  } else if (profile.holding === "axe" && profile.hasAxe) {
    holding = "axe";
  }
  return {
    hasSword,
    hasShield,
    hasBow,
    holding,
    blade: "steel",
    bladeMode: meleeGear ? "gear" : "steel",
  };
}

const EMPTY_ARR: readonly unknown[] = Object.freeze([]);

export type P2LiveOpts = {
  bombHeld: boolean;
  yawRate: number;
  jumpStretch: number;
  hurtT: number;
};

export type P2LiveSnapshot = Record<string, unknown>;

/**
 * Copy P2's movement, combat, save-profile gear, and scratch fields into `liveObj` (capturing P1's prior values
 * in the returned snapshot). Every P1-only action state is neutralized so P1's riding/climbing/sitting/etc. never
 * bleeds onto Player 2.
 */
export function applyP2ToLive(
  liveObj: Record<string, unknown>,
  p2: P2State,
  profile: P2ProfileInfo,
  scratch: P2AnimScratch,
  opts: P2LiveOpts,
): P2LiveSnapshot {
  const held = p2HeldState(profile, opts.bombHeld, p2.swingT);
  const swinging = p2.swingT > 0 && held.hasSword && !opts.bombHeld;
  const swingU = swinging ? Math.max(0, Math.min(1, 1 - p2.swingT / P2_TUNE.swingS)) : 0;

  const patch: Record<string, unknown> = {
    // Transform & locomotion
    x: p2.x,
    y: p2.y,
    z: p2.z,
    yaw: p2.yaw + Math.PI,
    yawRate: opts.yawRate,
    speed: p2.speed,
    groundSpeed: p2.speed,
    strafe: 0,
    sprinting: p2.sprinting,
    sprintBoost: p2.sprinting,
    grounded: p2.grounded,
    airVy: p2.vy,
    jumpStretch: opts.jumpStretch,
    landSquash: p2.grounded && p2.rollT <= 0 ? p2.landSquash : 0,
    rolling: p2.rollT > 0,
    swim: p2.swim,
    under: false,
    crouch: false,
    winded: false,

    // Combat & held items from P2's own save profile
    hasSword: held.hasSword,
    hasShield: held.hasShield,
    holding: held.holding,
    blade: held.blade,
    itemsAway: false,
    swinging,
    swingKind: p2.combo,
    swingU,
    combo: p2.combo,
    heavySeed: 0,
    shieldUp: Boolean(p2.guard && held.hasShield && !opts.bombHeld),
    shieldKneel: false,
    shieldTilt: 0,
    bombCarry: opts.bombHeld,
    bombWind: 0,
    bombFollow: 0,
    hurtT: opts.hurtT,
    knock: 0,
    heroFlash: 0,

    // Neutralized P1-only action states (prevent P1's actions from leaking onto P2)
    mounted: false,
    mountT: 0,
    dismountT: 0,
    mountPose: 0,
    rideKind: "",
    horseBob: 0,
    horseRock: 0,
    horseLean: 0,
    horseGallop: false,
    horseGallopW: 0,
    horseRear: 0,
    horseSettle: 0,
    bikePitch: 0,
    climbing: null,
    climbPhase: 0,
    climbV: 0,
    cliffLean: 0,
    cliffLeap: 0,
    ledge: null,
    gliding: false,
    ocarina: false,
    sit: false,
    sitAt: null,
    groundSit: false,
    bed: null,
    bigDaddy: false,
    getItem: null,
    chestOpen: null,
    doorUse: null,
    shopDoor: null,
    talking: false,
    talkNpc: null,
    talkLine: "",
    ceremony: 0,
    titlePose: false,
    passedOut: false,
    reviveT: 0,
    wakeT: 0,
    dizzyT: 0,
    lavaSink: 0,
    pushing: false,
    pulling: false,
    pushBrace: false,
    pushU: 0,
    gripStow: false,
    lesson: false,
    potHeld: null,
    heldRock: false,
    hook: null,
    zipping: false,
    dragonRide: false,
    wildRide: false,
    storyHand: false,
    qaSwing: null,
    qaFlip: null,
    lock: null,
    viewerAnim: null,
    charView: false,
    booms: EMPTY_ARR,
    throws: EMPTY_ARR,
    charging: false,
    chargeU: 0,
    spinning: false,
    spinU: 0,
    spinTurns: 0,
    spinHurricane: false,
    slingPull: 0,
    dashCast: 0,
    growCast: 0,
    lightCast: 0,
    sparkCast: 0,
    flipLand: 0,
    hop: 0,
    leap: 0,
    diveU: 0,
    grabT: 0,
    reachBackAt: -99,
  };

  for (const k of SCRATCH_KEYS) {
    patch[k] = scratch[k];
  }

  const snap: P2LiveSnapshot = {};
  for (const k of Object.keys(patch)) {
    if (k in liveObj) snap[k] = liveObj[k];
    liveObj[k] = patch[k];
  }
  return snap;
}

/** Save P2's updated animation scratch fields and restore every snapshotted Player 1 field back into `liveObj`. */
export function restoreP1Live(
  liveObj: Record<string, unknown>,
  snap: P2LiveSnapshot,
  scratch: P2AnimScratch,
): void {
  for (const k of SCRATCH_KEYS) {
    if (k in liveObj) (scratch as Record<string, unknown>)[k] = liveObj[k];
  }
  for (const k of Object.keys(snap)) {
    liveObj[k] = snap[k];
  }
}
