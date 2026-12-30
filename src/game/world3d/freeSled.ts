/** NUM-245: shield sledding on any slope or flat ground. */
import { live } from "./live";

export type FreeSledWorld = {
  ground: (x: number, z: number, y: number) => number;
  collide: (x: number, z: number) => { x: number; z: number };
  water?: (x: number, z: number) => boolean;
};
export type FreeSledInput = { steer: number; throttle: number; jump?: boolean; brake?: boolean };

export function canStartFreeSled() {
  return Boolean(
    live.hasShield && !live.sled && !live.mounted && !live.bigDaddy && live.pigRide <= 0 && live.wildRide < 0 &&
    !live.swim && !live.climbing && !live.ledge && !live.hop && !live.leap && !live.hook &&
    !live.gliding && live.raft < 0 && !live.balloonRide && !live.zipping && !live.dragonRide && !live.cheatFly &&
    !live.talking && !live.paused && !live.cine && !live.passedOut && !live.realmWarp && !live.roomWarp &&
    !live.warpTo && !live.doorUse && !live.tunnel && !live.sit && !live.bedLie && !live.knock &&
    !live.heldRock && !live.heldWood && !live.carry && !live.lavaSink,
  );
}

export function startFreeSled(w: FreeSledWorld, world: string) {
  if (!canStartFreeSled()) return false;
  const g = w.ground(live.x, live.z, live.y);
  if (!Number.isFinite(g) || g < -500 || live.y - g > 3.5) return false;
  if (w.water?.(live.x, live.z) && g <= live.y + 0.1 && live.y - g < 0.5) return false;
  const v = Math.min(14, Math.max(8, Math.abs(live.speed) + 1));
  live.sled = {
    vx: -Math.sin(live.yaw) * v,
    vz: -Math.cos(live.yaw) * v,
    t: 0,
    hop: Math.max(0.2, live.y - g),
    vy: live.grounded ? 1.8 : 0,
    free: true,
    world,
    realm: live.realm,
    house: live.house,
  };
  live.y = g + live.sled.hop + 0.18;
  live.shieldUp = false;
  live.shieldKneel = false;
  live.swinging = false;
  live.swingBuf = false;
  live.charging = false;
  live.slash = null;
  live.crouch = true;
  live.jumpStretch = 1;
  live.sledSpeed = v;
  live.hint = "Steer to turn. Pull back or brake to stop.";
  return true;
}

export function endFreeSled(w?: FreeSledWorld) {
  const s = live.sled;
  if (!s?.free) return;
  live.sled = null;
  live.crouch = false;
  live.shieldKneel = false;
  live.sledSpeed = 0;
  live.speed = 0;
  if (w) {
    const g = w.ground(live.x, live.z, live.y - 0.18);
    if (s.hop < 0.15 && Number.isFinite(g)) {
      live.y = g;
      live.grounded = true;
    } else {
      live.y -= 0.18;
      live.grounded = false;
    }
  }
}

/** Returns the vertical speed left when a ride ends, for the normal falling controller. */
export function stepFreeSled(dt: number, input: FreeSledInput, w: FreeSledWorld, world: string): number {
  const s = live.sled;
  if (!s?.free || dt <= 0) return 0;
  if (s.world !== world || s.realm !== live.realm || s.house !== live.house) {
    endFreeSled();
    return 0;
  }
  if (live.passedOut || live.talking || live.cine || live.realmWarp || live.roomWarp || live.warpTo || live.doorUse ||
      live.tunnel || live.knock || live.reviveT > 0 || live.mounted || live.lavaSink) {
    endFreeSled(w);
    return s.hop > 0 ? s.vy : 0;
  }
  dt = Math.min(dt, 0.1);
  s.t += dt;
  let v = Math.hypot(s.vx, s.vz);
  let yaw = v > 0.001 ? Math.atan2(-s.vx, -s.vz) : live.yaw;
  const airborne = s.hop > 0.001;
  yaw += input.steer * (airborne ? 1.1 : 2.3) * dt;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const g0 = w.ground(live.x, live.z, live.y - 0.18);
  const ahead = w.ground(live.x + fx * 0.7, live.z + fz * 0.7, live.y - 0.18);
  const grade = Number.isFinite(ahead) && Number.isFinite(g0) ? Math.max(-1.5, Math.min(1.5, (ahead - g0) / 0.7)) : 0;

  let acc = -0.004 * v * v;
  if (!airborne) {
    acc -= 9.8 * grade;
    acc -= 1.1;
    if (input.brake || input.throttle < -0.3) acc -= 11;
  }
  v = Math.max(0, Math.min(20, v + acc * dt));

  let stop = false;
  const px = live.x, pz = live.z;
  const nx = px + fx * v * dt, nz = pz + fz * v * dt;
  const c = w.collide(nx, nz);
  const feet = live.y - 0.18;
  const next = w.ground(c.x, c.z, feet);
  const dist = Math.hypot(c.x - px, c.z - pz);
  if (!Number.isFinite(next) || next - Math.max(g0, feet) > 0.65 + dist * 0.8) {
    stop = true;
  } else {
    live.x = c.x;
    live.z = c.z;
    const hit = Math.hypot(c.x - nx, c.z - nz);
    if (hit > 0.025) {
      v *= 0.45;
      if (hit > Math.max(0.08, v * dt) || v < 3) stop = true;
    }
  }

  const g = w.ground(live.x, live.z, feet);
  if (!airborne && input.jump) {
    s.vy = 5.2;
    s.hop = 0.01;
  }
  if (s.hop > 0 || g < g0 - Math.max(0.75, dist * 1.25)) {
    if (s.hop === 0) s.vy = Math.min(0, s.vy);
    s.vy -= 18 * dt;
    const y = feet + s.vy * dt;
    if (y <= g) {
      s.hop = 0;
      s.vy = 0;
    } else {
      s.hop = Math.max(0.001, y - g);
    }
  } else {
    s.hop = 0;
    s.vy = 0;
  }

  live.y = g + s.hop + 0.18;
  live.yaw = yaw;
  s.vx = fx * v;
  s.vz = fz * v;
  live.speed = 0;
  live.grounded = s.hop === 0;
  live.crouch = true;
  live.shieldUp = false;
  live.shieldKneel = false;
  live.sledSpeed = v;

  const wet = Boolean(w.water?.(live.x, live.z)) && s.hop < 0.3;
  if (s.hop > 2.5 || g < -500) {
    const falling = Math.min(0, s.vy);
    live.grounded = false;
    endFreeSled();
    live.y -= 0.18;
    live.speed = v * 0.6;
    return falling;
  }
  if (stop || wet || (s.hop === 0 && v < 1.1)) {
    endFreeSled(w);
  }
  return 0;
}
