/**
 * Run 366 GRAPPLE_AIM (Payton): the hook aims like the bow — a 3D ray (yaw + pitch) from the hand, green when
 * it meets something it can stick to (wood, vines, house roofs, gold rings) and gray when it cannot. Pure numbers
 * so node tests can load it; hookshot.tsx feeds it the world's posts, trees, rings, vines and roofs.
 */

export const HOOK_RANGE = 22;
/** A shot into open air only flies this far, then falls back. Hits on stone/ground go to the surface. */
export const HOOK_MISS_RANGE = 8;
export const HOOK_AIM_Y = 1.25;
/** How far a pull stops short of a gold ring (Reed Crypt / Hook Crossing stay dry). */
export const HOOK_RING_STOP = 0.95;
/** Pull onto a roof or vine lands closer so he actually stands on the top. */
export const HOOK_LAND_STOP = 0.35;

export const GRAPPLE_GREEN = "#3dcc4a";
export const GRAPPLE_GRAY = "#a8aeb6";

/**
 * Run 407 FAR_RING_REACH: the Far Tower's gold ring hangs ~21.6 m above the grass but the hook aims up only 0.9 rad
 * (51 deg) with 22 m range, so from the ground no aim could ever reach it (the tower's door was unreachable by hand).
 * With the hook drawn, a field ring within hook reach pulls the aim (yaw and a steeper pitch) onto itself when the
 * aim is already roughly on it. Pure numbers; returns the new yaw/pitch (unchanged when no ring qualifies).
 */
export const RING_ASSIST_YAW = 0.32;
export const RING_ASSIST_PITCH = 0.4;
export const RING_ASSIST_MAX_PITCH = 1.5;
export function fieldRingAimAssist(
  rings: { x: number; y: number; z: number; r: number }[],
  eye: { x: number; y: number; z: number },
  yaw: number,
  pitch: number,
): { yaw: number; pitch: number; ring: number } {
  let best = -1;
  let bestScore = Infinity;
  let out = { yaw, pitch };
  rings.forEach((p, i) => {
    const hd = Math.hypot(p.x - eye.x, p.z - eye.z);
    const dy = p.y - eye.y;
    // sphere hit distance must fit in the hook's range
    if (Math.hypot(hd, dy) - p.r * 0.9 > HOOK_RANGE || hd < 0.5) return;
    const wantYaw = Math.atan2(-(p.x - eye.x), -(p.z - eye.z));
    const wantPitch = Math.min(RING_ASSIST_MAX_PITCH, Math.atan2(dy, hd));
    const dyaw = Math.abs(Math.atan2(Math.sin(wantYaw - yaw), Math.cos(wantYaw - yaw)));
    const dpit = Math.abs(wantPitch - pitch);
    // aiming as high as the controls go (>= 0.75) and the ring is higher still: that is "aim up at it" too
    const pushingUp = pitch >= 0.75 && wantPitch > pitch;
    if (dyaw > RING_ASSIST_YAW || (dpit > RING_ASSIST_PITCH && !pushingUp)) return;
    const score = dyaw + dpit;
    if (score < bestScore) {
      bestScore = score;
      best = i;
      out = { yaw: wantYaw, pitch: wantPitch };
    }
  });
  return { ...out, ring: best };
}

export type GrappleKind = "wood" | "vine" | "roof" | "ring" | "mover" | "foe" | "stone" | "none";

export function hookSticks(kind: GrappleKind): boolean {
  return kind === "wood" || kind === "vine" || kind === "roof" || kind === "ring" || kind === "mover";
}

export function hookLineColor(kind: GrappleKind): string {
  return hookSticks(kind) ? GRAPPLE_GREEN : GRAPPLE_GRAY;
}

/** Fire distance: stick and stone go to the hit; open air is a short miss. */
export function hookFireDist(d: number, kind: GrappleKind): number {
  const cap = kind === "none" ? HOOK_MISS_RANGE : HOOK_RANGE;
  return Math.min(HOOK_RANGE, Math.max(0.4, Math.min(d, cap)));
}

