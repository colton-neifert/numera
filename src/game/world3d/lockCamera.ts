/** NUM-176: adaptive lock-on framing. Collision is handled later by the normal camera pipeline. */
type V3 = { x: number; y: number; z: number };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function lockFraming(distance: number, aspect = 16 / 9, indoor: "none" | "dungeon" | "cave" = "none") {
  const d = Math.max(0, distance);
  const far = smooth(3, 20, d);
  const veryFar = smooth(20, 32, d);
  const narrow = 1 - smooth(0.5, 1.3, aspect || 16 / 9);
  const close = 1 - smooth(1, 10, d);
  let back = 5.8 + 3.2 * far + 2 * veryFar + narrow * 1.2;
  let height = 3.0 + 3.3 * far + 1.5 * veryFar;
  let side = 1.2 + 1.6 * close;
  if (indoor === "dungeon") {
    back = 5.6 + 1.0 * far;
    height = 2.8 + 0.9 * far;
    side = 1.1 + 1.2 * close;
  } else if (indoor === "cave") {
    back = 4.4 + 0.4 * far;
    height = 2.0 + 0.5 * far;
    side = 0.9 + 0.8 * close;
  }
  if (indoor === "none") height += narrow * (0.3 + 0.9 * close);
  side *= 1 - narrow * 0.3;
  return { back, height, side };
}

export function createLockCamera() {
  return {
    active: false,
    phase: 0,
    angle: 0,
    distance: 0,
    back: 0,
    height: 0,
    side: 0,
    rise: 0,
    targetHeight: 0,
    id: "",
    transition: 0,
    ran: false,
    changed: false,
  };
}
export type LockCameraState = ReturnType<typeof createLockCamera>;

export function updateLockCamera(
  s: LockCameraState,
  dt: number,
  hero: V3,
  target: { id: string; x: number; z: number; kind?: string } | null,
  desired: V3,
  opts: { targetY: number; fallbackX: number; fallbackZ: number; aspect: number; indoor: "none" | "dungeon" | "cave"; mounted: boolean },
) {
  s.ran = true;
  s.changed = Boolean(target) !== s.active || Boolean(target && target.id !== s.id);
  const step = Math.max(0, dt);
  if (Boolean(target) !== s.active || (target && target.id !== s.id)) s.transition = 1;
  const starting = Boolean(target) && s.phase === 0;
  s.phase = clamp(s.phase + (target ? step : -step) / 0.4);
  s.active = Boolean(target);
  s.transition = Math.max(0, s.transition - step / 0.8);

  if (target) {
    const dx = target.x - hero.x, dz = target.z - hero.z;
    const d = Math.hypot(dx, dz);
    const angle = d > 0.05 ? Math.atan2(dx, dz) : s.phase > 0 && !starting ? s.angle : Math.atan2(opts.fallbackX, opts.fallbackZ);
    const dy = Number.isFinite(opts.targetY) ? opts.targetY - hero.y : 0;
    if (starting) {
      s.angle = angle;
      s.distance = d;
      s.targetHeight = dy;
    } else {
      // Overlapping targets keep the previous direction instead of flipping the camera.
      s.angle = wrap(s.angle + wrap(angle - s.angle) * (1 - Math.exp(-step * 9)) * smooth(0.15, 1.0, d));
      s.distance = mix(s.distance, d, 1 - Math.exp(-step * 4));
      s.targetHeight = mix(s.targetHeight, dy, 1 - Math.exp(-step * 5));
    }
    s.id = target.id;
    const f = lockFraming(s.distance, opts.aspect, opts.indoor);
    s.back = f.back + (opts.mounted ? 1.5 : 0);
    s.height = f.height + (opts.mounted ? 1.1 : 0);
    s.side = f.side;
    s.rise = opts.indoor === "none" ? clamp(s.targetHeight * 0.45, -0.8, 3) : 0;
  }

  if (s.phase <= 0) return;
  const w = smooth(0, 1, s.phase);
  const fx = Math.sin(s.angle), fz = Math.cos(s.angle);
  const x = hero.x - fx * s.back - fz * s.side;
  const y = hero.y + s.height + s.rise;
  const z = hero.z - fz * s.back + fx * s.side;
  desired.x = mix(desired.x, x, w);
  desired.y = mix(desired.y, y, w);
  desired.z = mix(desired.z, z, w);
}

/** Move around the hero rather than through him when switching to a target behind. */
export function moveLockCamera(camera: V3, desired: V3, hero: V3, t: number) {
  const ax = camera.x - hero.x, az = camera.z - hero.z;
  const bx = desired.x - hero.x, bz = desired.z - hero.z;
  const ar = Math.hypot(ax, az), br = Math.hypot(bx, bz);
  if (ar < 0.2 || br < 0.2) {
    camera.x = mix(camera.x, desired.x, t);
    camera.z = mix(camera.z, desired.z, t);
  } else {
    const a = Math.atan2(ax, az);
    const angle = a + wrap(Math.atan2(bx, bz) - a) * t;
    const r = mix(ar, br, t);
    camera.x = hero.x + Math.sin(angle) * r;
    camera.z = hero.z + Math.cos(angle) * r;
  }
  camera.y = mix(camera.y, desired.y, t);
}

/** Look halfway between the hero and the target, in viewing angle, so both stay framed. */
export function lockLookDirection(s: LockCameraState, camera: V3, hero: V3, target: { x: number; z: number }, out: V3): V3 {
  let hx = hero.x - camera.x, hy = hero.y + 0.85 - camera.y, hz = hero.z - camera.z;
  let tx = target.x - camera.x, ty = hero.y + s.targetHeight + 0.95 - camera.y, tz = target.z - camera.z;
  const hl = Math.hypot(hx, hy, hz) || 1, tl = Math.hypot(tx, ty, tz) || 1;
  hx /= hl; hy /= hl; hz /= hl;
  tx /= tl; ty /= tl; tz /= tl;
  let x = hx + tx, y = hy + ty, z = hz + tz;
  const l = Math.hypot(x, y, z);
  if (l < 0.001) { x = hx; y = hy; z = hz; }
  else { x /= l; y /= l; z /= l; }
  out.x = x; out.y = y; out.z = z;
  return out;
}
