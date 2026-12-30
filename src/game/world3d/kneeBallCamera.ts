/** NUM-186: calm knee ball camera, behind and above the hero. Holds still while the hero aims. */
import * as THREE from "three";
import { live } from "./live";
import { lookDrag } from "../input";
import { invertRightStickX, padAwareLookX } from "../cameraSettings";
import { padLookX } from "../input";
import { kneeLive } from "./kneeBallLive";
import { cheat, cheatHeld } from "./kneeCheat";
import { heroOf } from "./kneeBallSim";
import { dirToWorld } from "./kneeBallRules";
import { kneeDevices, kneeKeys, clearKneeDrag } from "./kneeBallControls";
import { wrapAngle } from "./kneeBallInput";
import { touchState } from "../input";

const cam = {
  on: false,
  yaw: 0,
  focus: new THREE.Vector3(),
  pos: new THREE.Vector3(),
  quat: new THREE.Quaternion(),
  wantPos: new THREE.Vector3(),
  frozen: false,
  baseFov: 50,
  fovSaved: false,
  camera: null as THREE.Camera | null,
  manual: 0,
};

/** Call every frame before the camera chain so the normal lens comes back after the match. */
export function restoreKneeCameraFov() {
  if (kneeLive.playing && kneeLive.match) return;
  if (cam.fovSaved && cam.camera) {
    const p = cam.camera as THREE.PerspectiveCamera;
    if (p.isPerspectiveCamera) {
      p.fov = cam.baseFov;
      p.updateProjectionMatrix();
    }
  }
  cam.fovSaved = false;
  cam.on = false;
  cam.frozen = false;
  cam.camera = null;
}

