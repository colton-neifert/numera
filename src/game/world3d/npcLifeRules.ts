/**
 * Free-living villager rules (pure TypeScript, no Three.js / React imports so node tests run directly).
 */

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smoothStep = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function wrapAngle(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function approachAngle(cur: number, want: number, maxStep: number) {
  const d = wrapAngle(want - cur);
  if (Math.abs(d) <= maxStep) return want;
  return cur + Math.sign(d) * maxStep;
}

/** Base lift of a seated villager; FolkRig fine-tunes it for the villager's own leg length. */
export const RIDER_LIFT = 0.64;

export function mountCurve(u: number) {
  const t = clamp01(u);
  const reach = smoothStep(t / 0.3);
  const lift = smoothStep((t - 0.22) / 0.56);
  const legSwing = Math.sin(clamp01((t - 0.32) / 0.46) * Math.PI);
  const seat = smoothStep((t - 0.65) / 0.35);
  return {
    reach,
    sideOffset: lerp(-0.82, 0, smoothStep((t - 0.28) / 0.52)),
    heightOffset: lift * RIDER_LIFT + legSwing * 0.14,
    legSwing,
    seatBlend: seat,
  };
}

export function dismountCurve(u: number) {
  return mountCurve(1 - clamp01(u));
}

export function lieCrossedCurve(u: number) {
  const t = clamp01(u);
  const kneel = smoothStep(t / 0.42);
  const recline = smoothStep((t - 0.38) / 0.44);
  const crossLegs = smoothStep((t - 0.68) / 0.32);
  const dropY = (-0.34 * kneel - 0.44 * recline) || 0;
  const torsoBack = (kneel * (1 - recline) * 0.22 - recline * 1.28) || 0;
  return { kneel, recline, crossLegs, dropY, torsoBack };
}

export function swimCurve(u: number) {
  const t = smoothStep(u);
  return {
    pitch: t * 1.36,
    stroke: t,
    floatY: (-0.38 * t) || 0,
  };
}

export function doorPassCurve(u: number) {
  const t = clamp01(u);
  const reach = Math.sin(clamp01(t / 0.35) * Math.PI);
  const walkU = smoothStep((t - 0.22) / 0.72);
  const doorOpen = t >= 0.08 && t <= 0.92;
  return { reach, walkU, doorOpen };
}

export type TagKid = {
  id: string;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  isIt: boolean;
  hopT: number;
};

export type TagState = {
  centerX: number;
  centerZ: number;
  radius: number;
  kids: TagKid[];
  cooldown: number;
  tagCount: number;
  lastShout: string;
  shoutTimer: number;
};

export function createTagGame(centerX: number, centerZ: number, radius: number, ids: readonly string[]): TagState {
  const kids: TagKid[] = ids.map((id, i) => {
    const a = (i / Math.max(1, ids.length)) * Math.PI * 2;
    const r = radius * 0.55;
    return {
      id,
      x: centerX + Math.cos(a) * r,
      z: centerZ + Math.sin(a) * r,
      vx: 0,
      vz: 0,
      yaw: a + Math.PI * 0.5,
      isIt: i === 0,
      hopT: 0,
    };
  });
  return { centerX, centerZ, radius, kids, cooldown: 0.5, tagCount: 0, lastShout: "", shoutTimer: 0 };
}

export function stepTagGame(state: TagState, dt: number, timeSec: number) {
  const stepDt = Math.min(0.1, Math.max(0, dt));
  state.cooldown = Math.max(0, state.cooldown - stepDt);
  state.shoutTimer = Math.max(0, state.shoutTimer - stepDt);

  const it = state.kids.find((k) => k.isIt) ?? state.kids[0];
  if (!it || state.kids.length < 2) return;

  let target = state.kids.find((k) => !k.isIt)!;
  let bestD = Infinity;
  for (const k of state.kids) {
    if (k.isIt) continue;
    const d = Math.hypot(k.x - it.x, k.z - it.z);
    if (d < bestD) {
      bestD = d;
      target = k;
    }
  }

  for (let i = 0; i < state.kids.length; i++) {
    const k = state.kids[i]!;
    k.hopT = Math.max(0, k.hopT - stepDt);
    let dx = 0;
    let dz = 0;
    if (k.isIt) {
      const pause = state.cooldown > 1.15 ? 0.25 : 1.0;
      dx = (target.x - k.x) * pause;
      dz = (target.z - k.z) * pause;
    } else {
      const awayX = k.x - it.x;
      const awayZ = k.z - it.z;
      const ad = Math.hypot(awayX, awayZ) || 1;
      const weave = Math.sin(timeSec * 1.9 + i * 2.3) * 0.55;
      const tx = -awayZ / ad;
      const tz = awayX / ad;
      dx = awayX / ad + tx * weave;
      dz = awayZ / ad + tz * weave;

      const cx = state.centerX - k.x;
      const cz = state.centerZ - k.z;
      const cd = Math.hypot(cx, cz);
      if (cd > state.radius * 0.72) {
        const pull = (cd - state.radius * 0.72) / (state.radius * 0.28);
        dx += (cx / (cd || 1)) * (1.2 + pull * 1.8) + (-cz / (cd || 1)) * 0.45;
        dz += (cz / (cd || 1)) * (1.2 + pull * 1.8) + (cx / (cd || 1)) * 0.45;
      }

      for (const other of state.kids) {
        if (other === k || other.isIt) continue;
        const sx = k.x - other.x;
        const sz = k.z - other.z;
        const sd = Math.hypot(sx, sz);
        if (sd > 0.01 && sd < 2.1) {
          dx += (sx / sd) * (2.1 - sd) * 0.7;
          dz += (sz / sd) * (2.1 - sd) * 0.7;
        }
      }
    }

    const len = Math.hypot(dx, dz);
    const speed = k.isIt ? 3.55 : 3.25;
    const tvx = len > 0.01 ? (dx / len) * speed : 0;
    const tvz = len > 0.01 ? (dz / len) * speed : 0;
    const blend = 1 - Math.exp(-stepDt * 7.5);
    k.vx += (tvx - k.vx) * blend;
    k.vz += (tvz - k.vz) * blend;
    k.x += k.vx * stepDt;
    k.z += k.vz * stepDt;

    const rx = k.x - state.centerX;
    const rz = k.z - state.centerZ;
    const rd = Math.hypot(rx, rz);
    if (rd > state.radius) {
      k.x = state.centerX + (rx / rd) * state.radius;
      k.z = state.centerZ + (rz / rd) * state.radius;
    }

    if (Math.hypot(k.vx, k.vz) > 0.2) {
      const wantYaw = Math.atan2(-k.vx, -k.vz);
      k.yaw = approachAngle(k.yaw, wantYaw, stepDt * 9);
    }
  }

  if (state.cooldown <= 0 && bestD < 1.05) {
    it.isIt = false;
    target.isIt = true;
    target.hopT = 0.5;
    it.hopT = 0.35;
    state.cooldown = 1.8;
    state.tagCount += 1;
    const shouts = ["Tag! You're it!", "Gotcha! You're it!", "Tag! Catch me!", "Hehe, you're it!"];
    state.lastShout = shouts[state.tagCount % shouts.length]!;
    state.shoutTimer = 2.4;
  }
}

export type RiderPhase = "walkToHorse" | "mounting" | "riding" | "dismounting" | "visiting";

export type RiderState = {
  phase: RiderPhase;
  phaseT: number;
  route: readonly { x: number; z: number }[];
  wpIdx: number;
  dir: 1 | -1;
  horseX: number;
  horseZ: number;
  horseYaw: number;
  horseSpeed: number;
  riderX: number;
  riderZ: number;
  riderYaw: number;
  visitOffset: { dx: number; dz: number };
};

export const MOUNT_DUR = 1.4;
export const DISMOUNT_DUR = 1.4;

export function createRiderState(route: readonly { x: number; z: number }[], visitOffset = { dx: 3.4, dz: 2.2 }): RiderState {
  const p0 = route[0]!;
  const p1 = route[1] ?? p0;
  const yaw = Math.atan2(-(p1.x - p0.x), -(p1.z - p0.z));
  return {
    phase: "walkToHorse",
    phaseT: 0,
    route,
    wpIdx: 0,
    dir: 1,
    horseX: p0.x,
    horseZ: p0.z,
    horseYaw: yaw,
    horseSpeed: 0,
    riderX: p0.x + visitOffset.dx,
    riderZ: p0.z + visitOffset.dz,
    riderYaw: yaw,
    visitOffset,
  };
}

export function stepRiderState(s: RiderState, dt: number) {
  const stepDt = Math.min(0.1, Math.max(0, dt));
  s.phaseT += stepDt;

  const leftX = -Math.cos(s.horseYaw);
  const leftZ = Math.sin(s.horseYaw);
  const stirrupX = s.horseX + leftX * 0.82;
  const stirrupZ = s.horseZ + leftZ * 0.82;

  if (s.phase === "walkToHorse") {
    s.horseSpeed = 0;
    const dx = stirrupX - s.riderX;
    const dz = stirrupZ - s.riderZ;
    const d = Math.hypot(dx, dz);
    if (d < 0.16) {
      s.riderX = stirrupX;
      s.riderZ = stirrupZ;
      s.phase = "mounting";
      s.phaseT = 0;
    } else {
      const sp = Math.min(d, 1.85 * stepDt);
      s.riderX += (dx / d) * sp;
      s.riderZ += (dz / d) * sp;
      s.riderYaw = approachAngle(s.riderYaw, Math.atan2(-dx, -dz), stepDt * 7);
    }
    return;
  }

  if (s.phase === "mounting") {
    s.horseSpeed = 0;
    const u = clamp01(s.phaseT / MOUNT_DUR);
    const c = mountCurve(u);
    s.riderX = s.horseX + leftX * (-c.sideOffset);
    s.riderZ = s.horseZ + leftZ * (-c.sideOffset);
    s.riderYaw = approachAngle(s.riderYaw, s.horseYaw, stepDt * 6);
    if (s.phaseT >= MOUNT_DUR) {
      s.phase = "riding";
      s.phaseT = 0;
      s.wpIdx = Math.max(0, Math.min(s.route.length - 1, s.wpIdx + s.dir));
    }
    return;
  }

  if (s.phase === "riding") {
    const tgt = s.route[s.wpIdx]!;
    const dx = tgt.x - s.horseX;
    const dz = tgt.z - s.horseZ;
    const d = Math.hypot(dx, dz);
    if (d < 0.7) {
      const atEnd = (s.dir === 1 && s.wpIdx >= s.route.length - 1) || (s.dir === -1 && s.wpIdx <= 0);
      if (atEnd) {
        s.horseSpeed = 0;
        s.dir = s.dir === 1 ? -1 : 1;
        s.phase = "dismounting";
        s.phaseT = 0;
      } else {
        s.wpIdx += s.dir;
      }
    } else {
      const wantSpeed = d < 3.0 ? Math.max(1.5, d * 1.4) : 4.6;
      s.horseSpeed += (wantSpeed - s.horseSpeed) * (1 - Math.exp(-stepDt * 4));
      const sp = Math.min(d, s.horseSpeed * stepDt);
      s.horseX += (dx / d) * sp;
      s.horseZ += (dz / d) * sp;
      s.horseYaw = approachAngle(s.horseYaw, Math.atan2(-dx, -dz), stepDt * 3.8);
    }
    s.riderX = s.horseX;
    s.riderZ = s.horseZ;
    s.riderYaw = s.horseYaw;
    return;
  }

  if (s.phase === "dismounting") {
    s.horseSpeed = 0;
    const u = clamp01(s.phaseT / DISMOUNT_DUR);
    const c = dismountCurve(u);
    s.riderX = s.horseX + leftX * (-c.sideOffset);
    s.riderZ = s.horseZ + leftZ * (-c.sideOffset);
    s.riderYaw = approachAngle(s.riderYaw, s.horseYaw, stepDt * 5);
    if (s.phaseT >= DISMOUNT_DUR) {
      s.phase = "visiting";
      s.phaseT = 0;
    }
    return;
  }

  s.horseSpeed = 0;
  const vx = s.horseX + s.visitOffset.dx;
  const vz = s.horseZ + s.visitOffset.dz;
  const dx = vx - s.riderX;
  const dz = vz - s.riderZ;
  const d = Math.hypot(dx, dz);
  if (d > 0.25 && s.phaseT < 7.5) {
    const sp = Math.min(d, 1.55 * stepDt);
    s.riderX += (dx / d) * sp;
    s.riderZ += (dz / d) * sp;
    s.riderYaw = approachAngle(s.riderYaw, Math.atan2(-dx, -dz), stepDt * 6);
  }
  if (s.phaseT >= 8.5) {
    s.phase = "walkToHorse";
    s.phaseT = 0;
  }
}

export type SwimmerPhase = "relaxShore" | "wadeIn" | "swim" | "wadeOut";

export type SwimmerState = {
  phase: SwimmerPhase;
  phaseT: number;
  shoreX: number;
  shoreZ: number;
  waterX: number;
  waterZ: number;
  swimRadius: number;
  x: number;
  z: number;
  yaw: number;
  swimBlend: number;
  swimAngle: number;
};

export function createSwimmerState(
  shoreX: number,
  shoreZ: number,
  waterX: number,
  waterZ: number,
  swimRadius = 3.2,
  startPhase: SwimmerPhase = "swim",
): SwimmerState {
  const inWater = startPhase === "swim";
  return {
    phase: startPhase,
    phaseT: 0,
    shoreX,
    shoreZ,
    waterX,
    waterZ,
    swimRadius,
    x: inWater ? waterX + swimRadius : shoreX,
    z: inWater ? waterZ : shoreZ,
    yaw: Math.atan2(-(waterX - shoreX), -(waterZ - shoreZ)),
    swimBlend: inWater ? 1 : 0,
    swimAngle: 0,
  };
}

export function stepSwimmerState(s: SwimmerState, dt: number) {
  const stepDt = Math.min(0.1, Math.max(0, dt));
  s.phaseT += stepDt;

  const entryX = s.waterX + Math.cos(s.swimAngle) * s.swimRadius;
  const entryZ = s.waterZ + Math.sin(s.swimAngle) * s.swimRadius;

  if (s.phase === "relaxShore") {
    s.swimBlend = Math.max(0, s.swimBlend - stepDt * 1.4);
    if (s.phaseT >= 7.0) {
      s.phase = "wadeIn";
      s.phaseT = 0;
    }
    return;
  }

  if (s.phase === "wadeIn") {
    const dx = entryX - s.x;
    const dz = entryZ - s.z;
    const d = Math.hypot(dx, dz);
    const totalD = Math.max(1, Math.hypot(entryX - s.shoreX, entryZ - s.shoreZ));
    const progress = clamp01(1 - d / totalD);
    const targetBlend = smoothStep((progress - 0.55) / 0.45);
    s.swimBlend += (targetBlend - s.swimBlend) * (1 - Math.exp(-stepDt * 5));
    if (d < 0.25) {
      s.phase = "swim";
      s.phaseT = 0;
    } else {
      const sp = Math.min(d, 1.45 * stepDt);
      s.x += (dx / d) * sp;
      s.z += (dz / d) * sp;
      s.yaw = approachAngle(s.yaw, Math.atan2(-dx, -dz), stepDt * 5);
    }
    return;
  }

  if (s.phase === "swim") {
    s.swimBlend = Math.min(1, s.swimBlend + stepDt * 1.6);
    const angSpeed = 0.42;
    s.swimAngle += angSpeed * stepDt;
    const nx = s.waterX + Math.cos(s.swimAngle) * s.swimRadius;
    const nz = s.waterZ + Math.sin(s.swimAngle) * s.swimRadius;
    const dx = nx - s.x;
    const dz = nz - s.z;
    s.x = nx;
    s.z = nz;
    if (Math.hypot(dx, dz) > 1e-4) {
      s.yaw = approachAngle(s.yaw, Math.atan2(-dx, -dz), stepDt * 6);
    }
    if (s.phaseT >= 15.0) {
      s.phase = "wadeOut";
      s.phaseT = 0;
    }
    return;
  }

  const dx = s.shoreX - s.x;
  const dz = s.shoreZ - s.z;
  const d = Math.hypot(dx, dz);
  const totalD = Math.max(1, Math.hypot(s.shoreX - s.waterX, s.shoreZ - s.waterZ));
  const progress = clamp01(1 - d / totalD);
  const targetBlend = 1 - smoothStep(progress / 0.48);
  s.swimBlend += (targetBlend - s.swimBlend) * (1 - Math.exp(-stepDt * 5));
  if (d < 0.25) {
    s.swimBlend = 0;
    s.phase = "relaxShore";
    s.phaseT = 0;
  } else {
    const sp = Math.min(d, 1.45 * stepDt);
    s.x += (dx / d) * sp;
    s.z += (dz / d) * sp;
    s.yaw = approachAngle(s.yaw, Math.atan2(-dx, -dz), stepDt * 5);
  }
}

export type CookStage = "knead" | "loadPeel" | "slideIn" | "tendFire" | "pullOut" | "serve";

const COOK_CYCLE: readonly { stage: CookStage; dur: number }[] = [
  { stage: "knead", dur: 4.5 },
  { stage: "loadPeel", dur: 2.0 },
  { stage: "slideIn", dur: 2.2 },
  { stage: "tendFire", dur: 4.8 },
  { stage: "pullOut", dur: 2.4 },
  { stage: "serve", dur: 2.8 },
];

export function cookStageAt(t: number): { stage: CookStage; u: number } {
  const total = COOK_CYCLE.reduce((a, c) => a + c.dur, 0);
  let r = ((t % total) + total) % total;
  for (const c of COOK_CYCLE) {
    if (r < c.dur) return { stage: c.stage, u: r / c.dur };
    r -= c.dur;
  }
  return { stage: "knead", u: 0 };
}

export type LoungerPhase = "stroll" | "walkToFire" | "lieDown" | "lieCrossed" | "getUp" | "stretch";

export type LoungerState = {
  phase: LoungerPhase;
  phaseT: number;
  fireSpotX: number;
  fireSpotZ: number;
  fireX: number;
  fireZ: number;
  strollX: number;
  strollZ: number;
  x: number;
  z: number;
  yaw: number;
  lieU: number;
};

export const LIE_DUR = 1.9;

export function createLoungerState(
  fireX: number,
  fireZ: number,
  fireSpotX: number,
  fireSpotZ: number,
  strollX: number,
  strollZ: number,
  startLying = true,
): LoungerState {
  const faceFire = Math.atan2(-(fireX - fireSpotX), -(fireZ - fireSpotZ));
  return {
    phase: startLying ? "lieCrossed" : "walkToFire",
    phaseT: 0,
    fireSpotX,
    fireSpotZ,
    fireX,
    fireZ,
    strollX,
    strollZ,
    x: startLying ? fireSpotX : strollX,
    z: startLying ? fireSpotZ : strollZ,
    yaw: faceFire,
    lieU: startLying ? 1 : 0,
  };
}

export function stepLoungerState(s: LoungerState, dt: number) {
  const stepDt = Math.min(0.1, Math.max(0, dt));
  s.phaseT += stepDt;
  const faceFire = Math.atan2(-(s.fireX - s.fireSpotX), -(s.fireZ - s.fireSpotZ));

  if (s.phase === "walkToFire") {
    s.lieU = Math.max(0, s.lieU - stepDt);
    const dx = s.fireSpotX - s.x;
    const dz = s.fireSpotZ - s.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.18) {
      s.x = s.fireSpotX;
      s.z = s.fireSpotZ;
      s.phase = "lieDown";
      s.phaseT = 0;
    } else {
      const sp = Math.min(d, 1.5 * stepDt);
      s.x += (dx / d) * sp;
      s.z += (dz / d) * sp;
      s.yaw = approachAngle(s.yaw, Math.atan2(-dx, -dz), stepDt * 6);
    }
    return;
  }

  if (s.phase === "lieDown") {
    s.yaw = approachAngle(s.yaw, faceFire + 0.55, stepDt * 4);
    s.lieU = clamp01(s.phaseT / LIE_DUR);
    if (s.phaseT >= LIE_DUR) {
      s.lieU = 1;
      s.phase = "lieCrossed";
      s.phaseT = 0;
    }
    return;
  }

  if (s.phase === "lieCrossed") {
    s.lieU = 1;
    s.yaw = approachAngle(s.yaw, faceFire + 0.55, stepDt * 3);
    if (s.phaseT >= 14.0) {
      s.phase = "getUp";
      s.phaseT = 0;
    }
    return;
  }

  if (s.phase === "getUp") {
    s.lieU = clamp01(1 - s.phaseT / LIE_DUR);
    if (s.phaseT >= LIE_DUR) {
      s.lieU = 0;
      s.phase = "stretch";
      s.phaseT = 0;
    }
    return;
  }

  if (s.phase === "stretch") {
    s.lieU = 0;
    if (s.phaseT >= 2.2) {
      s.phase = "stroll";
      s.phaseT = 0;
    }
    return;
  }

  s.lieU = 0;
  const dx = s.strollX - s.x;
  const dz = s.strollZ - s.z;
  const d = Math.hypot(dx, dz);
  if (d > 0.25 && s.phaseT < 7.0) {
    const sp = Math.min(d, 1.45 * stepDt);
    s.x += (dx / d) * sp;
    s.z += (dz / d) * sp;
    s.yaw = approachAngle(s.yaw, Math.atan2(-dx, -dz), stepDt * 6);
  }
  if (s.phaseT >= 8.0) {
    s.phase = "walkToFire";
    s.phaseT = 0;
  }
}