export function hookPullStop(kind: GrappleKind): number {
  return kind === "roof" || kind === "vine" ? HOOK_LAND_STOP : HOOK_RING_STOP;
}

export type GrappleTarget = {
  kind: GrappleKind;
  x: number;
  y: number;
  z: number;
  /** Horizontal radius (cylinder / sphere). */
  r: number;
  /** Top of a vertical cylinder (y is the base). Ignored for spheres. */
  top?: number;
  shape?: "cyl" | "sphere" | "aabb" | "slab";
  /** AABB / vine-slab half-extents (x, y, z). */
  hx?: number;
  hy?: number;
  hz?: number;
  mover?: string;
  foe?: string;
  /** Standable landing height when this target is a roof or a vine-top. */
  landY?: number;
  landX?: number;
  landZ?: number;
};

export type HookHit = {
  x: number;
  y: number;
  z: number;
  d: number;
  kind: GrappleKind;
  stick: boolean;
  wood: boolean;
  foe: string | null;
  mover: string | null;
  landX: number;
  landY: number;
  landZ: number;
};

export type HookRayEnv = {
  ground: (x: number, z: number) => number;
  /** Standable roof height, or 0 if this xz is not over a roof. */
  roof?: (x: number, z: number) => number;
  /** A house wall (not the roof) blocks here. */
  wall?: (x: number, y: number, z: number) => boolean;
};

function sample(o: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, d: number) {
  return { x: o.x + dir.x * d, y: o.y + dir.y * d, z: o.z + dir.z * d };
}

/** First positive ray hit against a vertical cylinder (xz circle, y in [base, top]). */
export function rayHitCyl(
  o: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  cx: number,
  cz: number,
  r: number,
  y0: number,
  y1: number,
  maxD: number,
): number | null {
  const fx = dir.x, fz = dir.z;
  const ox = o.x - cx, oz = o.z - cz;
  const a = fx * fx + fz * fz;
  if (a < 1e-10) {
    if (ox * ox + oz * oz > r * r) return null;
    if (dir.y > 0) {
      const d = (y0 - o.y) / dir.y;
      return d > 0.15 && d <= maxD ? d : null;
    }
    if (dir.y < 0) {
      const d = (y1 - o.y) / dir.y;
      return d > 0.15 && d <= maxD ? d : null;
    }
    return null;
  }
  const b = 2 * (ox * fx + oz * fz);
  const c = ox * ox + oz * oz - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  let d = (-b - s) / (2 * a);
  if (d < 0.2) d = (-b + s) / (2 * a);
  if (d < 0.2 || d > maxD) return null;
  const y = o.y + dir.y * d;
  if (y < y0 - 0.05 || y > y1 + 0.05) return null;
  return d;
}

export function rayHitSphere(
  o: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  cx: number,
  cy: number,
  cz: number,
  r: number,
  maxD: number,
): number | null {
  const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz;
  const b = 2 * (ox * dir.x + oy * dir.y + oz * dir.z);
  const c = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  let d = (-b - s) / 2;
  if (d < 0.2) d = (-b + s) / 2;
  if (d < 0.2 || d > maxD) return null;
  return d;
}

export function rayHitAabb(
  o: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number,
  maxD: number,
): number | null {
  const hit = (axis: "x" | "y" | "z", lo: number, hi: number): [number, number] | null => {
    const org = o[axis], d = dir[axis];
    if (Math.abs(d) < 1e-9) {
      if (org < lo || org > hi) return null;
      return [0, maxD];
    }
    let t0 = (lo - org) / d, t1 = (hi - org) / d;
    if (t0 > t1) [t0, t1] = [t1, t0];
    return [t0, t1];
  };
  const x = hit("x", cx - hx, cx + hx);
  const y = hit("y", cy - hy, cy + hy);
  const z = hit("z", cz - hz, cz + hz);
  if (!x || !y || !z) return null;
  const tmin = Math.max(x[0], y[0], z[0]);
  const tmax = Math.min(x[1], y[1], z[1]);
  if (tmax < tmin) return null;
  const d = tmin >= 0.2 ? tmin : tmax;
  if (d < 0.2 || d > maxD) return null;
  return d;
}

