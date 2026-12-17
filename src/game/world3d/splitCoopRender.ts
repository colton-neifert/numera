/**
 * NUM-45 SPLIT_COOP (Run 545): the dual-viewport renderer and the split-screen detail trim.
 * LushRender calls renderSplit() each frame; it returns false (and touches nothing) while split screen is off, so the
 * 1-player frame is exactly the old gl.render(scene, camera).
 */
import * as THREE from "three";
import { splitCoop } from "./splitCoop";
import { pickLayout, splitPerf, splitViewports } from "./splitCoopRules";
import { cullPx } from "./fogCull";
import { atmo } from "./lush/atmo";

const size = new THREE.Vector2();

/** Player 2's camera. Created once, reused. */
export const cam2 = new THREE.PerspectiveCamera(50, 1, 0.2, 2600);
cam2.name = "coopCam2";

type Saved = { far: number; shadows: boolean; cullScale: number; grass: number; cam: THREE.PerspectiveCamera };
let saved: Saved | null = null;
let perfLevel: "high" | "low" = "low";

/** Multiplier LushRender applies to its own low-tier speck threshold while split screen is on. */
export function splitCullMul(): number {
  return saved ? splitPerf(perfLevel, true).cullPxMul : 1;
}

/** Turn the split-screen trim on (once) for this renderer / camera. */
function applyPerf(gl: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, level: "high" | "low") {
  if (saved) return;
  perfLevel = level;
  const p = splitPerf(level, true);
  saved = { far: camera.far, shadows: gl.shadowMap.enabled, cullScale: cullPx.scale, grass: atmo.grass, cam: camera };
  camera.far = saved.far * p.farScale;
  camera.updateProjectionMatrix();
  gl.shadowMap.enabled = gl.shadowMap.enabled && p.shadows;
  if (level === "high") cullPx.scale = saved.cullScale * p.cullPxMul;
}

/** Put everything back exactly as it was before split screen. */
export function restorePerf(gl: THREE.WebGLRenderer) {
  if (!saved) return;
  const s = saved;
  saved = null;
  s.cam.far = s.far;
  s.cam.updateProjectionMatrix();
  gl.shadowMap.enabled = s.shadows;
  if (perfLevel === "high") cullPx.scale = s.cullScale;
  atmo.grass = Math.max(atmo.grass, s.grass);
  const full = gl.getSize(size);
  gl.setScissorTest(false);
  gl.setViewport(0, 0, full.x, full.y);
  gl.setScissor(0, 0, full.x, full.y);
}

export function isPerfTrimmed(): boolean {
  return saved !== null;
}

/**
 * Draw the frame. Off: returns false and does nothing (LushRender draws as before). On: Player 1's camera in the
 * left (or top) half and Player 2's camera in the right (or bottom) half, with a scissor so neither spills over.
 */
export function renderSplit(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, level: "high" | "low"): boolean {
  if (!splitCoop.on) {
    if (saved) restorePerf(gl);
    return false;
  }
  const cam1 = camera as THREE.PerspectiveCamera;
  if (!cam1.isPerspectiveCamera) return false;
  applyPerf(gl, cam1, level);
  const p = splitPerf(level, true);
  atmo.grass = Math.min(atmo.grass, p.grassCap);
  const full = gl.getSize(size);
  const layout = pickLayout(full.x, full.y);
  splitCoop.layout = layout;
  const [v1, v2] = splitViewports(full.x, full.y, layout);
  cam2.fov = cam1.fov;
  cam2.near = cam1.near;
  cam2.far = cam1.far;
  cam2.layers.mask = cam1.layers.mask;
  const aspect0 = cam1.aspect;
  gl.setScissorTest(true);
  gl.setViewport(v1.x, v1.y, v1.w, v1.h);
  gl.setScissor(v1.x, v1.y, v1.w, v1.h);
  cam1.aspect = v1.aspect;
  cam1.updateProjectionMatrix();
  gl.render(scene, cam1);
  const c1 = gl.info.render.calls;
  gl.setViewport(v2.x, v2.y, v2.w, v2.h);
  gl.setScissor(v2.x, v2.y, v2.w, v2.h);
  cam2.aspect = v2.aspect;
  cam2.updateProjectionMatrix();
  gl.render(scene, cam2);
  const c2 = gl.info.render.calls;
  gl.setScissorTest(false);
  gl.setViewport(0, 0, full.x, full.y);
  gl.setScissor(0, 0, full.x, full.y);
  cam1.aspect = aspect0;
  cam1.updateProjectionMatrix();
  splitCoop.stats.p1Calls = c1;
  splitCoop.stats.p2Calls = c2;
  splitCoop.stats.frames += 1;
  return true;
}
