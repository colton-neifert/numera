/**
 * NUM-56 STORYBOOK CINES (Kal): pure rules for storybook story cutscenes, cutscene voices and the earthquake beat.
 * No runtime imports (type-only), so node tests read it directly. StoryCine.tsx runs these each frame and
 * StoryOverlay.tsx / StoryPlates.tsx draw the plates.
 *
 * 1. Storybook plates: a shot with "book" shows a drawn, illustrated storybook plate (original painterly SVG art) over the
 *    whole screen while the villager tells the story. The plate fades in from the 3D scene, consecutive plates crossfade
 *    into each other, and the first shot after the last plate dissolves the page back into the live 3D scene
 *    ("what actually happened"), with a slow push on each plate.
 * 2. Earthquake: a shot with "quake" (0..1) shakes the camera; the first quake shot starts the earthquake: rumble SFX,
 *    strong controller rumble, rocks tumble from the sky around the hero, bounce, crash and roll away from him.
 * 3. Voices: every spoken line gets its real spoken dialogue clip (NUM-112, no gibberish/babble); hero gasps only if a quake shot has no spoken line.
 * 4. Music: a soft piano moment under the storybook, a tense orchestral bed under the quake, faded out after.
 */
import type { Shot } from "./storyCines";

export const PLATE_IDS = ["orchardGold", "orchardGlow", "orchardGrey", "mineRoad", "mineShake", "mineGlow"] as const;
export type PlateId = (typeof PLATE_IDS)[number];
/** Plates that are safe for pictures to Kal (no late-story spoilers). All of them are, but keep the list honest. */
export const PLATE_EARLY: readonly PlateId[] = ["orchardGold", "orchardGlow", "orchardGrey", "mineRoad", "mineShake", "mineGlow"];

/** Seconds the storybook takes to fade in over the 3D scene. */
export const BOOK_IN_S = 0.7;
/** Seconds one plate takes to crossfade into the next. */
export const BOOK_XFADE_S = 1.0;
/** Seconds the last plate takes to dissolve back into the live 3D scene. */
export const BOOK_OUT_S = 1.4;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (u: number) => {
  const k = clamp01(u);
  return k * k * (3 - 2 * k);
};

export type BookView = {
  /** The plate underneath (the one fading out during a crossfade, or the only one). */
  a: PlateId | null;
  /** The plate fading in on top (crossfade), or null. */
  b: PlateId | null;
  /** 0..1 weight of b over a. */
  mix: number;
  /** 0..1 how much of the screen is the storybook (1 = full page, 0 = live 3D). */
  k: number;
  /** 0..1 slow push across the plate on top (Ken Burns). */
  push: number;
  /** true while the page dissolves back into the 3D scene. */
  out: boolean;
};
export const NO_BOOK: BookView = { a: null, b: null, mix: 0, k: 0, push: 0, out: false };

/** What the storybook layer shows for shot index at tIn seconds into it (dur = that shot's length). */
export function bookView(shots: readonly Shot[], index: number, tIn: number, dur = 4): BookView {
  const s = shots[index];
  if (!s) return NO_BOOK;
  const prev = index > 0 ? shots[index - 1] : undefined;
  if (s.book) {
    const push = clamp01(tIn / Math.max(0.5, dur));
    if (prev?.book && prev.book !== s.book) {
      const mix = smooth(tIn / BOOK_XFADE_S);
      return { a: prev.book, b: s.book, mix, k: 1, push, out: false };
    }
    const k = prev?.book ? 1 : smooth(tIn / BOOK_IN_S);
    return { a: s.book, b: null, mix: 0, k, push, out: false };
  }
  if (prev?.book) {
    const u = tIn / BOOK_OUT_S;
    if (u >= 1) return NO_BOOK;
    return { a: prev.book, b: null, mix: 0, k: 1 - smooth(u), push: 1 + smooth(u) * 0.6, out: true };
  }
  return NO_BOOK;
}

/** Does this cutscene use storybook plates? */
export const hasBook = (shots: readonly Shot[]) => shots.some((s) => Boolean(s.book));