export type DoorVisitorPhase = "outsideErrand" | "walkToDoor" | "entering" | "inside" | "exiting";

export type DoorVisitorState = {
  houseId: string;
  phase: DoorVisitorPhase;
  phaseT: number;
  errandX: number;
  errandZ: number;
  doorOutX: number;
  doorOutZ: number;
  doorInX: number;
  doorInZ: number;
  x: number;
  z: number;
  yaw: number;
  doorOpen: boolean;
  doorReach: number;
  isInside: boolean;
};

export const DOOR_PASS_DUR = 2.0;

export function createDoorVisitorState(
  houseId: string,
  errandX: number,
  errandZ: number,
  doorOutX: number,
  doorOutZ: number,
  doorInX: number,
  doorInZ: number,
  startPhase: DoorVisitorPhase = "walkToDoor",
): DoorVisitorState {
  const inside = startPhase === "inside";
  return {
    houseId,
    phase: startPhase,
    phaseT: 0,
    errandX,
    errandZ,
    doorOutX,
    doorOutZ,
    doorInX,
    doorInZ,
    x: inside ? doorInX : errandX,
    z: inside ? doorInZ : errandZ,
    yaw: Math.atan2(-(doorInX - doorOutX), -(doorInZ - doorOutZ)),
    doorOpen: false,
    doorReach: 0,
    isInside: inside,
  };
}

