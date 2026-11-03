import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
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

export function AimReticle() {
  const g = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (!g.current) return;
    const on = aiming();
    g.current.visible = on;
    if (!on) return;
    const p = aimPoint();
    g.current.position.set(p.x, p.y, p.z);
    g.current.quaternion.copy(camera.quaternion);
    const d = camera.position.distanceTo(g.current.position);
    g.current.scale.setScalar(Math.max(0.6, d * 0.045));
  });
  return (
    <group ref={g} visible={false} renderOrder={999}>
      <mesh>
        <ringGeometry args={[0.32, 0.42, 28]} />
        <meshBasicMaterial color="#ffd040" transparent opacity={0.9} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh>
        <circleGeometry args={[0.09, 14]} />
        <meshBasicMaterial color="#ff5a2a" transparent opacity={0.95} depthTest={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
