import * as THREE from "three";
import { live } from "./live";
import { aimExit } from "../bowAim";
import { lockKeepsNormalCam } from "../lockAim";
import { heightAt } from "./field";

/**
 * Run 175 BOW_AIM (Payton, OoT): while the bow or slingshot is drawn the camera moves in close over his right
 * shoulder, right beside the weapon, looking where the shot will go, and a small gold reticle sits where it lands.
 * Run 366: the grapple hook uses the same camera and rooted aim as soon as it is out (no string to draw).
 */
export function aiming() {
  const ready = !live.mounted && !live.swim && !live.itemsAway && !live.house;
  const bow = (live.holding === "bow" || live.holding === "sling") && live.slingPull > 0.02;
  const hook = live.holding === "hook" && !live.hook;
  // Run 431 AIM_EXIT (Payton): after a bow shot, aim stays off until a fresh press.
  // NUM-54 LOCK_RT (Kal): while locked on, RT keeps the normal camera (auto-aim instead of the close aim view).
  if (bow && lockKeepsNormalCam({ locked: Boolean(live.lock), lockKind: live.lock?.kind })) return false;
  return (bow || hook) && ready && !aimExit.bowOff && !(hook && aimExit.blocked);
}

/** The over-the-shoulder eye and look point for the current yaw. */
export function aimCamPose(out: { eye: THREE.Vector3; look: THREE.Vector3 }) {
  const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
  const rx = Math.cos(live.yaw), rz = -Math.sin(live.yaw);
  // Run 177 AIM_CLOSE: snug beside the drawn bow/sling (was 1.2 back / 0.64 right — read a bit far).
  out.eye.set(live.x - fx * 0.78 + rx * 0.52, live.y + 1.62, live.z - fz * 0.78 + rz * 0.52);
  const p = aimPoint();
  out.look.set(p.x, p.y, p.z);
  return out;
}

/** Same flight as WorldCanvas's arrows: from the bow, level (a hair up), gravity 4.2, up to 2.4 s. */
export function aimPoint() {
  const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
  const speed = 14 + Math.max(0.35, live.slingPull) * 16;
  const b = live.bowAt && live.playT - live.bowAt.t < 0.3 ? live.bowAt : null;
  let x = b ? b.x : live.x + fx * 0.3, y = (b ? b.y : live.y + 1.3), z = b ? b.z : live.z + fz * 0.3;
  let vy = (live.lock ? 0.18 : 0.04) * speed;
  const dt = 1 / 40;
  for (let t = 0; t < 2.4; t += dt) {
    x += fx * speed * dt;
    z += fz * speed * dt;
    y += vy * dt;
    vy -= 4.2 * dt;
    if (y < heightAt(x, z) + 0.08) return { x, y: heightAt(x, z) + 0.1, z, ground: true };
    for (const p of Object.values(live.foeTrack)) if (Math.hypot(p.x - x, p.z - z) < 0.7) return { x, y, z, ground: false };
  }
  return { x, y, z, ground: false };
}

/**
 * Run 342 CROSSHAIR (Payton): the gold sight line / landing ring is gone. Aiming uses only the four-line
 * screen-centre crosshair in `components/BowCrosshair.tsx` (ground and air). `aiming()` is still the flag the
 * camera, the root-in-place rule and the slow-mo read.
 */
