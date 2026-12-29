/**
 * NUM-176: lock-on framing. Behind and a little above the hero for a near target; the farther the target, the higher
 * and farther back the camera goes. Pure math so node tests can load it.
 */
export type V3 = { x: number; y: number; z: number };

export type LockFrameInput = {
  hero: V3;
  /** Target feet (or the bottom of a flying target). */
  target: V3;
  targetHeight: number;
  targetRadius: number;
  heroHeight?: number;
  heroRadius?: number;
  aspect: number;
  fov?: number;
  /** Horizontal direction used when hero and target overlap. */
  fallback?: { x: number; z: number };
  /** Extra zoom: 1 normally, more pushes the camera back. */
  zoom?: number;
  /** Highest allowed camera height (indoors). */
  maxY?: number;
};

export type LockFrame = {
  eye: V3;
  look: V3;
  back: number;
  height: number;
  side: number;
  dir: { x: number; z: number };
};

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function smooth01(a: number, b: number, v: number) {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}
const finite = (v: number | undefined, d: number) => (v !== undefined && Number.isFinite(v) ? v : d);

export function bodyPoints(p: V3, h: number, r: number, dir: { x: number; z: number }): V3[] {
  const rx = -dir.z, rz = dir.x;
  const out: V3[] = [];
  for (const y of [p.y, p.y + h]) {
    for (const s of [-1, 1]) {
      out.push({ x: p.x + rx * r * s, y, z: p.z + rz * r * s });
      out.push({ x: p.x + dir.x * r * s, y, z: p.z + dir.z * r * s });
    }
  }
  return out;
}

function norm(v: V3): V3 {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a: V3, b: V3): V3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });

/** Normalized device coordinates, matching THREE.PerspectiveCamera. */
export function projectLock(eye: V3, look: V3, p: V3, aspect: number, fov = 50) {
  const f = norm(sub(look, eye));
  const r = norm({ x: -f.z, y: 0, z: f.x });
  const u = { x: r.y * f.z - r.z * f.y, y: r.z * f.x - r.x * f.z, z: r.x * f.y - r.y * f.x };
  const d = sub(p, eye);
  const z = dot(d, f);
  const t = Math.tan((fov * Math.PI) / 360);
  return { x: dot(d, r) / (z * t * aspect), y: dot(d, u) / (z * t), z };
}

/** Camera direction centred between the angular extremes of both bodies. Uses angles, so it blends continuously. */
export function aimLock(eye: V3, points: V3[], fallback: { x: number; z: number }, lift = 0.0): V3 {
  const baseYaw = Math.atan2(fallback.x, fallback.z);
  let y0 = Infinity, y1 = -Infinity, p0 = Infinity, p1 = -Infinity;
  for (const p of points) {
    const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z;
    let yaw = Math.atan2(dx, dz) - baseYaw;
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    const pitch = Math.atan2(dy, Math.hypot(dx, dz));
    y0 = Math.min(y0, yaw); y1 = Math.max(y1, yaw);
    p0 = Math.min(p0, pitch); p1 = Math.max(p1, pitch);
  }
  const yaw = baseYaw + (y0 + y1) / 2;
  const pitch = (p0 + p1) / 2 + lift;
  const c = Math.cos(pitch);
  return { x: eye.x + Math.sin(yaw) * c * 10, y: eye.y + Math.sin(pitch) * 10, z: eye.z + Math.cos(yaw) * c * 10 };
}

export function lockPoints(i: LockFrameInput, dir: { x: number; z: number }) {
  return {
    hero: bodyPoints(i.hero, Math.max(0.4, finite(i.heroHeight, 1.8)), Math.max(0.15, finite(i.heroRadius, 0.45)), dir),
    target: bodyPoints(i.target, Math.max(0.3, finite(i.targetHeight, 1.6)), Math.max(0.15, finite(i.targetRadius, 0.5)), dir),
  };
}

