/**
 * NUM-67 PAINTERLY (Kal t1297u: "make it look like the painting", numera-peak/peak-opening-v1.jpg).
 *
 * The painting is warm gouache: honey-gold sun, peach / dusty-rose haze instead of a cold blue one, warm brown-olive
 * shadow bounce, softer (less saturated) blue up high, rose-violet cloud shadows at sunset, and a visible paper /
 * canvas grain under everything. Two cheap parts, no new shaders and no extra render passes:
 *
 *  1. A warm grade on the Field's light colours (sun key, sky fill, ground bounce, haze, background, camera-side
 *     fill). DayNight lerps its colours toward these by painterlyWarmth(); colours are uniforms, so it costs nothing
 *     and is the same on High and Low.
 *  2. A static CSS finish over the 3D canvas (PainterlyFinish): one painted vignette + paper-grain layer. High adds a
 *     soft-light canvas weave and a warm top wash. Low / iPad keeps a single normal-blend layer (no mix-blend-mode,
 *     no CSS filter / backdrop-filter, nothing animated), so the compositor only lays one still image over the frame.
 */
export type PaintTier = "high" | "low";

/** Field colour targets and how far each light is pulled toward them at full strength. */
export const PAINT_GRADE = {
  sun: "#ffcf8e", // honey key light
  sunK: 0.45,
  sky: "#f0d4ae", // warm sky fill (hemisphere top)
  skyK: 0.3,
  gnd: "#6e5a30", // warm brown-olive bounce from the ground
  gndK: 0.4,
  haze: "#e9cdb0", // peach / dusty-rose distance haze (the far hills in the painting)
  hazeK: 0.32,
  bg: "#f2d2ac",
  bgK: 0.25,
  fill: "#efe0cc", // camera-side bounce: warm, not icy blue
  fillK: 0.35,
  /** Daytime zenith: a softer painted blue instead of the saturated #3380e2. */
  zenithDay: "#4f86d4",
  /** Evening cloud shadow: rose-violet like the painting's clouds (was a brown #a85a32). */
  cloudShadeEve: "#a8605e",
} as const;

const sm = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/**
 * 0..1 strength of the warm grade: full by day and through the golden hour, gone by night (moonlight stays cool),
 * softer in rain.
 */
export function painterlyWarmth(dusk: number, raining = false): number {
  const day = 1 - sm(0.3, 0.6, dusk);
  return Math.max(0, Math.min(1, day * (raining ? 0.4 : 1)));
}

export type PaintLayer = {
  id: "finish" | "glaze" | "weave";
  /** "normal" = plain alpha over the frame (cheapest). soft-light is High-only. */
  blend: "normal" | "soft-light";
  opacity: number;
};

/**
 * Overlay layers per tier. Low / iPad: two plain normal-blend layers (paper + vignette, and the warm glaze).
 * High adds a soft-light canvas weave. Never more than 3.
 */
export const PAINT_LAYERS: Record<PaintTier, readonly PaintLayer[]> = {
  low: [
    { id: "finish", blend: "normal", opacity: 1 },
    { id: "glaze", blend: "normal", opacity: 1 },
  ],
  high: [
    { id: "finish", blend: "normal", opacity: 1 },
    { id: "glaze", blend: "normal", opacity: 1 },
    { id: "weave", blend: "soft-light", opacity: 0.3 },
  ],
};

/**
 * The warm glaze (a thin honey wash, stronger up top like the painting's sky light) by time of day: full by day,
 * fading out through the golden hour (the sunset is already warm, a wash would only pale it), none at night or indoors. Stepped to 0.05 so the layer's
 * opacity only changes a few times per dusk (a compositor-only change).
 */
export function paintGlaze(dusk: number, glow: number, indoors: boolean): number {
  if (indoors) return 0;
  const k = painterlyWarmth(dusk) * Math.max(0, 1 - 2 * glow);
  return Math.round(k * 20) / 20;
}

/** The glaze gradient (alpha baked in; the layer's opacity scales it). */
export const GLAZE_GRADIENT = "linear-gradient(to bottom, rgba(255,178,96,0.13) 0%, rgba(255,196,124,0.08) 50%, rgba(255,200,130,0.05) 100%)";

/** Vignette (warm umber at the corners, clear in the middle) and grain strength per tier; dungeons get a lighter touch. */
export function paintFinishParams(tier: PaintTier, dungeon: boolean) {
  const k = dungeon ? 0.55 : 1;
  return {
    vignette: (tier === "high" ? 0.26 : 0.2) * k,
    vignetteClear: 58, // % of the radius that stays untouched
    grain: (tier === "high" ? 0.05 : 0.06) * k, // alpha of the paper specks in the normal-blend layer
    tile: 160, // px, grain tile size (one small texture, generated once)
  };
}

/** Disabled by ?nopaint (QA / comparisons). */
export function painterlyOn(search: string): boolean {
  return !new URLSearchParams(search).has("nopaint");
}

/** Deterministic tiny RNG for the grain tiles (same paper every load). */
export function paintRng(seed = 67) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}
