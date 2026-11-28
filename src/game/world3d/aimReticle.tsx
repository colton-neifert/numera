import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";

/**
 * Run 175 BOW_AIM (Payton, OoT): while the bow or slingshot is drawn the camera moves in close over his right
 * shoulder, right beside the weapon, looking where the shot will go, and a small gold reticle sits where it lands.
 */
export function aiming() {
  return (live.holding === "bow" || live.holding === "sling") && live.slingPull > 0.02 && !live.mounted && !live.swim && !live.itemsAway && !live.house;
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
 * Run 341 BOW_AIM_PLAY: the sight line. In the air (falling or kite-gliding) the camera sits right beside the bow and
 * a thin gold line runs from the bow's grip straight at the spot the screen centre points at, with two small rings
 * along it: line the rings up with the target. (On the ground the screen-centre crosshair does this job.)
 * WorldCanvas places it in the same frame as the camera (placeSight), so it never trails the falling hero.
 */
export const SIGHT_LEN = 1.7;
const sightRef: { g: THREE.Group | null } = { g: null };
const _look = new THREE.Vector3();

export function hideSight() {
  if (sightRef.g) sightRef.g.visible = false;
}

export function placeSight() {
  const g = sightRef.g;
  if (!g) return;
  const s = live.aimShot;
  const on = aiming() && live.aimAirU > 0.35 && Boolean(s) && live.playT - s!.t < 0.3;
  g.visible = on;
  if (!on || !s) return;
  g.position.set(s.ox + s.dx * 0.12, s.oy + s.dy * 0.12, s.oz + s.dz * 0.12);
  g.lookAt(_look.set(s.ox + s.dx * 4, s.oy + s.dy * 4, s.oz + s.dz * 4));
  g.scale.setScalar(0.55 + 0.45 * Math.min(1, live.aimAirU));
}

export function AimReticle() {
  const mat = { color: "#ffd860", transparent: true, depthTest: false, depthWrite: false, toneMapped: false } as const;
  return (
    <group ref={(el) => { sightRef.g = el; }} visible={false} renderOrder={999}>
      <mesh position={[0, 0, SIGHT_LEN / 2]} rotation={[Math.PI / 2, 0, 0]} renderOrder={999}>
        <cylinderGeometry args={[0.006, 0.01, SIGHT_LEN, 8]} />
        <meshBasicMaterial {...mat} opacity={0.75} />
      </mesh>
      <mesh position={[0, 0, SIGHT_LEN]} renderOrder={999}>
        <ringGeometry args={[0.045, 0.062, 24]} />
        <meshBasicMaterial {...mat} opacity={0.95} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0, SIGHT_LEN * 0.55]} renderOrder={999}>
        <ringGeometry args={[0.022, 0.03, 18]} />
        <meshBasicMaterial {...mat} opacity={0.8} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
