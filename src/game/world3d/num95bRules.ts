/**
 * NUM-95 Wave 2 (Run 556): pure rules for:
 *  1. Downhill whitewater stream on Horn Peak east slope (96,222) -> (192,222) -> cove (190,198)
 *     + smooth Gust Leaf launch/boost + banked waves & turn feel on the bigger solid raft.
 *  2. Softer riverbanks (smooth Hermite bank carve) & edge-only reeds (never mid-river or blocking raft lanes).
 *  3. Surface-only swimming (no diving underwater, no air/oxygen bar).
 *  4. Cuttable bushes with stumps, water-drifting leaf clippings, and zero coins/gems from bushes.
 *
 * Pure TypeScript (no three.js / no store imports) so node tests can import and verify every rule directly.
 */

export const HORN_WHITEWATER_PTS: [number, number][] = [
  [96, 222],
  [112, 224],
  [128, 220],
  [144, 225],
  [160, 219],
  [176, 223],
  [192, 222],
  [194, 211],
  [190, 198],
];
export const HORN_WHITEWATER_HALF = 3.4;
export const HORN_COVE = { x: 190, z: 198, r: 10.5 };

export const WHITEWATER = {
  currentTop: 6.4,
  currentMid: 5.6,
  currentCove: 2.0,
  gustLaunch: 4.4,
  gustCooldown: 0.36,
  maxSpeed: 13.0,
  steerRate: 1.55,
  poleSpeed: 1.8,
  drag: 0.24,
  keel: 3.6,
  bankPull: 4.8,
  bankKeep: 0.86,
};

export type PolySample = {
  dist: number;
  seg: number;
  t: number;
  progress: number;
  tx: number;
  tz: number;
  nx: number;
  nz: number;
  signedSide: number;
  curvature: number;
  px: number;
  pz: number;
};

/** Project (x, z) onto a polyline, returning tangent, right normal, signed lateral offset, progress 0..1, and local curvature. */
export function samplePolyline(pts: readonly [number, number][], x: number, z: number): PolySample {
  let bestD = Infinity;
  let bestSeg = 0;
  let bestT = 0;
  let bestPx = pts[0]![0];
  let bestPz = pts[0]![1];
  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    segLens.push(len);
    totalLen += len;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (len * len)));
    const px = a[0] + dx * t;
    const pz = a[1] + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < bestD) {
      bestD = d;
      bestSeg = i;
      bestT = t;
      bestPx = px;
      bestPz = pz;
    }
  }
  const a = pts[bestSeg]!;
  const b = pts[bestSeg + 1]!;
  const len = segLens[bestSeg] || 1;
  const tx = (b[0] - a[0]) / len;
  const tz = (b[1] - a[1]) / len;
  // Right-hand normal when looking along (tx, tz)
  const nx = -tz;
  const nz = tx;
  const signedSide = (x - bestPx) * nx + (z - bestPz) * nz;

  // Progress 0..1 along total length
  let acc = 0;
  for (let i = 0; i < bestSeg; i++) acc += segLens[i]!;
  acc += bestT * len;
  const progress = totalLen > 0 ? acc / totalLen : 0;

  // Local signed curvature from adjacent segment tangents (for banked wave / turn feel)
  let curvature = 0;
  const nextSeg = Math.min(pts.length - 2, bestSeg + 1);
  const prevSeg = Math.max(0, bestSeg - 1);
  if (nextSeg !== prevSeg) {
    const p0 = pts[prevSeg]!;
    const p1 = pts[prevSeg + 1]!;
    const q0 = pts[nextSeg]!;
    const q1 = pts[nextSeg + 1]!;
    const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    const l2 = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) || 1;
    const t1x = (p1[0] - p0[0]) / l1;
    const t1z = (p1[1] - p0[1]) / l1;
    const t2x = (q1[0] - q0[0]) / l2;
    const t2z = (q1[1] - q0[1]) / l2;
    curvature = t1x * t2z - t1z * t2x;
  }

  return { dist: bestD, seg: bestSeg, t: bestT, progress, tx, tz, nx, nz, signedSide, curvature, px: bestPx, pz: bestPz };
}