/** Re-aim after collisions moved the camera. */
export function aimLockFrame(eye: V3, i: LockFrameInput, dir: { x: number; z: number }): V3 {
  const p = lockPoints(i, dir);
  return aimLock(eye, [...p.hero, ...p.target], dir);
}

export function fitsLock(eye: V3, look: V3, points: V3[], aspect: number, fov = 50, margin = 0.82) {
  let worst = 0;
  for (const p of points) {
    const q = projectLock(eye, look, p, aspect, fov);
    if (q.z < 0.35) return false;
    worst = Math.max(worst, Math.abs(q.x), Math.abs(q.y));
  }
  return worst <= margin;
}

export function lockFrame(i: LockFrameInput): LockFrame {
  const h = i.hero;
  const dx = i.target.x - h.x, dz = i.target.z - h.z;
  const d = Math.hypot(dx, dz);
  const fb = i.fallback ?? { x: 0, z: -1 };
  const fl = Math.hypot(fb.x, fb.z) || 1;
  const dir = d > 1e-4 ? { x: dx / d, z: dz / d } : { x: fb.x / fl, z: fb.z / fl };
  return lockFrameDir(i, dir);
}

/** Same framing with an already-smoothed direction (used while switching targets). */
export function lockFrameDir(i: LockFrameInput, dir: { x: number; z: number }): LockFrame {
  const h = i.hero, t = i.target;
  const aspect = Math.max(0.3, finite(i.aspect, 16 / 9));
  const fov = Math.max(20, finite(i.fov, 50));
  const hh = Math.max(0.4, finite(i.heroHeight, 1.8));
  const hr = Math.max(0.15, finite(i.heroRadius, 0.45));
  const th = Math.max(0.3, finite(i.targetHeight, 1.6));
  const tr = Math.max(0.15, finite(i.targetRadius, 0.5));
  const d = Math.hypot(t.x - h.x, t.z - h.z);
  const dy = t.y - h.y;
  // A flying target straight above still counts as separated.
  const sep = Math.hypot(d, dy * 0.7);
  const far = 1 - Math.exp(-Math.max(0, sep - 3) / 11);
  const narrow = 1 - smooth01(0.55, 1.35, aspect);
  const big = Math.max(0, th - 2.2) * 0.55 + Math.max(0, tr - 0.9);
  const up = Math.max(0, dy);
  const down = Math.max(0, -dy);

  let back = 5.3 + 5.2 * far + big * 0.85 + narrow * (1.3 + 2.2 * far) + Math.max(0, hh - 1.8) * 1.1;
  let height = Math.max(2.85, hh + 1.05) + 4.6 * far + big * 0.45 + up * 0.55 + narrow * (0.25 + 0.6 * far);
  // A low camera-side slope: keep looking down over the hero at a short target.
  height += (1 - smooth01(0.6, 1.6, th)) * 0.45 * (1 - far);
  // Look past the hero's shoulder: the closer and lower the target, the more room beside him is needed.
  // A small target below his head is seen beside him; a tall or flying one can also show over his head.
  let side = 1.0 + 0.6 * far;
  {
    // Offset at the hero's plane that clears his body, carried back to the camera.
    const clear = hr + 0.18;
    const need = clear * (back + Math.max(d, 0.8)) / Math.max(d, 0.8);
    // How much of the target is already visible above the hero from the base height.
    const frac = back / (back + Math.max(d, 0.8));
    const overAt = h.y + height + (t.y + th * 0.7 - (h.y + height)) * frac;
    const over = overAt - (h.y + hh);
    const vertical = smooth01(-0.1, 0.8, over);
    side = Math.max(side, mix(need, need * 0.62, vertical));
    const cap = back * mix(0.72, 0.42, narrow);
    // Narrow screens: raise the camera for the part that a sideways offset cannot clear.
    if (side > cap) {
      const needHeight = (hh + 0.12 - (dy + th * 0.5) * frac) / (1 - frac);
      const share = clamp01((side - cap) / Math.max(0.5, side));
      height += Math.max(0, Math.min(needHeight, height + 3) - height) * share;
    }
    side = Math.min(side, cap);
  }
  // Touching or overlapping the hero: look farther over his shoulder, then ease back to the usual near view.
  // Portrait screens rely more on height because they have less room sideways; rooms rely more on the side offset.
  const close = (1 - smooth01(0.3, 2.2, d)) * (1 - smooth01(hh * 0.5, hh + 1.5, dy));
  if (close > 0) {
    const smallTarget = 1 - smooth01(0.8, hh + 0.6, dy + th);
    side += close * mix(1.15, 0.9, narrow) * mix(0.65, 1, smallTarget) * Math.max(1, hh / 1.8);
    height += close * mix(1.25, 2.0, narrow) * mix(0.55, 1, smallTarget) * Math.max(1, hh / 1.8);
    back += close * mix(0.25, 0.65, narrow);
  }
  // Downhill: don't force the whole view down, but lower slightly so the hero stays readable.
  height -= Math.min(1.0, down * 0.12);
  height = Math.max(height, hh + 0.65);

  const pts = lockPoints(i, dir);
  const all = [...pts.hero, ...pts.target];
  const rx = -dir.z, rz = dir.x;
  const zoom = Math.max(1, finite(i.zoom, 1));

  const make = (k: number) => {
    const b = back * k * zoom;
    // Pulling back for fit also raises the eye, more gently than the base curve.
    let y = h.y + hh + 0.4 + (height - hh - 0.4) * (1 + (k - 1) * 0.85) * (1 + (zoom - 1) * 0.5);
    if (i.maxY !== undefined && Number.isFinite(i.maxY)) y = Math.min(y, i.maxY);
    const s = side * (1 + (k - 1) * 0.8) * Math.sqrt(zoom);
    const eye = { x: h.x - dir.x * b + rx * s, y, z: h.z - dir.z * b + rz * s };
    return { eye, look: aimLock(eye, all, dir), b, s };
  };

  // Fit both bodies. Continuous search: find the first doubling that fits, then bisect.
  let k = 1;
  let frame = make(1);
  if (!fitsLock(frame.eye, frame.look, all, aspect, fov)) {
    let lo = 1, hi = 1.25;
    while (hi < 16 && !fitsLock(make(hi).eye, make(hi).look, all, aspect, fov)) {
      lo = hi;
      hi *= 1.4;
    }
    for (let n = 0; n < 12; n++) {
      const mid = (lo + hi) / 2;
      const m = make(mid);
      if (fitsLock(m.eye, m.look, all, aspect, fov)) hi = mid;
      else lo = mid;
    }
    k = hi;
    frame = make(k);
  }
  back = frame.b;
  height = frame.eye.y - h.y;
  side = frame.s;
  return { eye: frame.eye, look: frame.look, back, height, side, dir };
}