function consider(
  best: HookHit | null,
  d: number,
  o: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  kind: GrappleKind,
  extra: Partial<HookHit> = {},
): HookHit | null {
  if (d == null || !(d > 0) || (best && d >= best.d - 1e-6)) return best;
  const p = sample(o, dir, d);
  const stick = hookSticks(kind);
  return {
    x: p.x,
    y: p.y,
    z: p.z,
    d,
    kind,
    stick,
    wood: kind === "wood" || kind === "ring" || kind === "vine" || kind === "roof",
    foe: extra.foe ?? null,
    mover: extra.mover ?? null,
    landX: extra.landX ?? p.x,
    landY: extra.landY ?? p.y,
    landZ: extra.landZ ?? p.z,
  };
}

/**
 * March a unit `dir` from `o` up to `maxD`. The first roof, wall, ground, or listed target wins.
 * Roofs are sampled along the ray (standable height from env.roof); vines/wood/rings come in as targets.
 */
export function hookRayHit(
  o: { x: number; y: number; z: number },
  dir: { x: number; y: number; z: number },
  targets: GrappleTarget[],
  env: HookRayEnv,
  maxD = HOOK_RANGE,
): HookHit {
  let best: HookHit | null = null;
  for (const t of targets) {
    let d: number | null = null;
    if (t.shape === "sphere") d = rayHitSphere(o, dir, t.x, t.y, t.z, t.r, maxD);
    else if (t.shape === "aabb" || t.shape === "slab") {
      d = rayHitAabb(o, dir, t.x, t.y, t.z, t.hx ?? t.r, t.hy ?? t.r, t.hz ?? t.r, maxD);
    } else {
      const y0 = t.y;
      const y1 = t.top ?? t.y + (t.hy ? t.hy * 2 : 4);
      d = rayHitCyl(o, dir, t.x, t.z, t.r, y0, y1, maxD);
    }
    if (d == null) continue;
    best = consider(best, d, o, dir, t.kind, {
      foe: t.foe ?? null,
      mover: t.mover ?? null,
      landX: t.landX ?? t.x,
      landY: t.landY ?? (t.kind === "foe" || t.kind === "mover" || t.kind === "ring" ? t.y : undefined),
      landZ: t.landZ ?? t.z,
    });
  }

  // Sample the roof plane and the ground along the ray (and house walls).
  let prev = 0.4;
  for (let d = 0.4; d <= maxD + 1e-6; d += d < 10 ? 0.35 : 0.7) {
    const p = sample(o, dir, d);
    const gy = env.ground(p.x, p.z);
    const ry = env.roof ? env.roof(p.x, p.z) : 0;
    if (ry > gy + 0.4 && p.y <= ry + 0.2 && p.y >= ry - 1.35) {
      // Bisect onto the roof surface.
      let lo = prev, hi = d;
      for (let k = 0; k < 6; k++) {
        const m = (lo + hi) / 2;
        const q = sample(o, dir, m);
        const rym = env.roof!(q.x, q.z);
        if (rym > 0 && q.y <= rym + 0.2 && q.y >= rym - 1.35) hi = m;
        else lo = m;
      }
      const h = sample(o, dir, hi);
      const landY = env.roof!(h.x, h.z) || ry;
      best = consider(best, hi, o, dir, "roof", { landX: h.x, landY, landZ: h.z });
      break;
    }
    if (env.wall && env.wall(p.x, p.y, p.z) && !(ry > 0 && p.y > ry - 0.45)) {
      best = consider(best, d, o, dir, "stone");
      break;
    }
    if (p.y < gy + 0.08) {
      let lo = prev, hi = d;
      for (let k = 0; k < 6; k++) {
        const m = (lo + hi) / 2;
        const q = sample(o, dir, m);
        if (q.y < env.ground(q.x, q.z) + 0.08) hi = m;
        else lo = m;
      }
      best = consider(best, hi, o, dir, "stone");
      break;
    }
    prev = d;
  }

  if (best) return best;
  const end = sample(o, dir, maxD);
  return {
    x: end.x,
    y: end.y,
    z: end.z,
    d: maxD,
    kind: "none",
    stick: false,
    wood: false,
    foe: null,
    mover: null,
    landX: end.x,
    landY: end.y,
    landZ: end.z,
  };
}