export function stepDoorVisitorState(s: DoorVisitorState, dt: number) {
  const stepDt = Math.min(0.1, Math.max(0, dt));
  s.phaseT += stepDt;
  s.doorOpen = false;
  s.doorReach = 0;

  if (s.phase === "outsideErrand") {
    s.isInside = false;
    const dx = s.errandX - s.x;
    const dz = s.errandZ - s.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.25) {
      const sp = Math.min(d, 1.45 * stepDt);
      s.x += (dx / d) * sp;
      s.z += (dz / d) * sp;
      s.yaw = approachAngle(s.yaw, Math.atan2(-dx, -dz), stepDt * 6);
    }
    if (s.phaseT >= 7.5) {
      s.phase = "walkToDoor";
      s.phaseT = 0;
    }
    return;
  }

  if (s.phase === "walkToDoor") {
    s.isInside = false;
    const dx = s.doorOutX - s.x;
    const dz = s.doorOutZ - s.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.22) {
      s.x = s.doorOutX;
      s.z = s.doorOutZ;
      s.phase = "entering";
      s.phaseT = 0;
    } else {
      const sp = Math.min(d, 1.55 * stepDt);
      s.x += (dx / d) * sp;
      s.z += (dz / d) * sp;
      s.yaw = approachAngle(s.yaw, Math.atan2(-dx, -dz), stepDt * 6);
    }
    return;
  }

  if (s.phase === "entering") {
    s.isInside = false;
    const c = doorPassCurve(s.phaseT / DOOR_PASS_DUR);
    s.doorOpen = c.doorOpen;
    s.doorReach = c.reach;
    s.x = lerp(s.doorOutX, s.doorInX, c.walkU);
    s.z = lerp(s.doorOutZ, s.doorInZ, c.walkU);
    s.yaw = approachAngle(s.yaw, Math.atan2(-(s.doorInX - s.doorOutX), -(s.doorInZ - s.doorOutZ)), stepDt * 8);
    if (s.phaseT >= DOOR_PASS_DUR) {
      s.isInside = true;
      s.phase = "inside";
      s.phaseT = 0;
    }
    return;
  }

  if (s.phase === "inside") {
    s.isInside = true;
    if (s.phaseT >= 11.0) {
      s.isInside = false;
      s.phase = "exiting";
      s.phaseT = 0;
    }
    return;
  }

  s.isInside = false;
  const c = doorPassCurve(1 - s.phaseT / DOOR_PASS_DUR);
  s.doorOpen = c.doorOpen;
  s.doorReach = c.reach;
  s.x = lerp(s.doorOutX, s.doorInX, c.walkU);
  s.z = lerp(s.doorOutZ, s.doorInZ, c.walkU);
  s.yaw = approachAngle(s.yaw, Math.atan2(-(s.doorOutX - s.doorInX), -(s.doorOutZ - s.doorInZ)), stepDt * 8);
  if (s.phaseT >= DOOR_PASS_DUR) {
    s.phase = "outsideErrand";
    s.phaseT = 0;
  }
}