export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const damp = (dt: number, rate: number) => 1 - Math.exp(-Math.max(0, dt) * rate);

export type LockTrack = {
  id: string | null;
  weight: number;
  angle: number;
  distance: number;
  dy: number;
  height: number;
  radius: number;
  switching: number;
  hero: V3;
};

export function createLockTrack(): LockTrack {
  return { id: null, weight: 0, angle: Math.PI, distance: 3, dy: 0, height: 1.6, radius: 0.5, switching: 0, hero: { x: 0, y: 0, z: 0 } };
}

export function lockWeight(s: LockTrack) {
  return smooth01(0, 1, s.weight);
}

/** Smooth lock, release and target changes. Distances and sizes are kept relative to the hero. */
export function stepLockTrack(
  s: LockTrack,
  dt: number,
  hero: V3,
  target: null | { id: string; pos: V3; height: number; radius: number },
  fallbackAngle: number,
) {
  const teleported = Math.hypot(hero.x - s.hero.x, hero.y - s.hero.y, hero.z - s.hero.z) > 12;
  s.hero = { x: hero.x, y: hero.y, z: hero.z };
  if (!target) {
    s.id = null;
    s.weight = Math.max(0, s.weight - Math.max(0, dt) / 0.45);
    return;
  }
  const dx = target.pos.x - hero.x, dz = target.pos.z - hero.z;
  const d = Math.hypot(dx, dz);
  const dy = target.pos.y - hero.y;
  if (s.id === null && (s.weight <= 0 || teleported)) {
    Object.assign(s, {
      id: target.id, angle: d > 0.05 ? Math.atan2(dx, dz) : fallbackAngle,
      distance: d, dy, height: target.height, radius: target.radius, switching: 0,
    });
  } else if (teleported) {
    Object.assign(s, {
      id: target.id, angle: d > 0.05 ? Math.atan2(dx, dz) : s.angle,
      distance: d, dy, height: target.height, radius: target.radius, switching: 0,
    });
  } else {
    if (s.id !== target.id) {
      s.switching = 1;
      s.id = target.id;
    }
    const sw = s.switching > 0;
    if (d > 0.05) {
      const delta = wrap(Math.atan2(dx, dz) - s.angle);
      // Overlapping bodies have no stable direction; hold the last heading there.
      const stable = smooth01(0.15, 0.8, d);
      const turn = delta * damp(dt, sw ? 5.5 : 14) * stable;
      const maxTurn = (sw ? 3.6 : 5.2) * Math.max(0, dt);
      s.angle = wrap(s.angle + Math.max(-maxTurn, Math.min(maxTurn, turn)));
    }
    s.distance += (d - s.distance) * damp(dt, sw ? 4.5 : 12);
    s.dy += (dy - s.dy) * damp(dt, sw ? 4.5 : 7);
    s.height += (target.height - s.height) * damp(dt, sw ? 4 : 5);
    s.radius += (target.radius - s.radius) * damp(dt, sw ? 4 : 5);
    if (sw) s.switching = Math.max(0, s.switching - Math.max(0, dt) / 0.9);
  }
  s.weight = Math.min(1, s.weight + Math.max(0, dt) / 0.4);
}