/** Move the hero one pull-frame toward the hook's landing; returns true when the pull is done. */
export function hookPullFrame(
  livePos: { x: number; y: number; z: number },
  h: { x: number; z: number; landX?: number; landY?: number; landZ?: number; kind?: GrappleKind | string; y0?: number },
  dt: number,
  ground: (x: number, z: number) => number,
): boolean {
  const tx = h.landX ?? h.x;
  const tz = h.landZ ?? h.z;
  const dx = tx - livePos.x;
  const dz = tz - livePos.z;
  const d = Math.hypot(dx, dz);
  const stop = hookPullStop((h.kind as GrappleKind) ?? "ring");
  const step = Math.min(Math.max(0, d - stop), dt * 20);
  livePos.x += (dx / (d || 1)) * step;
  livePos.z += (dz / (d || 1)) * step;
  const gy = ground(livePos.x, livePos.z);
  const want = h.landY ?? Math.max(gy, h.y0 ?? livePos.y);
  const lift = Math.min(Math.abs(want - livePos.y), dt * 16);
  if (h.kind === "roof" || h.kind === "vine") {
    livePos.y += Math.sign(want - livePos.y || 1) * lift;
    livePos.y = Math.max(gy, livePos.y);
  } else {
    // Rings and wood posts: stay at least as high as we fired (Reed Crypt: don't drop into the moat).
    livePos.y = Math.max(gy, h.y0 ?? livePos.y, livePos.y);
  }
  return d - stop < 0.02;
}

/**
 * Run 424 GRAPPLE_HIGH_CAM (Payton, Dec 8): while aiming the grapple the camera rises HIGH above and behind the
 * hero (he looks small), and it turns / tilts to follow the laser: the look point sits between the hero and the
 * laser's end, weighted toward the end, so both stay in view. Pure numbers for node tests.
 */
export const GRAPPLE_CAM_BACK = 12;
export const GRAPPLE_CAM_UP = 10;
/** 0 = look at the hero, 1 = look at the laser end. */
export const GRAPPLE_CAM_LOOK_W = 0.5;
/** Blend speed (1/s) for easing into / out of the high view. */
export const GRAPPLE_CAM_EASE = 3.4;

export function grappleAimingNow(l: { holding: string; hook: unknown; itemsAway: boolean; mounted: boolean; swim: boolean; house: unknown }): boolean {
  // Run 431 AIM_EXIT: after a shot the high aim camera stays off until a fresh press.
  return l.holding === "hook" && !l.hook && !l.itemsAway && !l.mounted && !l.swim && !l.house && !(globalThis as { __numeraAimExit?: { blocked: boolean } }).__numeraAimExit?.blocked;
}

type V3 = { x: number; y: number; z: number };
export function grappleCamPose(
  hero: V3,
  yaw: number,
  laserEnd: V3 | null,
  aim: V3,
): { eye: V3; look: V3 } {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const eye = { x: hero.x - fx * GRAPPLE_CAM_BACK, y: hero.y + GRAPPLE_CAM_UP, z: hero.z - fz * GRAPPLE_CAM_BACK };
  const end = laserEnd ?? { x: hero.x + aim.x * 12, y: hero.y + 1.25 + aim.y * 12, z: hero.z + aim.z * 12 };
  const anchor = { x: hero.x, y: hero.y + 0.9, z: hero.z };
  const w = GRAPPLE_CAM_LOOK_W;
  const look = {
    x: anchor.x + (end.x - anchor.x) * w,
    y: anchor.y + (end.y - anchor.y) * w,
    z: anchor.z + (end.z - anchor.z) * w,
  };
  return { eye, look };
}

/** True when a fired hook hit a surface it can't stick to (stone, walls, ground): sparks + clink. */
export function hookBonks(kind: string | undefined, stuck: boolean): boolean {
  return !stuck && kind === "stone";
}