export type DozySlot = "sleep" | "treehouseYard" | "campfire" | "pondBank" | "nap";

export function dozySlotFor(clockSec: number, night: boolean): DozySlot {
  if (night) return "sleep";
  const cycle = 96;
  const u = ((clockSec % cycle) + cycle) % cycle;
  if (u < 22) return "treehouseYard";
  if (u < 46) return "campfire";
  if (u < 70) return "pondBank";
  return "nap";
}

export const DOZY_DAY_LINES: Record<DozySlot, string> = {
  sleep: "Mmm... five more minutes...",
  treehouseYard: "Ah, stretching my legs! Used to watch that old treehouse from the grass all day.",
  campfire: "Nothing beats a warm fire after a good sleep. Even I can't nap all day!",
  pondBank: "Came down to watch the pond. Fresh air wakes a fellow right up.",
  nap: "Just resting my eyes for a quick afternoon nap, then I'm back up!",
};

export const EVERYDAY_ACTIVITIES = [
  "rideHorse",
  "swim",
  "playTag",
  "cookPizza",
  "lieByFire",
  "visitHouse",
  "stretch",
  "chat",
  "watchWater",
] as const;

export type EverydayActivity = (typeof EVERYDAY_ACTIVITIES)[number];

export function pickEverydayActivity(seed: number, slot: number): EverydayActivity {
  const idx = Math.abs(Math.floor(seed * 7 + slot * 5)) % EVERYDAY_ACTIVITIES.length;
  return EVERYDAY_ACTIVITIES[idx]!;
}

