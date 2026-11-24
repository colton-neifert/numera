/**
 * Graphics quality tiers. Other systems should read qualitySettings() / getQuality()
 * (or live.quality) for draw distance, shadow size, MSAA, pixel ratio, and grass/foliage
 * density hooks. This module only sets the plumbing; it does not restyle grass, water,
 * sky, trees, or lights.
 *
 * Override: ?quality=high|low (also ?gfx= for older links) or the Settings toggle
 * (localStorage numera.quality). iPad / coarse-touch stays on the safe low tier unless
 * the player forces High.
 */
export type Quality = "high" | "low";
export type QualityChoice = Quality | "auto";

export type QualitySettings = {
  level: Quality;
  /** Camera far plane (m). Low keeps the current 2600. */
  drawDistance: number;
  shadowMapSize: number;
  antialias: boolean;
  /** Requested MSAA sample count (0 = off). The canvas antialias flag is what actually enables it. */
  msaa: number;
  pixelRatio: number;
  /** 0..1 hook for grass density. Other code reads this; this module does not draw grass. */
  grassDensity: number;
  /** Multiplier hook for foliage / tree density. Other code reads this. */
  foliageDensity: number;
};

export type QualityEnv = {
  search?: string;
  storageGet?: (key: string) => string | null;
  storageSet?: (key: string, value: string) => void;
  maxTouchPoints?: number;
  coarsePointer?: boolean;
  userAgent?: string;
  renderer?: string;
  devicePixelRatio?: number;
  desktop?: boolean;
};

const SOFT =
  /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render|virgl|microsoft basic|gdi generic|vmware|virtio|angle \(google|cpu raster/i;
const REAL =
  /nvidia|geforce|quadro|rtx |gtx |radeon|amd |rx \d|intel|iris|uhd graphics|hd graphics|arc |apple|metal|adreno|mali|powervr|apple m\d/i;

const STORE_KEY = "numera.quality";
const LEGACY_KEY = "numera.gfx";

let cached: Quality | null = null;
let choice: QualityChoice | null = null;
let autoDropped = false;
const listeners = new Set<(q: Quality, s: QualitySettings) => void>();

export function settingsFor(level: Quality, env: QualityEnv = {}): QualitySettings {
  if (level === "low") {
    return {
      level: "low",
      drawDistance: 2600,
      shadowMapSize: 512,
      antialias: false,
      msaa: 0,
      pixelRatio: 0.5,
      grassDensity: 0.55,
      foliageDensity: 1,
    };
  }
  const dpr = env.devicePixelRatio ?? (typeof window !== "undefined" ? window.devicePixelRatio : 2);
  return {
    level: "high",
    drawDistance: 4200,
    shadowMapSize: 2048,
    antialias: true,
    msaa: 4,
    pixelRatio: Math.min(2, Math.max(1, dpr || 2)),
    grassDensity: 1,
    foliageDensity: 1.6,
  };
}

/** iPad / phones / coarse-touch tablets stay on the safe tier for Auto. */
export function isTouchSafeDevice(env: QualityEnv = {}): boolean {
  const touch = env.maxTouchPoints ?? (typeof navigator !== "undefined" ? navigator.maxTouchPoints : 0);
  const coarse =
    env.coarsePointer ??
    (typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches);
  const ua = env.userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "");
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // A MacBook can report maxTouchPoints for the trackpad; require coarse pointer too.
  if (touch > 1 && coarse) return true;
  return false;
}

export function readQualityOverride(env: QualityEnv = {}): Quality | null {
  const search = env.search ?? (typeof window !== "undefined" ? window.location.search : "");
  try {
    const q = new URLSearchParams(search);
    const raw = q.get("quality") ?? q.get("gfx");
    if (raw === "high" || raw === "low") return raw;
  } catch {
    /* ignore */
  }
  const get =
    env.storageGet ??
    ((key: string) => {
      try {
        return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
      } catch {
        return null;
      }
    });
  const stored = get(STORE_KEY) ?? get(LEGACY_KEY);
  if (stored === "high" || stored === "low") return stored;
  return null;
}