export function trackedFrameInput(s: LockTrack, hero: V3, lens: Pick<LockFrameInput, "aspect" | "fov" | "heroHeight" | "heroRadius" | "maxY">) {
  const dir = { x: Math.sin(s.angle), z: Math.cos(s.angle) };
  const input: LockFrameInput = {
    hero,
    target: { x: hero.x + dir.x * s.distance, y: hero.y + s.dy, z: hero.z + dir.z * s.distance },
    targetHeight: s.height,
    targetRadius: s.radius,
    ...lens,
  };
  return { input, dir };
}

/** Blend two camera positions around the hero, never straight through him. */
export function blendAround(hero: V3, a: V3, b: V3, w: number): V3 {
  if (w <= 0) return { x: a.x, y: a.y, z: a.z };
  if (w >= 1) return { x: b.x, y: b.y, z: b.z };
  const ax = a.x - hero.x, az = a.z - hero.z, bx = b.x - hero.x, bz = b.z - hero.z;
  const ra = Math.hypot(ax, az), rb = Math.hypot(bx, bz);
  const aa = ra > 1e-5 ? Math.atan2(ax, az) : Math.atan2(bx, bz);
  const ab = rb > 1e-5 ? Math.atan2(bx, bz) : aa;
  const ang = aa + wrap(ab - aa) * w;
  const r = mix(ra, rb, w);
  return { x: hero.x + Math.sin(ang) * r, y: mix(a.y, b.y, w), z: hero.z + Math.cos(ang) * r };
}

