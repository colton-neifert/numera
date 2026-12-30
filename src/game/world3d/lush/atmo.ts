import * as THREE from "three";
import {
  bindQualityLive,
  confirmQualityFromRenderer,
  getQuality,
  qualitySettings,
} from "../../quality";
import { live } from "../live";

bindQualityLive((q) => {
  live.quality = q;
});

/** Shared atmosphere state. DayNight writes it each frame; sky, grass, water and post read it. */
export const atmo = {
  /** Unit vector pointing from the world toward the sun. */
  sunDir: new THREE.Vector3(-0.6, 0.42, 0.68).normalize(),
  sunColor: new THREE.Color("#ffc47a"),
  sunI: 1,
  horizon: new THREE.Color("#f7d49a"),
  zenith: new THREE.Color("#86a9c6"),
  cloud: new THREE.Color("#fff1d6"),
  cloudShade: new THREE.Color("#b9a08e"),
  fog: new THREE.Color("#ecd2a2"),
  /** 0 day … 1 night. */
  dusk: 0,
  /** 0 … 1 golden-hour strength (sunset / sunrise band of dusk), drives the sky band and water glints. */
  glow: 0,
  time: 0,
  /** 0.35 … 1 — share of grass instances drawn; the frame governor lowers it on slow GPUs. */
  grass: 0.55,
};

/**
 * Run 310 (realistic night): 0 by day … 1 at full night, outdoors on the Field only (DayNight writes it; 0 in houses,
 * dungeons and the character lab). Stone and leaves cool and desaturate toward moonlight by this amount.
 */
export const NIGHT_COOL = { value: 0 };

export type Gfx = "high" | "low";

const RENDERER_NAMES = new WeakMap<THREE.WebGLRenderer, string>();

function rendererName(gl?: THREE.WebGLRenderer): string {
  if (!gl) return "";
  const cached = RENDERER_NAMES.get(gl);
  if (cached !== undefined) return cached;
  try {
    const ctx = gl.getContext();
    const ext = ctx.getExtension("WEBGL_debug_renderer_info");
    const name = String(ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : ctx.getParameter(ctx.RENDERER));
    RENDERER_NAMES.set(gl, name);
    return name;
  } catch {
    return "";
  }
}

let named = "";

/** High on a known real desktop GPU. iPad / SwiftShader stay low unless ?quality= or Settings says otherwise. */
export function gfxLevel(gl?: THREE.WebGLRenderer): Gfx {
  if (gl) {
    const name = rendererName(gl);
    if (name !== named) {
      named = name;
      confirmQualityFromRenderer(name);
    }
  }
  const q = getQuality();
  live.quality = q;
  return q;
}

export { qualitySettings, rendererName };