export type HornStreamSample = PolySample & {
  inStream: boolean;
  inCove: boolean;
  inWater: boolean;
  currentSpeed: number;
  foam: number;
};

/** Sample the Horn Peak east-slope downhill whitewater stream & cove at (x, z). */
export function hornStreamAt(x: number, z: number): HornStreamSample {
  const s = samplePolyline(HORN_WHITEWATER_PTS, x, z);
  const coveD = Math.hypot(x - HORN_COVE.x, z - HORN_COVE.z);
  const inStream = s.dist <= HORN_WHITEWATER_HALF + 0.6;
  const inCove = coveD <= HORN_COVE.r;
  const inWater = inStream || inCove;
  // Strong downhill current on the steep slope, easing smoothly as you spill into the cove.
  let currentSpeed = 0;
  let foam = 0;
  if (inStream) {
    const slopeK = 1 - Math.max(0, (s.progress - 0.72) / 0.28);
    currentSpeed = WHITEWATER.currentCove + (WHITEWATER.currentTop - WHITEWATER.currentCove) * (0.25 + 0.75 * slopeK);
    foam = Math.max(0.25, Math.min(1, 0.35 + 0.65 * slopeK + Math.abs(s.curvature) * 0.4));
  } else if (inCove) {
    const edge = Math.max(0, 1 - coveD / HORN_COVE.r);
    currentSpeed = WHITEWATER.currentCove * 0.35 * edge;
    foam = 0.2 * edge;
  }
  return { ...s, inStream, inCove, inWater, currentSpeed, foam };
}

export type WhitewaterRaftState = {
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  fill: number;
  fanT: number;
  fanCd: number;
  bump: number;
  roll: number;
  pitch: number;
  launched: boolean;
  phase: number;
  homeX: number;
  homeZ: number;
  homeYaw: number;
};

/** Spawn the whitewater raft at the top launch pool on Horn Peak's east slope, bow pointing east downstream. */
export function makeWhitewaterRaft(): WhitewaterRaftState {
  const x = 98.5;
  const z = 222.2;
  const yaw = -Math.PI / 2; // fwdOf(-PI/2) = (+1, 0) = east downstream
  return {
    x,
    z,
    yaw,
    vx: 0,
    vz: 0,
    fill: 0,
    fanT: 9,
    fanCd: 0,
    bump: 0,
    roll: 0,
    pitch: 0,
    launched: false,
    phase: 2.3,
    homeX: x,
    homeZ: z,
    homeYaw: yaw,
  };
}

/** Smooth Gust Leaf launch & boost on the whitewater raft. */
export function fanWhitewaterGust(r: WhitewaterRaftState): boolean {
  if (r.fanCd > 0) return false;
  const fx = -Math.sin(r.yaw);
  const fz = -Math.cos(r.yaw);
  r.vx += fx * WHITEWATER.gustLaunch;
  r.vz += fz * WHITEWATER.gustLaunch;
  const sp = Math.hypot(r.vx, r.vz);
  if (sp > WHITEWATER.maxSpeed) {
    r.vx *= WHITEWATER.maxSpeed / sp;
    r.vz *= WHITEWATER.maxSpeed / sp;
  }
  r.fill = 1;
  r.fanT = 0;
  r.fanCd = WHITEWATER.gustCooldown;
  r.launched = true;
  return true;
}

/** Banked turn roll angle (rad) from stream curvature, player steering, and speed. */
export function raftBankRoll(curvature: number, steer: number, speed: number): number {
  const spK = Math.min(1, speed / 7);
  return Math.max(-0.32, Math.min(0.32, (curvature * 0.45 - steer * 0.16) * spK));
}

/** Wave pitch bob (rad) over foamy downhill swells. */
export function raftWavePitch(t: number, speed: number, foam: number): number {
  const amp = 0.03 + 0.075 * foam * Math.min(1, speed / 6);
  return Math.sin(t * (3.2 + speed * 0.35)) * amp;
}

