import * as THREE from "three";
import { coreKeep, volcanoW } from "./islandShape";

/**
 * Run 330 CLIMATE: per-place weather on the island. Pure weights (`climateAt`) plus an eased copy that follows the
 * hero (`climateEase`), and `climateGrade`, which nudges the shared day/night light and fog (WorldCanvas calls it
 * once a frame on the Field). Same light family everywhere: each place only shifts colour temperature, fog and sun
 * a little, so the island stays one Numeria look and the borders blend over ~250 m.
 *
 *   volcano : Ember Peak (NW corner) — warm orange haze, dimmer sun, ash in the air
 *   snow    : the high north peaks — cool white-blue air, falling snow
 *   rain    : the south-west tall-grass marsh — grey sky, rain, darker wet light
 *   desert  : the east badlands — bright hot sun, pale warm haze
 *   forest  : the deep west pinewood — green shade, close soft fog
 */
export type Climate = { volcano: number; snow: number; rain: number; desert: number; forest: number };

function sstep(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
const disc = (x: number, z: number, cx: number, cz: number, rIn: number, rOut: number) => 1 - sstep(rIn, rOut, Math.hypot(x - cx, z - cz));

/** Where each place's weather is centred (also used for the region names / waystones). */
export const CLIMATE_SPOTS = {
  snow: { x: 120, z: 1060, rIn: 220, rOut: 470 },
  rain: { x: -860, z: -860, rIn: 230, rOut: 480 },
  desert: { x: 1080, z: -520, rIn: 260, rOut: 520 },
  forest: { x: -1080, z: -80, rIn: 200, rOut: 430 },
};

export function climateAt(x: number, z: number): Climate {
  const out = 1 - coreKeep(x, z);
  const S = CLIMATE_SPOTS;
  const volcano = volcanoW(x, z);
  return {
    volcano,
    snow: disc(x, z, S.snow.x, S.snow.z, S.snow.rIn, S.snow.rOut) * out * (1 - volcano),
    rain: disc(x, z, S.rain.x, S.rain.z, S.rain.rIn, S.rain.rOut) * out,
    desert: disc(x, z, S.desert.x, S.desert.z, S.desert.rIn, S.desert.rOut) * out,
    forest: disc(x, z, S.forest.x, S.forest.z, S.forest.rIn, S.forest.rOut) * out * (1 - volcano),
  };
}

const cur: Climate = { volcano: 0, snow: 0, rain: 0, desert: 0, forest: 0 };
let last = 0;
/** Eased weights for this frame (about 2 s to settle, so crossing a border fades the weather in). */
export function climateEase(x: number, z: number, snap = false): Climate {
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  const dt = Math.min(0.5, Math.max(0, (now - last) / 1000));
  last = now;
  const t = climateAt(x, z);
  const k = snap ? 1 : 1 - Math.exp(-dt * 1.4);
  (Object.keys(cur) as (keyof Climate)[]).forEach((key) => {
    cur[key] += (t[key] - cur[key]) * k;
  });
  return cur;
}
/** The last eased weights (read by the weather particles without stepping the ease twice). */
export const climateNow: Readonly<Climate> = cur;

const _c = new THREE.Color();
export type Grade = { near: number; far: number; sun: number; amb: number };
const g: Grade = { near: 1, far: 1, sun: 1, amb: 0 };
/** Nudge this frame's light/fog toward the local weather. dayK: 1 by day, 0 at night. */
export function climateGrade(x: number, z: number, dayK: number, fog: THREE.Color, sun: THREE.Color, sky: THREE.Color, gnd: THREE.Color, bg: THREE.Color): Grade {
  const c = climateEase(x, z);
  g.near = 1;
  g.far = 1;
  g.sun = 1;
  g.amb = 0;
  const day = 0.5 + 0.5 * dayK;
  if (c.volcano > 0.002) {
    const w = c.volcano;
    fog.lerp(_c.set(dayK > 0.5 ? "#c88a5e" : "#4a2418"), 0.55 * w);
    bg.lerp(_c.set(dayK > 0.5 ? "#c9906a" : "#3a1c14"), 0.5 * w);
    sun.lerp(_c.set("#ff9a50"), 0.5 * w);
    sky.lerp(_c.set("#e0a070"), 0.35 * w * day);
    gnd.lerp(_c.set("#a0482a"), 0.45 * w);
    g.near *= 1 - 0.6 * w;
    g.far *= 1 - 0.45 * w;
    g.sun *= 1 - 0.25 * w;
  }
  if (c.snow > 0.002) {
    const w = c.snow;
    fog.lerp(_c.set(dayK > 0.5 ? "#dfe8f0" : "#3a4658"), 0.55 * w);
    bg.lerp(_c.set(dayK > 0.5 ? "#d8e2ec" : "#2a3446"), 0.5 * w);
    sun.lerp(_c.set("#e8f0ff"), 0.45 * w);
    sky.lerp(_c.set("#dce8f4"), 0.4 * w * day);
    gnd.lerp(_c.set("#b8c4d0"), 0.4 * w);
    g.near *= 1 - 0.55 * w;
    g.far *= 1 - 0.4 * w;
    g.amb += 0.06 * w;
  }
  if (c.rain > 0.002) {
    const w = c.rain;
    fog.lerp(_c.set(dayK > 0.5 ? "#8e98a0" : "#262c34"), 0.6 * w);
    bg.lerp(_c.set(dayK > 0.5 ? "#8a949c" : "#20262e"), 0.6 * w);
    sun.lerp(_c.set("#b8c4cc"), 0.5 * w);
    sky.lerp(_c.set("#9aa4ac"), 0.45 * w * day);
    g.near *= 1 - 0.55 * w;
    g.far *= 1 - 0.4 * w;
    g.sun *= 1 - 0.45 * w;
  }
  if (c.desert > 0.002) {
    const w = c.desert;
    fog.lerp(_c.set(dayK > 0.5 ? "#f2dcae" : "#4a3a2a"), 0.45 * w);
    bg.lerp(_c.set(dayK > 0.5 ? "#f4e0b4" : "#3a2e24"), 0.35 * w);
    sun.lerp(_c.set("#fff0c8"), 0.45 * w * dayK);
    sky.lerp(_c.set("#f6e4bc"), 0.3 * w * day);
    g.sun *= 1 + 0.25 * w * dayK;
    g.far *= 1 + 0.15 * w;
  }
  if (c.forest > 0.002) {
    const w = c.forest;
    fog.lerp(_c.set(dayK > 0.5 ? "#9cb4a2" : "#1e2e2a"), 0.5 * w);
    sky.lerp(_c.set("#a8c4b0"), 0.35 * w * day);
    gnd.lerp(_c.set("#34502e"), 0.35 * w);
    g.near *= 1 - 0.65 * w;
    g.far *= 1 - 0.35 * w;
    g.sun *= 1 - 0.25 * w;
  }
  return g;
}