/* -------------------------------------------------------------------------- */
/*  Pizza oven patience gift                                                  */
/* -------------------------------------------------------------------------- */

export const PIZZA_WAIT_RADIUS = 4.6;
export const PIZZA_TALK_RADIUS = 2.6;
export const PIZZA_BUMP_RADIUS = 0.85;
export const PIZZA_WAIT_MIN_SEC = 5.5;

export const PIZZA_GIFT_LINE =
  "Wow, you've been waiting patiently! Here, have a piece of fresh pizza.";
export const PIZZA_EARLY_LINE =
  "Hold on, the pizza's still baking! Wait patiently and I'll save you a piece.";
export const PIZZA_AFTER_LINE =
  "Hope you liked that slice! I'll start kneading another pie in a moment.";
export const PIZZA_ARRIVED_LATE_LINE =
  "This pie just came out! Wait by the oven while I bake the next one and I'll share a piece.";

export function isCookBakingStage(stage: CookStage): boolean {
  return stage === "knead" || stage === "loadPeel" || stage === "slideIn" || stage === "tendFire";
}

export function isCookDoneStage(stage: CookStage): boolean {
  return stage === "pullOut" || stage === "serve";
}

export type PizzaPatienceState = {
  waitSec: number;
  waiting: boolean;
  readyToGift: boolean;
  giftedThisBatch: boolean;
  lastStage: CookStage;
  botherCount: number;
};