/** Step the whitewater raft downhill with foamy current, banked turns, and smooth bank-cushioning. */
export function stepWhitewaterRaft(
  r: WhitewaterRaftState,
  dtRaw: number,
  steer = 0,
  throttle = 0,
  ridden = false,
  t = 0,
): { moved: number; bumped: boolean; foam: number } {
  const dt = Math.min(dtRaw, 0.1);
  r.fanCd = Math.max(0, r.fanCd - dt);
  r.fanT += dt;
  r.bump = Math.max(0, r.bump - dt * 2.5);
  r.fill = Math.max(0, r.fill - dt * 0.85);

  const s = hornStreamAt(r.x, r.z);
  const sp0 = Math.hypot(r.vx, r.vz);

  // Steering: lively in whitewater; gentle alignment assist toward downstream flow when moving fast.
  if (ridden && steer) {
    r.yaw -= Math.max(-1, Math.min(1, steer)) * WHITEWATER.steerRate * (0.65 + 0.35 * Math.min(1, sp0 / 4)) * dt;
  }

  // Only push downhill once launched (or if already away from the launch pool), so the parked raft waits nicely at the top.
  const atLaunch = Math.hypot(r.x - r.homeX, r.z - r.homeZ) < 3.5 && !r.launched;
  if (ridden && throttle > 0.25) r.launched = true;

  if (!atLaunch && s.inStream) {
    // Downhill whitewater current
    const pull = 1 - Math.exp(-dt * 2.1);
    r.vx += (s.tx * s.currentSpeed - r.vx) * pull * 0.45;
    r.vz += (s.tz * s.currentSpeed - r.vz) * pull * 0.45;

    // Gentle bank-cushioning centering force when approaching either bank so it rides banked turns cleanly.
    const ratio = s.signedSide / HORN_WHITEWATER_HALF;
    if (Math.abs(ratio) > 0.45) {
      const push = (Math.abs(ratio) - 0.45) * WHITEWATER.bankPull * Math.sign(ratio);
      r.vx -= s.nx * push * dt;
      r.vz -= s.nz * push * dt;
    }

    // Subtle self-aligning bow toward downstream current when moving
    if (ridden && sp0 > 1.5 && Math.abs(steer) < 0.2) {
      const flowYaw = Math.atan2(-s.tx, -s.tz);
      let dYaw = flowYaw - r.yaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      r.yaw += dYaw * Math.min(1, dt * 1.4);
    }
  }

  const fx = -Math.sin(r.yaw);
  const fz = -Math.cos(r.yaw);
  let along = r.vx * fx + r.vz * fz;
  let side = r.vx * -fz + r.vz * fx;
  if (ridden && throttle > 0.3 && along < WHITEWATER.poleSpeed) {
    along = Math.min(WHITEWATER.poleSpeed, along + 2.0 * dt);
  }
  const dragK = s.inCove ? WHITEWATER.drag * 2.4 : WHITEWATER.drag;
  along *= Math.exp(-dragK * dt);
  side *= Math.exp(-WHITEWATER.keel * dt);
  if (!ridden && s.inCove && Math.abs(along) < 0.08 && Math.abs(side) < 0.08) {
    along = 0;
    side = 0;
  }
  r.vx = fx * along - fz * side;
  r.vz = fz * along + fx * side;
  const sp = Math.hypot(r.vx, r.vz);
  if (sp > WHITEWATER.maxSpeed) {
    r.vx *= WHITEWATER.maxSpeed / sp;
    r.vz *= WHITEWATER.maxSpeed / sp;
  }

  let nx = r.x + r.vx * dt;
  let nz = r.z + r.vz * dt;
  let bumped = false;

  // Keep inside the navigable channel or cove basin smoothly (banked cushion instead of hard snag)
  const ns = hornStreamAt(nx, nz);
  if (!ns.inWater) {
    const coveD = Math.hypot(nx - HORN_COVE.x, nz - HORN_COVE.z);
    if (s.inCove || coveD < HORN_COVE.r + 3) {
      const k = (HORN_COVE.r - 1.2) / (coveD || 1);
      nx = HORN_COVE.x + (nx - HORN_COVE.x) * k;
      nz = HORN_COVE.z + (nz - HORN_COVE.z) * k;
      r.vx *= 0.45;
      r.vz *= 0.45;
      bumped = sp > 1.5;
    } else {
      const maxSide = HORN_WHITEWATER_HALF * WHITEWATER.bankKeep;
      const clamped = Math.max(-maxSide, Math.min(maxSide, ns.signedSide));
      nx = ns.px + ns.nx * clamped;
      nz = ns.pz + ns.nz * clamped;
      // Slide velocity along stream tangent
      const alongT = r.vx * ns.tx + r.vz * ns.tz;
      r.vx = ns.tx * alongT * 0.92;
      r.vz = ns.tz * alongT * 0.92;
      bumped = sp > 2.0;
    }
    if (bumped) r.bump = 0.7;
  }

  const moved = Math.hypot(nx - r.x, nz - r.z);
  r.x = nx;
  r.z = nz;

  // Banked roll and wave pitch feel
  const targetRoll = raftBankRoll(s.curvature, ridden ? steer : 0, sp);
  const targetPitch = raftWavePitch(t, sp, s.foam);
  const kTilt = 1 - Math.exp(-dt * 8);
  r.roll += (targetRoll - r.roll) * kTilt;
  r.pitch += (targetPitch - r.pitch) * kTilt;

  return { moved, bumped, foam: s.foam };
}

