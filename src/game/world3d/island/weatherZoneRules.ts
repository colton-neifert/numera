import * as THREE from "three";
import { coastQ, coreKeep } from "./islandShape";
import { climateAt, type Climate } from "./climate";
import { HUSH } from "../hidden";

/**
 * Run 538 WEATHER_ZONES: smooth biome weather zones on the island. Pure rules (no three.js scene, no React).
 *
 * Builds ON the Run 330 climate (island/climate.ts): snow, volcano, desert, forest and rain weights come straight
 * from climateAt, so the zone borders are exactly the borders the existing light/fog grade and the existing snow,
 * rain, ash and glint particles (weatherFx.tsx) already use. This module adds:
 *   - coast : a band along the shoreline (coastQ), clear air with a sea breeze
 *   - meadow: everything else (Oakstead, the valley, Wind Cliff, the far lands) - the default clear zone
 *   - a soft Hush Wood pocket inside the heartland (the old climate keeps the heartland clear)
 *   - its own ~2.5 s eased copy of the weights (weatherZoneStep), so crossing a border never snaps
 *   - the look of each zone's drifting air particles, blended by the eased weights
 *   - a light extra atmosphere tint (weatherZoneAtmos) that pushes snow cooler, desert warmer/golden, forest a
 *     touch more emerald and the coast a touch sea-blue, without re-doing what climateGrade already does.
 */
export type WeatherZone = "meadow" | "coast" | "forest" | "desert" | "snow" | "volcano" | "rain";
export const WEATHER_ZONES: readonly WeatherZone[] = ["meadow", "coast", "forest", "desert", "snow", "volcano", "rain"];
export type WeatherWeights = Record<WeatherZone, number>;

/** Seconds for the eased weights to settle ~95% of the way after a border crossing. */
export const WEATHER_SETTLE_S = 2.5;
const EASE_RATE = 3 / WEATHER_SETTLE_S;

/** Hush Wood: a small wooded pocket in the heartland west of Oakstead. Soft edges, fades out well before Oakstead. */
export const HUSH_WEATHER = { x: HUSH.x - 20, z: HUSH.z - 30, rIn: 70, rOut: 150 };
/** Coast band: starts where coastQ passes COAST_IN, full by COAST_FULL, and holds out over the near sea. */
export const COAST_IN = 0.72;
export const COAST_FULL = 0.86;