export function createPizzaPatienceState(): PizzaPatienceState {
  return {
    waitSec: 0,
    waiting: false,
    readyToGift: false,
    giftedThisBatch: false,
    lastStage: "knead",
    botherCount: 0,
  };
}

export function stepPizzaPatience(
  s: PizzaPatienceState,
  input: {
    dt: number;
    stage: CookStage;
    heroDist: number;
    heroSwinging?: boolean;
  },
) {
  const stepDt = Math.min(0.1, Math.max(0, input.dt));
  const { stage, heroDist, heroSwinging } = input;

  // Starting a fresh pie resets batch gift flag
  if (stage === "knead" && s.lastStage !== "knead") {
    s.giftedThisBatch = false;
    s.readyToGift = false;
  }
  s.lastStage = stage;

  // Walking away resets patient waiting
  if (heroDist > PIZZA_WAIT_RADIUS) {
    s.waiting = false;
    s.waitSec = 0;
    s.readyToGift = false;
    return;
  }

  // Bothering the cook (swinging weapon or crowding into them) resets patient waiting
  if (heroSwinging || heroDist < PIZZA_BUMP_RADIUS) {
    s.waiting = false;
    s.waitSec = 0;
    s.readyToGift = false;
    s.botherCount++;
    return;
  }

  if (isCookBakingStage(stage) && !s.giftedThisBatch) {
    s.waiting = true;
    s.waitSec += stepDt;
  } else if (isCookDoneStage(stage) && !s.giftedThisBatch) {
    if (s.waitSec >= PIZZA_WAIT_MIN_SEC) {
      s.readyToGift = true;
      s.waiting = true;
    }
  }
}

export function talkToPizzaCook(
  s: PizzaPatienceState,
  stage: CookStage,
): { line: string; gaveSlice: boolean } {
  if (s.readyToGift && !s.giftedThisBatch) {
    s.giftedThisBatch = true;
    s.readyToGift = false;
    s.waiting = false;
    s.waitSec = 0;
    return { line: PIZZA_GIFT_LINE, gaveSlice: true };
  }
  if (isCookBakingStage(stage)) {
    // Poking / bothering the cook mid-bake resets the patient wait!
    s.waitSec = 0;
    s.waiting = false;
    s.readyToGift = false;
    s.botherCount++;
    return { line: PIZZA_EARLY_LINE, gaveSlice: false };
  }
  if (s.giftedThisBatch) {
    return { line: PIZZA_AFTER_LINE, gaveSlice: false };
  }
  return { line: PIZZA_ARRIVED_LATE_LINE, gaveSlice: false };
}

/* -------------------------------------------------------------------------- */
/*  Subtle occasional pickup sparkles (a couple of little glints, not sword)  */
/* -------------------------------------------------------------------------- */

export type PickupSparkleGlint = {
  active: boolean;
  alpha: number;
  scale: number;
  ox: number;
  oy: number;
  oz: number;
};