/**
 * 2. Softer riverbanks & edge-only reeds
 */

/** Smooth Hermite S-curve 0..1 for gentle, non-jagged riverbank carving. */
export function smoothBankProfile(u: number): number {
  const s = Math.max(0, Math.min(1, u));
  return s * s * (3 - 2 * s);
}

/** True ONLY for neat water-edge reed spots (never inside the channel or blocking raft lanes). */
export function isEdgeReedSpot(distFromCenter: number, halfWidth: number): boolean {
  return distFromCenter >= halfWidth + 0.4 && distFromCenter <= halfWidth + 1.65;
}

export type ReedSpot = { x: number; z: number; h: number; lean: number; cattail: boolean };

function distPointSeg(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}

export function minDistToPolyline(pts: readonly [number, number][], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const d = distPointSeg(x, z, a[0], a[1], b[0], b[1]);
    if (d < best) best = d;
  }
  return best;
}

/** Generate neat edge-only reed clusters along a river/stream's outer banks, guaranteed never mid-river. */
export function riverEdgeReeds(
  pts: readonly [number, number][],
  half: number,
  seed = 1,
  spacing = 9.5,
  allRuns?: readonly { pts: readonly [number, number][]; half: number }[],
): ReedSpot[] {
  const out: ReedSpot[] = [];
  let s = seed | 0 || 1;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  const checkRuns = allRuns ?? [{ pts, half }];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (segLen < 1) continue;
    const tx = (b[0] - a[0]) / segLen;
    const tz = (b[1] - a[1]) / segLen;
    const nx = -tz;
    const nz = tx;
    const steps = Math.max(1, Math.floor(segLen / spacing));
    for (let k = 0; k < steps; k++) {
      const u = (k + 0.35 + rnd() * 0.3) / steps;
      const cx = a[0] + (b[0] - a[0]) * u;
      const cz = a[1] + (b[1] - a[1]) * u;
      const side = rnd() < 0.5 ? 1 : -1;
      const bankOff = half + 0.55 + rnd() * 0.75;
      const gx = cx + nx * side * bankOff;
      const gz = cz + nz * side * bankOff;
      // 3..5 blades per cluster, each individually verified to be strictly on the edge (never mid-river)
      const count = 3 + Math.floor(rnd() * 3);
      for (let j = 0; j < count; j++) {
        const bx = gx + (rnd() - 0.5) * 0.75;
        const bz = gz + (rnd() - 0.5) * 0.75;
        let ok = true;
        for (const run of checkRuns) {
          const d = minDistToPolyline(run.pts, bx, bz);
          if (d < run.half + 0.4) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        const dOwn = minDistToPolyline(pts, bx, bz);
        if (!isEdgeReedSpot(dOwn, half)) continue;
        out.push({ x: bx, z: bz, h: 0.78 + rnd() * 0.55, lean: rnd() * Math.PI * 2, cattail: rnd() < 0.32 });
      }
    }
  }
  return out;
}

