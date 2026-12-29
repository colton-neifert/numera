/** NUM-175: applies the reusable maze camera on top of the normal camera, and draws the overhead hero marker. */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import {
  advanceMazeCamera, interruptMazeCamera, mazeBlend, mazeFrame, mazeCamera, resetMazeCamera, updateMazeCamera,
  type MazeArea,
} from "./mazeCamera";

export function syncMazeCamera(world: string, dead = false, teleport = false): MazeArea | null {
  const outdoors =
    !live.house && !live.dungeon && !live.cave && (!live.realm || live.realm === "surface") &&
    !live.balloonRide && !live.dragonRide;
  return updateMazeCamera(mazeCamera, {
    world,
    x: live.x,
    z: live.z,
    outdoors,
    teleport: teleport || Boolean(
      live.warp || live.warpTo || live.roomWarp || live.realmWarp || live.tunnel || live.swirl ||
      live.gateCross || live.doorUse,
    ),
    dead: dead || live.passedOut || live.wakeHome || live.reviveT > 0,
    cutscene: Boolean(live.cine || live.shotCam || live.flyover || live.ceremony || live.storyOpen || live.sleepPhase),
    talking: Boolean(live.talking),
  });
}

const view = {
  camera: null as THREE.Camera | null,
  applied: false,
  basePosition: new THREE.Vector3(),
  baseQuaternion: new THREE.Quaternion(),
  outPosition: new THREE.Vector3(),
  outQuaternion: new THREE.Quaternion(),
  baseFar: 0,
  outFar: 0,
  lastTime: 0,
};
const grounds = new Map<string, { min: number; max: number }>();
const overhead = new THREE.PerspectiveCamera(); // Cameras look down -Z; a plain Object3D would face away.
const targetPosition = new THREE.Vector3();