/**
 * Returns 2 small, soft glints that appear briefly once every ~3.2 s (staggered by seed).
 * Most of the time both glints are inactive so pickups have a gentle occasional twinkle,
 * never a continuous bright sword spark.
 */
export function pickupSparkleAt(timeSec: number, seed: number): [PickupSparkleGlint, PickupSparkleGlint] {
  const period = 3.2 + (Math.abs(Math.sin(seed * 12.9898)) * 0.9);
  const phase = (((timeSec + seed * 1.37) % period) + period) % period;
  const make = (offset: number, angle: number, rad: number): PickupSparkleGlint => {
    const dur = 0.52;
    const local = phase - offset;
    if (local < 0 || local > dur) {
      return { active: false, alpha: 0, scale: 0, ox: 0, oy: 0, oz: 0 };
    }
    const u = local / dur;
    const env = Math.sin(u * Math.PI);
    return {
      active: true,
      alpha: env * 0.85,
      scale: 0.45 + env * 0.55,
      ox: Math.cos(angle) * rad,
      oy: 0.16 + u * 0.24,
      oz: Math.sin(angle) * rad,
    };
  };
  return [
    make(0.0, seed * 2.1, 0.18),
    make(0.24, seed * 2.1 + 2.35, 0.22),
  ];
}

/* -------------------------------------------------------------------------- */
/*  Village firewood stacks + villager fire-lighting routine                  */
/* -------------------------------------------------------------------------- */

export type VillageLogBundle = {
  id: string;
  stackId: string;
  x: number;
  yOff: number;
  z: number;
  yaw: number;
  taken: boolean;
  respawnT: number;
  reservedBy: string | null;
};

/**
 * Three wood bundles stacked neatly beside a village house: two on the ground and one on top.
 */
export function makeThreeLogStack(
  stackId: string,
  baseX: number,
  baseZ: number,
  yaw = 0,
): VillageLogBundle[] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const off = (lx: number, lz: number) => ({
    x: baseX + lx * c - lz * s,
    z: baseZ + lx * s + lz * c,
  });
  const p0 = off(0, -0.22);
  const p1 = off(0.04, 0.22);
  const p2 = off(0.01, 0.0);
  return [
    { id: stackId + "-0", stackId, x: p0.x, yOff: 0.01, z: p0.z, yaw: yaw + 0.03, taken: false, respawnT: 0, reservedBy: null },
    { id: stackId + "-1", stackId, x: p1.x, yOff: 0.01, z: p1.z, yaw: yaw - 0.04, taken: false, respawnT: 0, reservedBy: null },
    { id: stackId + "-2", stackId, x: p2.x, yOff: 0.26, z: p2.z, yaw: yaw + 0.02, taken: false, respawnT: 0, reservedBy: null },
  ];
}

export type FireLighterPhase =
  | "walkToStack"
  | "pickUp"
  | "carryToFire"
  | "placeLogs"
  | "rubSticks"
  | "putFlameIn"
  | "warmHands";

export type FireLighterState = {
  id: string;
  phase: FireLighterPhase;
  phaseT: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  fireX: number;
  fireZ: number;
  targetBundleId: string | null;
  carryingWood: boolean;
  fireHasLogs: boolean;
  sparksActive: boolean;
  stickFlame: boolean;
  fireLit: boolean;
  fireHeat: number; // 0..1 smooth flame growth
  litTimeLeft: number;
  firesLitCount: number;
};

export const PICKUP_WOOD_DUR = 0.9;
export const PLACE_WOOD_DUR = 1.1;
export const RUB_STICKS_DUR = 2.6;
export const PUT_FLAME_DUR = 1.1;
export const WARM_HANDS_DUR = 14.0;
export const FIRE_BURN_DUR = 26.0;

export function createFireLighterState(
  id: string,
  fireX: number,
  fireZ: number,
  startX?: number,
  startZ?: number,
): FireLighterState {
  return {
    id,
    phase: "walkToStack",
    phaseT: 0,
    x: startX ?? fireX + 1.4,
    z: startZ ?? fireZ + 1.2,
    yaw: 0,
    speed: 0,
    fireX,
    fireZ,
    targetBundleId: null,
    carryingWood: false,
    fireHasLogs: false,
    sparksActive: false,
    stickFlame: false,
    fireLit: false,
    fireHeat: 0,
    litTimeLeft: 0,
    firesLitCount: 0,
  };
}

export function stepVillageLogRespawn(bundles: VillageLogBundle[], dt: number) {
  const stepDt = Math.min(0.1, Math.max(0, dt));
  for (const b of bundles) {
    if (b.taken && b.respawnT > 0) {
      b.respawnT = Math.max(0, b.respawnT - stepDt);
      if (b.respawnT === 0) {
        b.taken = false;
        b.reservedBy = null;
      }
    }
  }
}