/**
 * 3. Surface-only swimming (no diving / no underwater air bar)
 */
export const SURFACE_ONLY_SWIM = true;
export function allowUnderwaterDive(): boolean {
  return !SURFACE_ONLY_SWIM;
}
export function showAirMeter(): boolean {
  return !SURFACE_ONLY_SWIM;
}

/**
 * 4. Cuttable bushes with stumps + water-drifting clippings (NO coins or gems!)
 */
export const BUSH_REGROW_S = 40;
export const BUSH_CLIP_LIFE = 2.6;
export const BUSH_WATER_DRIFT_LIFE = 5.5;

export function bushDropsCoins(): boolean {
  return false;
}

export type WaterFlow = { vx: number; vz: number; speed: number };

/** Downstream water flow velocity at (x, z) across any river/stream/whitewater run or the Oakstead creek. */
export function waterFlowOnRuns(
  runs: readonly { pts: readonly [number, number][]; half: number }[],
  creek: { z: number; x0: number; x1: number; half: number } | null,
  x: number,
  z: number,
): WaterFlow | null {
  for (const run of runs) {
    const s = samplePolyline(run.pts, x, z);
    if (s.dist <= run.half + 0.35) {
      const sp = run.half >= 3.35 ? 2.4 : run.half >= 1.8 ? 1.8 : 1.3;
      return { vx: s.tx * sp, vz: s.tz * sp, speed: sp };
    }
  }
  if (creek && x >= creek.x0 - 0.5 && x <= creek.x1 + 0.5 && Math.abs(z - creek.z) <= creek.half + 0.3) {
    return { vx: 1.5, vz: 0, speed: 1.5 };
  }
  return null;
}

export type LeafClipping = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  r: number;
  floating: boolean;
};

/**
 * Step one cut bush leaf clipping. Airborne clippings flutter down; if one lands in water it floats
 * on the surface and drifts downstream with the current; on dry land it bounces softly and settles.
 */
export function stepLeafClipping(
  c: LeafClipping,
  dt: number,
  floorY: number,
  waterSurf: number | null,
  flow: WaterFlow | null,
): { alive: boolean; scale: number } {
  const maxLife = c.floating ? BUSH_WATER_DRIFT_LIFE : BUSH_CLIP_LIFE;
  if (c.t >= maxLife) return { alive: false, scale: 0 };
  c.t += dt;

  const inWater = waterSurf != null && c.y <= waterSurf + 0.08 && waterSurf >= floorY - 0.05;
  if (inWater) {
    c.floating = true;
    c.y = waterSurf + 0.035 + Math.sin(c.t * 4.5 + c.r) * 0.012;
    c.vy = 0;
    const tvx = flow ? flow.vx : 0;
    const tvz = flow ? flow.vz : 0;
    const k = 1 - Math.exp(-dt * 4.2);
    c.vx += (tvx - c.vx) * k;
    c.vz += (tvz - c.vz) * k;
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    c.r += dt * (1.2 + (flow ? flow.speed * 0.45 : 0));
  } else {
    c.vy -= 11 * dt;
    c.x += c.vx * dt;
    c.z += c.vz * dt;
    c.y += c.vy * dt * 0.65;
    if (c.y < floorY + 0.04) {
      c.y = floorY + 0.04;
      c.vy = Math.abs(c.vy) * 0.25;
      c.vx *= 0.48;
      c.vz *= 0.48;
    }
    c.r += dt * 7;
  }

  const fadeStart = maxLife - 0.75;
  const scale = Math.max(0, 1 - Math.max(0, c.t - fadeStart) / 0.75);
  return { alive: c.t < maxLife && scale > 0.001, scale };
}
