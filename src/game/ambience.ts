
import { loadClip, playClip } from "./audio";

/**
 * Run 457 AMBIENCE (Payton t1404u "add all"): recorded ambience loops and animal calls from round 13, driven by the same scene
 * amounts music.ts already computes (night, water, waterfall, fire, village, indoor) plus live.raining.
 *   rain loop while it rains outdoors; birds by day outdoors (replaces the old synthesized birdsong); crickets at night outdoors;
 *   campfire crackle near a fire; wind chimes near the village; river near water; waterfall near a waterfall;
 *   rooster at sunrise; wolf howl now and then at night; chickens near chickens.
 * NUM-121: night crickets are a real field recording (public/game/sfx/amb-crickets.mp3). Loops crossfade their own ends; everything fades down indoors. Silent if a clip fails to load. No imports beyond audio.ts.
 */
import { gameClock, live } from "./world3d/live";
import { birdSongAmt, cricketAmt } from "./nightCritters";

type Loop = { name: string; src: AudioBufferSourceNode | null; g: GainNode; target: number; started: boolean };
let ctxFn: (() => AudioContext | null) | null = null;
let ambFn: () => number = () => 1;
export function setAmbienceHost(ctx: () => AudioContext | null, amb: () => number) {
  ctxFn = ctx;
  ambFn = amb;
}
const loops = new Map<string, Loop>();
let muted = false;
let lastNight = -1;
let roosterDone = false;
let nextWolf = 0;
let nextChick = 0;
let nextBirds = 0;
let nextWindGust = 0;

function loopOf(name: string): Loop | null {
  const a = ctxFn?.();
  if (!a) return null;
  let l = loops.get(name);
  if (!l) {
    const g = a.createGain();
    g.gain.value = 0;
    g.connect(a.destination);
    l = { name, src: null, g, target: 0, started: false };
    loops.set(name, l);
  }
  return l;
}
function setLoop(name: string, level: number) {
  const l = loopOf(name);
  const a = ctxFn?.();
  if (!l || !a) return;
  l.target = Math.max(0, level) * Math.max(0, ambFn());
  if (l.target > 0.001 && !l.started) {
    l.started = true;
    void loadClip(name).then((buf) => {
      if (!buf || !l) return;
      const src = a.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      // crossfade-free: the clips are generated as seamless loops
      src.connect(l.g);
      src.start();
      l.src = src;
    });
  }
  l.g.gain.setTargetAtTime(muted ? 0 : l.target, a.currentTime, 1.2);
}
function shot(name: string, vol: number) {
  if (muted) return;
  try {
    playClip(name, vol * Math.max(0, ambFn()));
  } catch {
    /* silence */
  }
}

export type AmbScene = { night: number; water: number; fall: number; fire: number; village: number; indoor: boolean; bed: string };