export function stepFireLighter(
  s: FireLighterState,
  bundles: VillageLogBundle[],
  dt: number,
) {
  const stepDt = Math.min(0.1, Math.max(0, dt));
  s.phaseT += stepDt;
  s.speed = 0;
  s.sparksActive = false;
  s.stickFlame = false;

  // Fire warmth & burnout timer
  if (s.fireLit) {
    s.fireHeat = Math.min(1, s.fireHeat + stepDt * 1.4);
    s.litTimeLeft = Math.max(0, s.litTimeLeft - stepDt);
    if (s.litTimeLeft === 0) {
      s.fireLit = false;
      s.fireHasLogs = false;
    }
  } else {
    s.fireHeat = Math.max(0, s.fireHeat - stepDt * 1.8);
  }

  const findBundle = (id: string | null) =>
    id ? bundles.find((b) => b.id === id && !b.taken) ?? null : null;

  if (s.phase === "walkToStack") {
    let tgt = findBundle(s.targetBundleId);
    if (!tgt) {
      // Prefer top bundle first (-2) so stack depletes naturally from top down
      let best: VillageLogBundle | null = null;
      let bestScore = Infinity;
      for (const b of bundles) {
        if (b.taken) continue;
        if (b.reservedBy && b.reservedBy !== s.id) continue;
        const d = Math.hypot(b.x - s.x, b.z - s.z) - b.yOff * 2.5;
        if (d < bestScore) {
          bestScore = d;
          best = b;
        }
      }
      tgt = best;
      s.targetBundleId = tgt ? tgt.id : null;
      if (tgt) tgt.reservedBy = s.id;
    }
    if (!tgt) {
      // Wait gently near fire if all stacks were just picked up by the hero
      return;
    }
    const dx = tgt.x - s.x;
    const dz = tgt.z - s.z;
    const d = Math.hypot(dx, dz);
    if (d <= 0.95) {
      s.yaw = approachAngle(s.yaw, Math.atan2(-dx, -dz), stepDt * 9);
      s.phase = "pickUp";
      s.phaseT = 0;
    } else {
      const sp = 1.65;
      s.speed = sp;
      const move = Math.min(d - 0.85, sp * stepDt);
      s.x += (dx / d) * move;
      s.z += (dz / d) * move;
      s.yaw = approachAngle(s.yaw, Math.atan2(-dx, -dz), stepDt * 6);
    }
  } else if (s.phase === "pickUp") {
    const tgt = findBundle(s.targetBundleId);
    const u = clamp01(s.phaseT / PICKUP_WOOD_DUR);
    if (u >= 0.55 && !s.carryingWood) {
      if (tgt) {
        tgt.taken = true;
        tgt.respawnT = 48;
        tgt.reservedBy = null;
        s.carryingWood = true;
      } else {
        // Player grabbed it right before us; go pick another bundle
        s.targetBundleId = null;
        s.phase = "walkToStack";
        s.phaseT = 0;
        return;
      }
    }
    if (s.phaseT >= PICKUP_WOOD_DUR) {
      s.phase = "carryToFire";
      s.phaseT = 0;
    }
  } else if (s.phase === "carryToFire") {
    const standX = s.fireX + 1.05;
    const standZ = s.fireZ + 0.65;
    const dx = standX - s.x;
    const dz = standZ - s.z;
    const d = Math.hypot(dx, dz);
    if (d <= 0.25) {
      s.yaw = approachAngle(s.yaw, Math.atan2(-(s.fireX - s.x), -(s.fireZ - s.z)), stepDt * 9);
      s.phase = "placeLogs";
      s.phaseT = 0;
    } else {
      const sp = 1.45;
      s.speed = sp;
      const move = Math.min(d, sp * stepDt);
      s.x += (dx / d) * move;
      s.z += (dz / d) * move;
      s.yaw = approachAngle(s.yaw, Math.atan2(-dx, -dz), stepDt * 5.5);
    }
  } else if (s.phase === "placeLogs") {
    s.yaw = approachAngle(s.yaw, Math.atan2(-(s.fireX - s.x), -(s.fireZ - s.z)), stepDt * 8);
    const u = clamp01(s.phaseT / PLACE_WOOD_DUR);
    if (u >= 0.6 && s.carryingWood) {
      s.carryingWood = false;
      s.fireHasLogs = true;
    }
    if (s.phaseT >= PLACE_WOOD_DUR) {
      s.phase = "rubSticks";
      s.phaseT = 0;
    }
  } else if (s.phase === "rubSticks") {
    s.yaw = approachAngle(s.yaw, Math.atan2(-(s.fireX - s.x), -(s.fireZ - s.z)), stepDt * 8);
    const u = clamp01(s.phaseT / RUB_STICKS_DUR);
    s.sparksActive = u >= 0.5 && u < 0.88;
    s.stickFlame = u >= 0.8;
    if (s.phaseT >= RUB_STICKS_DUR) {
      s.phase = "putFlameIn";
      s.phaseT = 0;
    }
  } else if (s.phase === "putFlameIn") {
    s.yaw = approachAngle(s.yaw, Math.atan2(-(s.fireX - s.x), -(s.fireZ - s.z)), stepDt * 8);
    const u = clamp01(s.phaseT / PUT_FLAME_DUR);
    s.stickFlame = u < 0.72;
    if (u >= 0.65 && !s.fireLit) {
      s.fireLit = true;
      s.litTimeLeft = FIRE_BURN_DUR;
      s.firesLitCount++;
    }
    if (s.phaseT >= PUT_FLAME_DUR) {
      s.phase = "warmHands";
      s.phaseT = 0;
    }
  } else if (s.phase === "warmHands") {
    s.yaw = approachAngle(s.yaw, Math.atan2(-(s.fireX - s.x), -(s.fireZ - s.z)), stepDt * 5);
    if (!s.fireLit && s.phaseT >= WARM_HANDS_DUR) {
      s.targetBundleId = null;
      s.phase = "walkToStack";
      s.phaseT = 0;
    }
  }
}