// ---------------------------------------------------------------------------------------------------- earthquake
/** The earthquake starts at this shot (it shakes and the one before did not). */
export const quakeStarts = (shots: readonly Shot[], index: number) =>
  (shots[index]?.quake ?? 0) > 0 && !((shots[index - 1]?.quake ?? 0) > 0);
/** The earthquake just ended at this shot (it is calm and the one before shook). */
export const quakeEnds = (shots: readonly Shot[], index: number) =>
  !((shots[index]?.quake ?? 0) > 0) && (shots[index - 1]?.quake ?? 0) > 0;

/** 0..1 camera shake right now: ramps up fast when a quake hits, glides between shots, eases out when it ends. */
export function quakeAmp(shots: readonly Shot[], index: number, tIn: number): number {
  const q = shots[index]?.quake ?? 0;
  const p = shots[index - 1]?.quake ?? 0;
  if (q <= 0 && p <= 0) return 0;
  if (q > 0 && p <= 0) return q * smooth(tIn / 0.25); // the hit: snaps in
  const u = smooth(tIn / (q <= 0 ? 1.2 : 0.8));
  return p + (q - p) * u;
}

/** Camera shake offset (metres) at time t for amplitude amp: a few mixed sines, no randomness (stable per frame). */
export function quakeShake(t: number, amp: number) {
  const a = amp * 0.11;
  return {
    x: (Math.sin(t * 31.0) + Math.sin(t * 17.3 + 1.1) * 0.6) * a,
    y: (Math.sin(t * 27.7 + 0.4) + Math.sin(t * 13.1) * 0.5) * a * 0.8,
    z: (Math.sin(t * 23.9 + 2.0) + Math.sin(t * 19.7 + 0.7) * 0.6) * a,
  };
}

export const QUAKE_ROCKS = 9;
export const ROCK_G = 18;
export type RockSeed = { ang: number; dist: number; h: number; delay: number; size: number; spin: number };
/** Where the rocks fall, around the hero: a ring 2.6..6 m out, dropped from 7..11 m, staggered over ~1.3 s. */
export function quakeRockSeeds(n = QUAKE_ROCKS): RockSeed[] {
  const out: RockSeed[] = [];
  for (let i = 0; i < n; i++) {
    const f = (i * 0.618034) % 1;
    out.push({
      ang: (i / n) * Math.PI * 2 + f * 0.6,
      dist: 2.6 + ((i * 7) % 5) * 0.85,
      h: 7 + ((i * 3) % 5),
      delay: ((i * 5) % n) / n * 1.3,
      size: 0.22 + ((i * 11) % 7) * 0.045,
      spin: 2 + ((i * 13) % 5),
    });
  }
  return out;
}

export type Rock = {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  rx: number; rz: number;
  size: number;
  /** Seconds left before it starts to fall (it is hidden until then). */
  wait: number;
  bounces: number;
  /** Has it come to rest. */
  rest: boolean;
  on: boolean;
};

/** A rock above its landing spot around (hx, hz), with a push outward so it rolls AWAY from the hero, never onto him. */
export function spawnRock(seed: RockSeed, hx: number, hz: number, groundY: number): Rock {
  const dx = Math.sin(seed.ang), dz = Math.cos(seed.ang);
  const roll = 1.6 + seed.spin * 0.35;
  return {
    x: hx + dx * seed.dist, y: groundY + seed.h, z: hz + dz * seed.dist,
    vx: dx * roll * 0.35, vy: -2, vz: dz * roll * 0.35,
    rx: 0, rz: 0, size: seed.size, wait: seed.delay, bounces: 0, rest: false, on: true,
  };
}