export function updateKneeCamera(
  camera: THREE.Camera,
  orbit: { current: number },
  dt: number,
  heightAt: (x: number, z: number) => number,
) {
  const m = kneeLive.match;
  if (!m) return;
  const h = heroOf(m);
  const p = camera as THREE.PerspectiveCamera;
  dt = Math.max(0, Math.min(0.1, dt));

  // NUM-216: while the cheater scene is stopped by the whistle, the camera shows the cheater.
  if (kneeLive.playing && cheatHeld()) {
    const fx0 = cheat.focus.x - m.field.x;
    const fz0 = cheat.focus.z - m.field.z;
    const fl = Math.hypot(fx0, fz0);
    // stand outside the action, looking in from the side of the field the cheater is on (or from the benches side)
    let ox = fl > 1 ? fx0 / fl : 0;
    let oz = fl > 1 ? fz0 / fl : 1;
    const benchSide = { x: 0, z: 1 };
    ox = ox * 0.35 + benchSide.x;
    oz = oz * 0.35 + benchSide.z;
    const ol = Math.hypot(ox, oz) || 1;
    ox /= ol;
    oz /= ol;
    const tx = cheat.focus.x;
    const tz = cheat.focus.z;
    const want = new THREE.Vector3(tx + ox * 7.5, kneeLive.level + 3.6, tz + oz * 7.5);
    const ground = heightAt(want.x, want.z);
    if (Number.isFinite(ground) && want.y < ground + 1.5) want.y = ground + 1.5;
    if (!cam.on || cam.camera !== camera) {
      cam.on = true;
      cam.camera = camera;
    }
    camera.position.lerp(want, 1 - Math.exp(-dt * 3.2));
    camera.lookAt(tx, kneeLive.level + 0.9, tz);
    cam.focus.set(h.x, kneeLive.level + 0.8, h.z);
    camera.updateMatrixWorld();
    return;
  }

  if (!cam.on || cam.camera !== camera) {
    cam.on = true;
    cam.camera = camera;
    cam.frozen = false;
    cam.manual = 0;
    const f = dirToWorld(m.field, h.team === 0 ? 1 : -1, 0);
    cam.yaw = Math.atan2(-f.x, -f.z);
    cam.focus.set(h.x, kneeLive.level + 0.8, h.z);
    if (p.isPerspectiveCamera) {
      cam.baseFov = p.fov;
      cam.fovSaved = true;
    }
  }

  if (kneeLive.aim) {
    if (!cam.frozen) {
      cam.frozen = true;
      cam.pos.copy(camera.position);
      cam.quat.copy(camera.quaternion);
    } else {
      camera.position.copy(cam.pos);
      camera.quaternion.copy(cam.quat);
    }
    clearKneeDrag();
  } else {
    cam.frozen = false;
    let manual = padAwareLookX(lookDrag.x, padLookX.v, invertRightStickX());
    let keys = 0;
    if (kneeKeys.has("KeyQ") || touchState.lookLeft) keys += 1;
    if (kneeKeys.has("KeyT") || touchState.lookRight) keys -= 1;
    manual += keys * dt * 1.6;
    clearKneeDrag();

    if (!live.paused) {
      if (Math.abs(manual) > 1e-4) {
        cam.yaw = wrapAngle(cam.yaw + manual);
        cam.manual = 2.5;
      } else {
        cam.manual = Math.max(0, cam.manual - dt);
      }
      // Mostly look toward the other team's goal, easing a little toward the way the hero is running forward.
      const f = dirToWorld(m.field, h.team === 0 ? 1 : -1, 0);
      const attack = Math.atan2(-f.x, -f.z);
      if (cam.manual <= 0) {
        let want = attack;
        const mx = kneeLive.move.dx, mz = kneeLive.move.dz;
        const forward = mx * f.x + mz * f.z;
        if (forward > 0.35) {
          const run = Math.atan2(-mx, -mz);
          want = attack + Math.max(-0.6, Math.min(0.6, wrapAngle(run - attack)));
        }
        // Turning the view slowly keeps the walking stick predictable.
        cam.yaw = wrapAngle(cam.yaw + wrapAngle(want - cam.yaw) * (1 - Math.exp(-dt * 0.8)));
      }
    }

    const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw);
    const aspect = p.isPerspectiveCamera && p.aspect > 0 ? p.aspect : 1.5;
    const portrait = aspect < 1 ? 1 + (1 - aspect) * 0.45 : 1;
    const back = 10.5 * portrait;
    const up = 6.4 * portrait;

    const dx = h.x - cam.focus.x, dz = h.z - cam.focus.z;
    if (dx * dx + dz * dz > 144) cam.focus.set(h.x, kneeLive.level + 0.8, h.z);
    else {
      const k = 1 - Math.exp(-dt * 5);
      cam.focus.x += dx * k;
      cam.focus.z += dz * k;
      cam.focus.y = kneeLive.level + 0.8;
    }

    cam.wantPos.set(cam.focus.x - fx * back, kneeLive.level + up, cam.focus.z - fz * back);
    const ground = heightAt(cam.wantPos.x, cam.wantPos.z);
    if (Number.isFinite(ground) && cam.wantPos.y < ground + 1.5) cam.wantPos.y = ground + 1.5;
    camera.position.lerp(cam.wantPos, 1 - Math.exp(-dt * 4.5));
    camera.lookAt(cam.focus.x + fx * 5, kneeLive.level + 0.4, cam.focus.z + fz * 5);

    if (p.isPerspectiveCamera && cam.fovSaved) {
      // NUM-220: small FOV kick while the hero is bursting, returning smoothly to normal.
      const baseTarget = Math.max(cam.baseFov, aspect < 1 ? 68 : 60);
      const heroBurst = h.burstT > 0 ? Math.min(1, h.burstT / 0.25) : 0;
      const target = baseTarget + heroBurst * 6;
      const rate = heroBurst > 0 ? 8 : 5;
      if (Math.abs(p.fov - target) > 0.01) {
        p.fov += (target - p.fov) * (1 - Math.exp(-dt * rate));
        if (Math.abs(p.fov - target) < 0.02) p.fov = target;
        p.updateProjectionMatrix();
      }
    }
  }

  // Keep the game's view angle (live.yaw + orbit) equal to this camera for walking.
  orbit.current = wrapAngle(cam.yaw - live.yaw);
  kneeDevices.view = cam.yaw;
  kneeDevices.viewSet = true;
  camera.updateMatrixWorld();
}