/** Give the normal camera code back the camera it left last frame, before it smooths from its current position. */
export function restoreBeforeMazeCamera(camera: THREE.Camera) {
  if (!view.applied) return;
  view.applied = false;
  if (view.camera !== camera) return;
  // Preserve a camera that a spawn or another scene component deliberately replaced between frames.
  if (camera.position.distanceToSquared(view.outPosition) < 1e-8) camera.position.copy(view.basePosition);
  if (1 - Math.abs(camera.quaternion.dot(view.outQuaternion)) < 1e-8) camera.quaternion.copy(view.baseQuaternion);
  const pc = camera as THREE.PerspectiveCamera;
  if (pc.isPerspectiveCamera && pc.far === view.outFar && view.outFar !== view.baseFar) {
    pc.far = view.baseFar;
    pc.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
}

export function releaseMazeCamera(camera: THREE.Camera, reason: "teleport" | "world" | "death" | "load") {
  restoreBeforeMazeCamera(camera);
  interruptMazeCamera(mazeCamera, reason);
}

export function applyMazeCamera(camera: THREE.Camera, fallbackDt: number) {
  const now = performance.now();
  // Wall time keeps the rise and return near one second even when slow frames clamp the simulation step.
  const elapsed = view.lastTime > 0 ? Math.min(1, Math.max(0, (now - view.lastTime) / 1000)) : fallbackDt;
  view.lastTime = now;
  const s = mazeCamera;
  const blend = advanceMazeCamera(s, live.paused ? Math.min(elapsed, fallbackDt) : elapsed);
  s.hard = false;
  const area = s.shown;
  if (!area || blend <= 0) return;
  const pc = camera as THREE.PerspectiveCamera;
  if (!pc.isPerspectiveCamera) return;

  let ground = grounds.get(area.id);
  if (!ground) {
    let min = Infinity, max = -Infinity;
    for (let i = 0; i <= 12; i++) {
      for (let j = 0; j <= 12; j++) {
        const y = heightAt(
          area.minX + ((area.maxX - area.minX) * i) / 12,
          area.minZ + ((area.maxZ - area.minZ) * j) / 12,
        );
        min = Math.min(min, y);
        max = Math.max(max, y);
      }
    }
    ground = { min, max };
    grounds.set(area.id, ground);
  }
  const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 720;
  const heroOutside =
    live.x < area.minX || live.x > area.maxX || live.z < area.minZ || live.z > area.maxZ ||
    live.y + 2 > ground.max + area.top || live.y < ground.min;
  // Keep the settled map steady; only reframe when the screen changes or the hero leaves the usual volume.
  let key = [area.id, pc.fov, pc.aspect, pc.zoom, viewportHeight].join("|");
  if (heroOutside) key += "|" + [live.x.toFixed(2), live.y.toFixed(2), live.z.toFixed(2)].join("|");
  if (!s.frame || s.frameKey !== key) {
    s.frame = mazeFrame(area, { fov: pc.fov, aspect: pc.aspect, zoom: pc.zoom, viewportHeight },
      ground.min, ground.max, heroOutside ? live : undefined);
    s.frameKey = key;
  }
  const f = s.frame;
  s.distance = f.farthest;

  view.camera = camera;
  view.basePosition.copy(camera.position);
  view.baseQuaternion.copy(camera.quaternion);
  targetPosition.set(f.position.x, f.position.y, f.position.z);
  overhead.position.copy(targetPosition);
  overhead.up.set(f.up.x, f.up.y, f.up.z);
  overhead.lookAt(f.target.x, f.target.y, f.target.z);
  camera.position.lerpVectors(view.basePosition, targetPosition, blend);
  camera.quaternion.copy(view.baseQuaternion).slerp(overhead.quaternion, blend);
  view.baseFar = pc.far;
  if (pc.far < f.farthest + 100) {
    pc.far = f.farthest + 100;
    pc.updateProjectionMatrix();
  }
  view.outFar = pc.far;
  view.outPosition.copy(camera.position);
  view.outQuaternion.copy(camera.quaternion);
  view.applied = true;
  camera.updateMatrixWorld();
}

export function unmountMazeCamera(camera: THREE.Camera) {
  restoreBeforeMazeCamera(camera);
  resetMazeCamera(mazeCamera, "unmount");
  mazeCamera.hard = false;
  mazeCamera.teleportHold = false;
  mazeCamera.world = "";
  view.lastTime = 0;
  view.camera = null;
}

/** Push fog beyond the whole maze while looking down; normal fog returns with the normal camera. */
export function clearMazeFog(fog: THREE.Fog) {
  const s = mazeCamera;
  if (!s.shown || !s.frame) return;
  const w = mazeBlend(s);
  const near = Math.max(fog.near, s.frame.farthest + 15);
  const far = Math.max(fog.far, s.frame.farthest + 320);
  fog.near += (near - fog.near) * w;
  fog.far += (far - fog.far) * w;
}

export function MazeHeroMarker() {
  const ref = useRef<THREE.Mesh>(null);
  const assets = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const g = canvas.getContext("2d");
    if (g) {
      const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, "rgba(255,248,210,0.12)");
      grad.addColorStop(0.48, "rgba(255,248,210,0.18)");
      grad.addColorStop(0.62, "rgba(30,45,65,0.65)");
      grad.addColorStop(0.72, "rgba(120,235,255,1)");
      grad.addColorStop(0.83, "rgba(255,255,255,0.95)");
      grad.addColorStop(0.91, "rgba(30,65,90,0.65)");
      grad.addColorStop(1, "rgba(30,65,90,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 128, 128);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const geometry = new THREE.PlaneGeometry(2, 2);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, fog: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    return { texture, geometry, material };
  }, []);
  useEffect(() => () => {
    assets.texture.dispose();
    assets.geometry.dispose();
    assets.material.dispose();
  }, [assets]);
  useFrame(({ size }) => {
    const m = ref.current;
    if (!m) return;
    const w = mazeCamera.shown ? mazeBlend(mazeCamera) : 0;
    m.visible = w > 0.01;
    if (!m.visible) return;
    m.position.set(live.x, heightAt(live.x, live.z) + 0.12, live.z);
    m.scale.setScalar(size.width < size.height ? 1.65 : 1.4);
    assets.material.opacity = 0.92 * w;
  });
  return (
    <mesh
      ref={ref}
      name="maze-hero-marker"
      geometry={assets.geometry}
      material={assets.material}
      visible={false}
      renderOrder={4}
      userData={{ noCull: true, noCamHit: true, noCamFade: true }}
      frustumCulled={false}
    />
  );
}