/** Clear fraction of the line from the hero to the camera. */
export function lockLineFree(from: V3, to: V3, blocked: (p: V3) => boolean, step = 0.4): number {
  const len = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  if (len < 1e-5) return 1;
  const n = Math.max(1, Math.ceil(len / step));
  const at = (t: number): V3 => ({ x: mix(from.x, to.x, t), y: mix(from.y, to.y, t), z: mix(from.z, to.z, t) });
  let prev = 0;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    if (t * len < 0.45) {
      prev = t;
      continue;
    }
    if (blocked(at(t))) {
      let lo = prev, hi = t;
      // If the samples near the hero were skipped, start the search at the previous checked point.
      for (let k = 0; k < 5; k++) {
        const mid = (lo + hi) / 2;
        if (blocked(at(mid))) hi = mid;
        else lo = mid;
      }
      return Math.max(Math.min(1, 0.45 / len), lo - 0.12 / len);
    }
    prev = t;
  }
  return 1;
}

export function alongLockLine(from: V3, to: V3, t: number): V3 {
  return { x: mix(from.x, to.x, t), y: mix(from.y, to.y, t), z: mix(from.z, to.z, t) };
}

/** In a tight room, choose the nearby angle around the hero with the most usable room. */
export function chooseLockDetour(
  hero: V3,
  eye: V3,
  free: (eye: V3) => number,
  current: number,
): number {
  const straight = free(eye);
  if (straight >= 0.999 && Math.abs(current) < 0.001) return 0;
  const choices = [0, 0.35, -0.35, -0.7, 0.7, -1.05, 1.05, -1.4, 1.4];
  let best = 0;
  let bestScore = -Infinity;
  for (const a of choices) {
    const p = a === 0 ? eye : rotateAround(hero, eye, a);
    const f = a === 0 ? straight : free(p);
    const score = f - Math.abs(a) * 0.16 - Math.abs(a - current) * 0.12;
    if (score > bestScore + 1e-6) {
      bestScore = score;
      best = a;
    }
  }
  return best;
}

export function rotateAround(hero: V3, p: V3, a: number): V3 {
  const x = p.x - hero.x, z = p.z - hero.z;
  const c = Math.cos(a), s = Math.sin(a);
  return { x: hero.x + x * c + z * s, y: p.y, z: hero.z - x * s + z * c };
}

export function usesLockCamera(c: {
  lock: null | { id: string; kind: string };
  house?: unknown;
  zipping?: unknown;
  diving?: boolean;
  marsh?: boolean;
  bossTitle?: string | null;
  frog?: boolean;
  brine?: boolean;
}): boolean {
  const l = c.lock;
  if (!l || l.kind === "focus" || c.house || c.zipping || c.diving) return false;
  if (c.marsh && (c.frog || c.brine || /giant frog|brinecoil/i.test(c.bossTitle ?? "") || /giant.?frog|brinecoil/i.test(l.id))) return false;
  return true;
}

export function createLockCamera() {
  return {
    track: createLockTrack(),
    active: false,
    ran: false,
    world: "",
    input: null as LockFrameInput | null,
    dir: { x: 0, z: -1 },
    eye: { x: 0, y: 0, z: 0 },
    detour: 0,
    detourWant: 0,
    probe: 0,
    maxY: undefined as number | undefined,
    maxDist: undefined as number | undefined,
  };
}
export type LockCameraState = ReturnType<typeof createLockCamera>;

export function resetLockCamera(c: LockCameraState) {
  Object.assign(c, createLockCamera());
}

export function limitLockEye(hero: V3, eye: V3, maxY?: number, maxDist?: number): V3 {
  let x = eye.x, z = eye.z;
  const y = maxY !== undefined ? Math.min(eye.y, maxY) : eye.y;
  const d = Math.hypot(x - hero.x, z - hero.z);
  if (maxDist !== undefined && d > maxDist && d > 1e-6) {
    x = hero.x + (x - hero.x) * maxDist / d;
    z = hero.z + (z - hero.z) * maxDist / d;
  }
  return { x, y, z };
}

