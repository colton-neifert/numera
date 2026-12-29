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

const frameCache = {
  frame: null as unknown,
  area: null as MazeArea | null,
  fov: 0, aspect: 0, zoom: 0, height: 0, outside: false, x: 0, y: 0, z: 0,
};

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
  const c = frameCache;
  const heroX = heroOutside ? live.x : 0, heroY = heroOutside ? live.y : 0, heroZ = heroOutside ? live.z : 0;
  if (!s.frame || c.frame !== s.frame || c.area !== area || c.fov !== pc.fov || c.aspect !== pc.aspect ||
      c.zoom !== pc.zoom || c.height !== viewportHeight || c.outside !== heroOutside ||
      c.x !== heroX || c.y !== heroY || c.z !== heroZ) {
    s.frame = mazeFrame(area, { fov: pc.fov, aspect: pc.aspect, zoom: pc.zoom, viewportHeight },
      ground.min, ground.max, heroOutside ? live : undefined);
    c.frame = s.frame; c.area = area; c.fov = pc.fov; c.aspect = pc.aspect; c.zoom = pc.zoom;
    c.height = viewportHeight; c.outside = heroOutside; c.x = heroX; c.y = heroY; c.z = heroZ;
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
    canvas.width = canvas.height = 256;
    const g = canvas.getContext("2d");
    if (g) {
      const cx = 128, cy = 148;
      g.lineJoin = "round";
      g.lineCap = "round";

      g.beginPath();
      g.arc(cx, cy, 76, 0, Math.PI * 2);
      g.fillStyle = "rgba(70,235,255,0.16)";
      g.fill();

      // Dark outline keeps the bright marker readable on dirt, grass and snow.
      g.strokeStyle = "rgba(12,35,52,0.95)";
      g.lineWidth = 30;
      g.stroke();
      g.strokeStyle = "#24e6ff";
      g.lineWidth = 20;
      g.stroke();
      g.strokeStyle = "#efffff";
      g.lineWidth = 6;
      g.stroke();

      // Forward arrow; the top of the canvas is the hero's forward direction.
      g.beginPath();
      g.moveTo(128, 8);
      g.lineTo(177, 64);
      g.lineTo(128, 49);
      g.lineTo(79, 64);
      g.closePath();
      g.strokeStyle = "rgba(12,35,52,0.96)";
      g.lineWidth = 13;
      g.stroke();
      g.fillStyle = "#fff36b";
      g.fill();
      g.strokeStyle = "#ffffff";
      g.lineWidth = 3;
      g.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const width = 2.7;
    const geometry = new THREE.PlaneGeometry(width, width);
    geometry.rotateX(-Math.PI / 2);
    // Center the ring, rather than the arrow-extended image, on the hero.
    geometry.translate(0, 0, -((148 - 128) / 256) * width);
    const material = new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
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
    m.position.set(live.x, heightAt(live.x, live.z) + 0.18, live.z);
    m.rotation.y = Number.isFinite(live.yaw) ? live.yaw : 0;
    // Narrower and shorter tablet views need a slightly larger marker, still well inside a 3.2 m lane.
    m.scale.setScalar(size.width / Math.max(1, size.height) < 1.6 ? 1.08 : 1);
    assets.material.opacity = w;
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