/** One physics step. Returns "hit" on a hard landing (for the crash SFX, rumble and dust), "roll" when it starts rolling. */
export function rockStep(r: Rock, dt: number, groundY: number): "" | "hit" | "roll" {
  if (!r.on || r.rest) return "";
  if (r.wait > 0) {
    r.wait -= dt;
    return "";
  }
  let ev: "" | "hit" | "roll" = "";
  r.vy -= ROCK_G * dt;
  r.x += r.vx * dt;
  r.y += r.vy * dt;
  r.z += r.vz * dt;
  const floor = groundY + r.size;
  if (r.y <= floor) {
    r.y = floor;
    if (r.vy < -3) {
      ev = r.bounces === 0 ? "hit" : r.bounces === 1 ? "roll" : "";
      r.vy = -r.vy * 0.32;
      r.bounces++;
      // A hard landing kicks it outward a little more (keeps rolling away).
      r.vx *= 1.6;
      r.vz *= 1.6;
    } else {
      r.vy = 0;
      const fr = Math.exp(-dt * 0.9);
      r.vx *= fr;
      r.vz *= fr;
      if (Math.hypot(r.vx, r.vz) < 0.08) {
        r.rest = true;
        r.vx = 0;
        r.vz = 0;
      }
    }
  }
  // Rolling: turn by distance / radius.
  r.rx += (r.vz * dt) / Math.max(0.1, r.size);
  r.rz -= (r.vx * dt) / Math.max(0.1, r.size);
  return ev;
}

// ---------------------------------------------------------------------------------------------------- voices + music
/** The hero speaker tag (storyCines HERO). */
export const HERO_WHO = "{name}";
/** NUM-112: legacy babble table emptied — cutscenes now use real spoken dialogue clips in cutsceneVoices.ts. */
export const CINE_VOICE: Record<string, readonly string[]> = {};
export const CINE_VOICE_RATE: Record<string, number> = {};
/** The scared hero gasps on a wordless quake shot. */
export const HERO_GASP = "hero-gasp";

export type VoiceCtx = { cineId: string; index: number; gender?: "boy" | "girl"; age?: "young" | "teen" };

/** Which real spoken clip to play when this shot's line starts (NUM-112: never returns gibberish/babble). */
export function voiceFor(s: Shot, _r = 0, ctx?: VoiceCtx): { clip: string; rate: number } | null {
  if (!ctx) {
    if (!s.say && s.who === HERO_WHO && (s.expr === "scared" || s.expr === "surprised") && (s.quake ?? 0) > 0) return { clip: HERO_GASP, rate: 1 };
    if (s.who === HERO_WHO) return null;
    return null;
  }
  if (s.say && s.say.trim()) {
    const g = ctx.gender === "girl" ? "girl" : "boy";
    const clip = s.who === HERO_WHO ? `cutscenes/${ctx.cineId}-${ctx.index}-${g}` : `cutscenes/${ctx.cineId}-${ctx.index}`;
    const rate = s.who === HERO_WHO && ctx.age === "teen" ? (g === "girl" ? 0.95 : 0.9) : 1;
    return { clip, rate };
  }
  if (s.who === HERO_WHO && (s.expr === "scared" || s.expr === "surprised") && (s.quake ?? 0) > 0) return { clip: HERO_GASP, rate: 1 };
  return null;
}

export const QUAKE_SFX = { rumble: "quake-rumble", fall: "rocks-fall", roll: "rock-roll", hit: "hit-rock" } as const;
export const BOOK_MUSIC = ["piano-moment-1", "piano-moment-2", "piano-moment-3"] as const;
export const TENSE_MUSIC = "music-battle";
/** NUM-136: soft looping bed for story cutscenes (storybook piano, quieter and warmer). */
export const CUTSCENE_BED = "cutscene-bed";
export type MusicCue = "book" | "bookEnd" | "tense" | "tenseEnd" | null;
/** What the music should do as this shot starts. */
export function musicCue(shots: readonly Shot[], index: number): MusicCue {
  const s = shots[index];
  if (!s) return null;
  const prev = shots[index - 1];
  if (quakeStarts(shots, index)) return "tense";
  if (quakeEnds(shots, index)) return "tenseEnd";
  if (s.book && !prev?.book) return "book";
  if (!s.book && prev?.book) return "bookEnd";
  return null;
}