export function ambienceScene(s: AmbScene) {
  const a = ctxFn?.();
  if (!a) return;
  const now = performance.now() / 1000;
  const outdoor = !s.indoor && !live.house && s.bed !== "none" && s.bed !== "title" && s.bed !== "files";
  const night = Math.max(0, Math.min(1, s.night));
  // NUM-121 (Kal: "At night, there should be crickets"): s.night is the dusk amount (live.dusk). Daytime birdsong fades
  // fully out over dusk 0.25..0.6; the night crickets fade in over dusk 0.35..0.7 and back out at dawn.
  const day = birdSongAmt(night);
  const deep = cricketAmt(night);
  const raining = Boolean(live.raining);
  setLoop("amb-rain", outdoor && raining ? 0.55 : 0);
  const hour = gameClock().t;
  const morning = hour >= 5.5 && hour < 12;
  // NUM-237: morning bird calls replace the old bird bed until noon; the new cricket loop plays at night.
  setLoop("amb-birds", outdoor && !raining && !morning && !live.cave ? 0.42 * day : 0);
  setLoop("crickets-night-loop", outdoor && !live.cave ? 0.4 * deep : 0);
  const quiet = live.paused || Boolean(live.story);
  if (outdoor && !live.cave && !raining && morning && day > 0.3 && !quiet) {
    if (now >= nextBirds) {
      nextBirds = now + 9 + Math.random() * 9;
      shot("birds-morning", 0.42 * day);
    }
  }
  if (outdoor && !live.cave && s.bed !== "dungeon" && !quiet) {
    if (nextWindGust === 0) nextWindGust = now + 12 + Math.random() * 12;
    else if (now >= nextWindGust) {
      nextWindGust = now + 20 + Math.random() * 25;
      shot("wind-gust", 0.32);
    }
  }
  setLoop("amb-campfire", outdoor && Math.min(1, s.fire) > 0.05 ? 0.55 * Math.min(1, s.fire) : 0);
  setLoop("amb-chimes", outdoor && !raining ? 0.32 * Math.min(1, s.village) * (1 - 0.5 * night) : 0);
  setLoop("amb-waterfall", outdoor ? 0.6 * Math.min(1, s.fall) : 0);
  setLoop("amb-river", outdoor ? 0.4 * Math.min(1, s.water) * (1 - Math.min(1, s.fall)) : 0);

  // Rooster once at sunrise (night falling through ~0.25), wolf calls at night, chickens near chickens by day.
  if (outdoor && lastNight >= 0) {
    if (lastNight > 0.25 && night <= 0.25 && !roosterDone) {
      roosterDone = true;
      shot("rooster-sunrise", 0.7);
    }
    if (night > 0.6) roosterDone = false;
  }
  lastNight = night;
  if (outdoor && deep > 0.5 && !raining) {
    if (nextWolf === 0) nextWolf = now + 25 + Math.random() * 30;
    if (now >= nextWolf) {
      nextWolf = now + 40 + Math.random() * 50;
      shot("wolf-howl", 0.45);
    }
  }
  if (outdoor && day > 0.3) {
    let near = false;
    for (const id in live.chickens) {
      const c = live.chickens[id]!;
      if (Math.hypot(c.x - live.x, c.z - live.z) < chickenHearR(s.village)) {
        near = true;
        break;
      }
    }
    if (near) {
      if (nextChick === 0) nextChick = now + 2;
      if (now >= nextChick) {
        nextChick = now + chickenCluckGap(s.village, Math.random());
        shot("chickens", 0.55);
      }
    }
  }
  // Swimming strokes are played by HeroActionAudio, which checks movement every frame.
}

export function setAmbienceMuted(m: boolean) {
  muted = m;
  const a = ctxFn?.();
  if (m && a) for (const l of loops.values()) l.g.gain.setTargetAtTime(0, a.currentTime, 0.2);
}

// ---- Villager reactions when the hero swings at / scares a villager: 2 mumbly clips per voice type, random, with a cooldown. ----
const REACT: Record<string, [string, string]> = {
  kid: ["villager-react-kid-1", "villager-react-kid-2"],
  man: ["villager-react-man-1", "villager-react-man-2"],
  woman: ["villager-react-woman-1", "villager-react-woman-2"],
};
const reactLast: Record<string, number> = { kid: -1, man: -1, woman: -1 };
let reactAt = -1e9;
export function villagerReact(type: "kid" | "man" | "woman", vol = 0.75) {
  const now = performance.now();
  if (now - reactAt < 1400) return; // cooldown so it doesn't spam
  reactAt = now;
  const pair = REACT[type]!;
  let i = Math.random() < 0.5 ? 0 : 1;
  if (i === reactLast[type]) i = 1 - i;
  reactLast[type] = i;
  try {
    playClip(pair[i]!, vol);
  } catch {
    /* silence */
  }
}

/** Run 554A (NUM-95): village hens are heard across the village (16 m in the wild, up to 40 m in a village). */
export function chickenHearR(village: number): number {
  const v = Math.max(0, Math.min(1, Number.isFinite(village) ? village : 0));
  return 16 + 24 * v;
}
/** Run 554A: livelier clucks inside a village (4-9 s) than outside (7-16 s). */
export function chickenCluckGap(village: number, rnd: number): number {
  const r = Math.max(0, Math.min(1, rnd));
  return village > 0.3 ? 4 + r * 5 : 7 + r * 9;
}