export function detectQuality(env: QualityEnv = {}): Quality {
  const forced = readQualityOverride(env);
  if (forced) return forced;
  if (isTouchSafeDevice(env)) return "low";
  const renderer = (env.renderer ?? "").toLowerCase();
  if (renderer) {
    if (SOFT.test(renderer)) return "low";
    if (REAL.test(renderer)) return "high";
  }
  // Desktop with no renderer string yet: tentatively high (confirmed once the GL context exists).
  if (env.desktop === true) return "high";
  if (env.desktop === false) return "low";
  if (typeof window !== "undefined") {
    const coarse = window.matchMedia?.("(pointer: coarse)")?.matches;
    const touch = typeof navigator !== "undefined" ? navigator.maxTouchPoints : 0;
    if (!coarse && touch <= 1) return "high";
  }
  return "low";
}

export function getQuality(): Quality {
  if (cached) return cached;
  cached = detectQuality();
  syncLive(cached);
  return cached;
}

export function qualitySettings(): QualitySettings {
  return settingsFor(getQuality());
}

export function getQualityChoice(): QualityChoice {
  if (choice) return choice;
  const env: QualityEnv = {};
  const forced = readQualityOverride(env);
  choice = forced ?? "auto";
  return choice;
}

export function wasAutoDropped(): boolean {
  return autoDropped;
}

export function setQuality(next: QualityChoice, persist = true) {
  choice = next;
  autoDropped = false;
  if (persist && typeof window !== "undefined") {
    try {
      if (next === "auto") {
        window.localStorage.removeItem(STORE_KEY);
        window.localStorage.removeItem(LEGACY_KEY);
      } else {
        window.localStorage.setItem(STORE_KEY, next);
      }
    } catch {
      /* ignore */
    }
  }
  const q = next === "auto" ? detectQuality({ renderer: lastRenderer }) : next;
  applyQuality(q);
}

let lastRenderer = "";

export function confirmQualityFromRenderer(renderer: string): Quality {
  lastRenderer = renderer;
  const env: QualityEnv = { renderer };
  const forced = readQualityOverride(env);
  if (forced) {
    applyQuality(forced);
    return forced;
  }
  if (getQualityChoice() !== "auto") {
    const q = getQuality();
    applyQuality(q);
    return q;
  }
  // A session auto-drop (FPS probe) must not be undone by the next renderer confirm.
  if (autoDropped) return getQuality();
  const q = detectQuality(env);
  applyQuality(q);
  return q;
}

export function applyQuality(q: Quality) {
  const prev = cached;
  cached = q;
  syncLive(q);
  if (prev !== q) {
    const s = settingsFor(q);
    for (const fn of listeners) fn(q, s);
  }
}

let liveSink: ((q: Quality) => void) | null = null;

/** Wire this once (WorldCanvas / boot) so live.quality stays in sync without a hard import. */
export function bindQualityLive(fn: (q: Quality) => void) {
  liveSink = fn;
  fn(getQuality());
}

function syncLive(q: Quality) {
  liveSink?.(q);
}

export function subscribeQuality(fn: (q: Quality, s: QualitySettings) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Quick FPS probe for Auto High: if the average stays under 28 for ~2.5 s, drop to Low
 * for this session (not written to Settings). A manual High is never dropped.
 */
export function noteFpsSample(fps: number): Quality | null {
  if (getQualityChoice() !== "auto") return null;
  if (getQuality() !== "high") return null;
  return fpsProbe.sample(fps);
}

const fpsProbe = {
  n: 0,
  sum: 0,
  started: 0,
  slow: 0,
  sample(fps: number): Quality | null {
    if (fps <= 0 || !Number.isFinite(fps)) return null;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    // Look pass 3f: the first ~12 s are loading and shader compiles; never judge the GPU on them (this dropped a
    // MacBook to the iPad tier for the whole session).
    if (now < 12000) return null;
    if (!this.started) this.started = now;
    this.n++;
    this.sum += fps;
    if (now - this.started < 2500 || this.n < 20) return null;
    const avg = this.sum / this.n;
    this.n = 0;
    this.sum = 0;
    this.started = now;
    if (avg < 28) this.slow++;
    else this.slow = 0;
    // two slow windows in a row (~5 s), not one
    if (this.slow >= 2) {
      autoDropped = true;
      applyQuality("low");
      return "low";
    }
    return null;
  },
  reset() {
    this.slow = 0;
    this.n = 0;
    this.sum = 0;
    this.started = 0;
  },
};

export function resetQualityCache() {
  cached = null;
  choice = null;
  autoDropped = false;
  lastRenderer = "";
  fpsProbe.reset();
}