function sstep(a: number, b: number, v: number) {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export function hushForestW(x: number, z: number) {
  return 1 - sstep(HUSH_WEATHER.rIn, HUSH_WEATHER.rOut, Math.hypot(x - HUSH_WEATHER.x, z - HUSH_WEATHER.z));
}

export function coastBandW(x: number, z: number) {
  return sstep(COAST_IN, COAST_FULL, coastQ(x, z));
}

/** Raw (un-normalised, un-eased) zone weights at (x, z). Uses the climate weights when given (saves a recompute). */
export function weatherZonesAt(x: number, z: number, climate: Climate = climateAt(x, z)): WeatherWeights {
  // Each zone takes its share of what the stronger zones leave, so partial overlaps (e.g. marsh edge on the coast)
  // still add up to exactly 1 and every weight stays smooth.
  const volcano = clamp01(climate.volcano);
  let left = 1 - volcano;
  const snow = clamp01(climate.snow) * left;
  left -= snow;
  const rain = clamp01(climate.rain) * left;
  left -= rain;
  const desert = clamp01(climate.desert) * left;
  left -= desert;
  const forest = Math.max(clamp01(climate.forest), hushForestW(x, z) * coreKeep(x, z)) * left;
  left -= forest;
  const coast = coastBandW(x, z) * left;
  const meadow = clamp01(left - coast);
  return { meadow, coast, forest, desert, snow, volcano, rain };
}

/** The zone with the most weight at (x, z). */
export function dominantZone(w: WeatherWeights): WeatherZone {
  let best: WeatherZone = "meadow";
  for (const z of WEATHER_ZONES) if (w[z] > w[best]) best = z;
  return best;
}

export function newWeatherWeights(): WeatherWeights {
  return { meadow: 1, coast: 0, forest: 0, desert: 0, snow: 0, volcano: 0, rain: 0 };
}

/**
 * Frame-rate independent ease toward the target. dt is clamped so a hitch or a tab switch never jumps more than
 * ~half a second of easing. Mutates and returns cur.
 */
export function easeWeights(cur: WeatherWeights, target: WeatherWeights, dt: number, snap = false) {
  const k = snap ? 1 : 1 - Math.exp(-Math.min(0.5, Math.max(0, dt)) * EASE_RATE);
  for (const z of WEATHER_ZONES) cur[z] += (target[z] - cur[z]) * k;
  return cur;
}

const eased = newWeatherWeights();
let primed = false;
/** Eased weights following the hero (about 2.5 s to settle). Shared by the particle layer and the atmosphere tint. */
export function weatherZoneStep(x: number, z: number, dt: number, snap = false): WeatherWeights {
  const t = weatherZonesAt(x, z);
  if (!primed || snap) {
    primed = true;
    for (const z2 of WEATHER_ZONES) eased[z2] = t[z2];
    return eased;
  }
  return easeWeights(eased, t, dt);
}
export const weatherZoneNow: Readonly<WeatherWeights> = eased;

// ---------------------------------------------------------------------------------------------------------------
// Drifting air particles: one blended look per frame.

export type MoteLook = {
  /** Overall opacity of the particle layer (0 hides it). */
  alpha: number;
  /** Particle colour, linear RGB 0..1. */
  color: [number, number, number];
  /** Point size in px at 1 m, before the viewport scale. */
  size: number;
  /** Vertical drift speed (m/s, negative rises). */
  fall: number;
  /** Sideways sway amplitude (m). */
  sway: number;
  /** Steady wind drift (m/s) along x and z. */
  windX: number;
  windZ: number;
  /** How flat the layer is: 0 fills the air box, 1 hugs the ground (sand wisps). */
  low: number;
  /** Blink amount 0..1 (fireflies / sun glints). */
  twinkle: number;
  /** Streak stretch along the wind (sand wisps), 0 = round dot. */
  streak: number;
};

type ZoneMote = Omit<MoteLook, "color"> & { color: string; nightColor?: string; nightAlpha?: number };

/** Per-zone particle look. Snow and volcano keep their existing weatherFx particles; this layer fades out there. */
export const ZONE_MOTES: Record<WeatherZone, ZoneMote> = {
  meadow: { alpha: 0.42, color: "#fff3c4", nightColor: "#bcd0ff", nightAlpha: 0.22, size: 0.2, fall: -0.05, sway: 0.5, windX: 0.35, windZ: 0.15, low: 0, twinkle: 0.35, streak: 0 },
  coast: { alpha: 0.4, color: "#f4fbff", nightColor: "#b8ccf0", nightAlpha: 0.2, size: 0.17, fall: 0.0, sway: 0.35, windX: 1.3, windZ: 0.6, low: 0.25, twinkle: 0.2, streak: 0.5 },
  forest: { alpha: 0.7, color: "#e8f0a0", nightColor: "#d8ff70", nightAlpha: 0.95, size: 0.26, fall: -0.08, sway: 0.9, windX: 0.1, windZ: 0.05, low: 0.1, twinkle: 0.55, streak: 0 },
  desert: { alpha: 0.85, color: "#fff0c4", nightColor: "#b89a70", nightAlpha: 0.3, size: 0.3, fall: 0.05, sway: 0.5, windX: 2.4, windZ: 0.7, low: 1, twinkle: 0, streak: 1 },
  snow: { alpha: 0, color: "#ffffff", size: 0.2, fall: 0, sway: 0, windX: 0, windZ: 0, low: 0, twinkle: 0, streak: 0 },
  volcano: { alpha: 0, color: "#ffb070", size: 0.2, fall: 0, sway: 0, windX: 0, windZ: 0, low: 0, twinkle: 0, streak: 0 },
  rain: { alpha: 0.12, color: "#d0dce4", nightColor: "#90a0b0", nightAlpha: 0.08, size: 0.18, fall: 0.1, sway: 0.3, windX: 0.4, windZ: 0.1, low: 0, twinkle: 0, streak: 0 },
};

const moteCache = new Map<string, THREE.Color>();
function moteColor(zone: WeatherZone, night: boolean) {
  const m = ZONE_MOTES[zone];
  const useNight = night && !!m.nightColor;
  const key = zone + (useNight ? "N" : "D");
  let c = moteCache.get(key);
  if (!c) {
    c = new THREE.Color(useNight ? m.nightColor! : m.color);
    moteCache.set(key, c);
  }
  return c;
}

const freshMotes = (): MoteLook => ({ alpha: 0, color: [1, 1, 1], size: 0.2, fall: 0, sway: 0, windX: 0, windZ: 0, low: 0, twinkle: 0, streak: 0 });

/**
 * Blend the per-zone particle looks by the (eased) weights. Motion is averaged by weight; colour is averaged by
 * weight times visibility, so an invisible zone (snow / volcano, whose particles weatherFx already draws) never
 * drags the colour. dayK: 1 by day, 0 at night.
 */
export function blendMotes(w: WeatherWeights, dayK: number, out: MoteLook = freshMotes()): MoteLook {
  const night = dayK < 0.5;
  let sum = 0;
  let alpha = 0;
  let csum = 0;
  let r = 0, g = 0, b = 0;
  out.size = out.fall = out.sway = out.windX = out.windZ = out.low = out.twinkle = out.streak = 0;
  for (const z of WEATHER_ZONES) {
    const wz = Math.max(0, w[z]);
    if (wz <= 0) continue;
    const m = ZONE_MOTES[z];
    const a = night && m.nightAlpha !== undefined ? m.nightAlpha : m.alpha;
    sum += wz;
    alpha += wz * a;
    const c = moteColor(z, night);
    const cw = wz * a;
    r += c.r * cw;
    g += c.g * cw;
    b += c.b * cw;
    csum += cw;
    out.size += wz * m.size;
    out.fall += wz * m.fall;
    out.sway += wz * m.sway;
    out.windX += wz * m.windX;
    out.windZ += wz * m.windZ;
    out.low += wz * m.low;
    out.twinkle += wz * m.twinkle;
    out.streak += wz * m.streak;
  }
  const inv = sum > 1e-6 ? 1 / sum : 0;
  out.alpha = clamp01(alpha * inv) * clamp01(sum);
  out.color = csum > 1e-6 ? [r / csum, g / csum, b / csum] : [1, 0.95, 0.8];
  out.size = sum > 1e-6 ? out.size * inv : 0.2;
  out.fall *= inv;
  out.sway *= inv;
  out.windX *= inv;
  out.windZ *= inv;
  out.low *= inv;
  out.twinkle *= inv;
  out.streak *= inv;
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Atmosphere tint.

/** Extra tint per zone, kept light because climateGrade already tints snow, desert, forest, volcano and rain. */
export const ZONE_ATMOS: Record<WeatherZone, { day: string; night: string; amount: number }> = {
  meadow: { day: "#bfe0ff", night: "#1c2a48", amount: 0.0 },
  coast: { day: "#cfe8f6", night: "#1e2e4a", amount: 0.1 },
  forest: { day: "#8fc29a", night: "#1a2e24", amount: 0.14 },
  desert: { day: "#f0c878", night: "#3e3022", amount: 0.24 },
  snow: { day: "#d4e6f8", night: "#2a3850", amount: 0.14 },
  volcano: { day: "#d89a66", night: "#3a2018", amount: 0.06 },
  rain: { day: "#9aa6ae", night: "#242a32", amount: 0.0 },
};

const _a = new THREE.Color();
const atmosCache = new Map<string, THREE.Color>();
function atmosColor(zone: WeatherZone, night: boolean) {
  const key = zone + (night ? "N" : "D");
  let c = atmosCache.get(key);
  if (!c) {
    c = new THREE.Color(night ? ZONE_ATMOS[zone].night : ZONE_ATMOS[zone].day);
    atmosCache.set(key, c);
  }
  return c;
}

/**
 * Nudge this frame's fog and sky background toward the local zone tint. Called once a frame right after
 * climateGrade, so it uses this frame's hero position. dayK: 1 by day, 0 at night.
 */
export function weatherZoneAtmos(x: number, z: number, dt: number, dayK: number, fog: THREE.Color, bg: THREE.Color, sky?: THREE.Color) {
  const w = weatherZoneStep(x, z, dt);
  const night = dayK < 0.5;
  let amt = 0;
  _a.setRGB(0, 0, 0);
  for (const zone of WEATHER_ZONES) {
    const k = Math.max(0, w[zone]) * ZONE_ATMOS[zone].amount;
    if (k <= 0) continue;
    const c = atmosColor(zone, night);
    _a.r += c.r * k;
    _a.g += c.g * k;
    _a.b += c.b * k;
    amt += k;
  }
  if (amt <= 0.002) return 0;
  _a.setRGB(_a.r / amt, _a.g / amt, _a.b / amt);
  fog.lerp(_a, amt);
  bg.lerp(_a, amt * 0.8);
  if (sky) sky.lerp(_a, amt * 0.5 * (0.4 + 0.6 * dayK));
  return amt;
}