/** One frame of the lock camera. The caller still applies the world's collision and water limits. */
export function updateLockCamera(
  c: LockCameraState,
  o: {
    dt: number;
    world: string;
    hero: V3;
    target: null | { id: string; pos: V3; height: number; radius: number };
    desired: V3;
    fallbackAngle: number;
    lens: Pick<LockFrameInput, "aspect" | "fov" | "heroHeight" | "heroRadius">;
    maxY?: number;
    maxDist?: number;
    blocked?: (p: V3) => boolean;
    reset?: boolean;
  },
): boolean {
  if (c.world !== o.world || o.reset) {
    resetLockCamera(c);
    c.world = o.world;
  }
  c.ran = true;
  const s = c.track;
  const fresh = s.weight <= 0;
  stepLockTrack(s, o.dt, o.hero, o.reset ? null : o.target, o.fallbackAngle);
  c.active = Boolean(o.target && !o.reset);
  if (s.weight <= 0) {
    if (!fresh) {
      c.input = null;
      c.detour = c.detourWant = 0;
    }
    return false;
  }
  if (fresh) {
    c.detour = c.detourWant = 0;
    c.probe = 0;
  }
  c.maxY = o.maxY;
  c.maxDist = o.maxDist;
  const { input, dir } = trackedFrameInput(s, o.hero, { ...o.lens, maxY: o.maxY });
  const frame = lockFrameDir(input, dir);
  let eye = limitLockEye(o.hero, frame.eye, o.maxY, o.maxDist);

  if (o.blocked) {
    const start = { x: o.hero.x, y: o.hero.y + 1.35, z: o.hero.z };
    if (--c.probe <= 0) {
      c.probe = 6;
      const base = eye;
      c.detourWant = chooseLockDetour(o.hero, base, (p) => lockLineFree(start, p, o.blocked!, 0.8), c.detour);
    }
  } else c.detourWant = 0;
  c.detour += (c.detourWant - c.detour) * damp(o.dt, 4);
  if (Math.abs(c.detour) < 1e-4 && c.detourWant === 0) c.detour = 0;
  if (c.detour !== 0) {
    eye = rotateAround(o.hero, eye, c.detour);
    const r = rotateAround({ x: 0, y: 0, z: 0 }, { x: dir.x, y: 0, z: dir.z }, c.detour);
    c.dir = { x: r.x, z: r.z };
  } else c.dir = dir;
  c.input = input;
  c.eye = eye;

  // While locked, the actual camera eases toward this eye. On release, ease the wanted eye back to the free camera.
  const w = lockWeight(s);
  const out = c.active ? eye : blendAround(o.hero, o.desired, eye, w);
  o.desired.x = out.x;
  o.desired.y = out.y;
  o.desired.z = out.z;
  return true;
}

/** Blend camera directions, including views that point in opposite directions. */
export function blendLockLook(eye: V3, base: V3, target: V3, w: number): V3 {
  if (w >= 1) return { x: target.x, y: target.y, z: target.z };
  if (w <= 0) return { x: base.x, y: base.y, z: base.z };
  const a = norm(sub(base, eye)), b = norm(sub(target, eye));
  const ya = Math.atan2(a.x, a.z), yb = Math.atan2(b.x, b.z);
  const pa = Math.atan2(a.y, Math.hypot(a.x, a.z)), pb = Math.atan2(b.y, Math.hypot(b.x, b.z));
  const yaw = ya + wrap(yb - ya) * w, pitch = mix(pa, pb, w);
  return {
    x: eye.x + Math.sin(yaw) * Math.cos(pitch) * 10,
    y: eye.y + Math.sin(pitch) * 10,
    z: eye.z + Math.cos(yaw) * Math.cos(pitch) * 10,
  };
}

/** Screen-right horizontal direction of a camera whose forward horizontal direction is (fx, fz). */
export function lockStrafeRight(fx: number, fz: number, yaw: number): { x: number; z: number } {
  const hx = Math.cos(yaw), hz = -Math.sin(yaw);
  const l = Math.hypot(fx, fz);
  if (l < 1e-5) return { x: hx, z: hz };
  const x = -fz / l, z = fx / l;
  return x * hx + z * hz > 0 ? { x, z } : { x: hx, z: hz };
}
