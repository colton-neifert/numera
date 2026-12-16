/**
 * Run 456 CLIP_MUSIC (Payton t1383u, t1390u): recorded music beds and the outdoor wind, played with Web Audio from mp3 clips
 * made with ElevenLabs for Numeria. The exploring score stays off (NO_MUSIC in music.ts); only these play:
 *   shop    music-shop    loops while you are inside a shop, fades out when you leave
 *   battle  music-battle  fades in when an enemy is aggro'd / near, fades out a few seconds after the fight
 *   boss    music-boss    bosses only
 *   title   title-song    the start screen: plays once, ~5 s of silence, again from the start; fades out when the game starts
 *   wind    wind-1..3     three soft 8 s wind loops, crossfaded in random order outdoors, faded down indoors
 * The audio context, the clip loader and the mixer values come from audio.ts (setClipMusicHost); the only import is the pure
 * scheduler ambienceSched.ts (which has no imports itself).
 * Nothing here makes a sound if a clip fails to load.
 *
 * Run 503 WIND_PIANO (Kal t1423u): while no battle / boss / shop music plays, the outdoor wind slowly swells and fades
 * (sometimes nearly quiet) instead of holding one level, and every 1.5-4 minutes a soft piano moment plays
 * (piano-moment-1..3: two chords played twice, then a gentle tag of single notes), ducking the wind a little. When music
 * starts the piano stops and the wind fades down; both come back after the music ends. Piano clips load on first use.
 */
import { nextGust, nextPianoDelay, pickPiano, pianoAllowed, windFactor, type AmbState } from "./ambienceSched";
type Host = { ctx: () => AudioContext | null; load: (name: string) => Promise<AudioBuffer | null>; music: () => number; amb: () => number };
let host: Host | null = null;
let muted = false;
export function setClipMusicHost(h: Host) {
  host = h;
}

export type ClipBed = "shop" | "battle" | "boss";
/** len = exact loop length in seconds of the file (the mp3 may carry encoder padding after it). */
const BEDS: Record<ClipBed, { file: string; len: number; vol: number; fadeIn: number; fadeOut: number }> = {
  shop: { file: "music-shop", len: 38.789, vol: 0.62, fadeIn: 1.2, fadeOut: 1.6 },
  battle: { file: "music-battle", len: 21.337, vol: 0.55, fadeIn: 2.2, fadeOut: 2.6 },
  boss: { file: "music-boss", len: 39.857, vol: 0.66, fadeIn: 1.0, fadeOut: 2.2 },
};
const BATTLE_HOLD_MS = 3500;

type Voice = { src: AudioBufferSourceNode | null; g: GainNode | null; dead: boolean; out?: number };

function fade(v: Voice, sec: number) {
  v.dead = true;
  const a = host?.ctx();
  if (!a || !v.g || !v.src) return;
  const s = v.src;
  const g = v.g;
  try {
    g.gain.cancelScheduledValues(a.currentTime);
    g.gain.setValueAtTime(g.gain.value, a.currentTime);
    g.gain.linearRampToValueAtTime(0, a.currentTime + sec);
  } catch {
    /* ignore */
  }
  window.setTimeout(() => {
    try {
      s.stop();
    } catch {
      /* ended */
    }
  }, sec * 1000 + 80);
}

let bedVoice: Voice | null = null;
let bedWant: ClipBed | null = null;
let bedOnChange: (() => void) | null = null;
let lastCombatAt = -1e9;

function setBed(b: ClipBed | null) {
  if (muted) b = null;
  if (b === bedWant) return;
  bedWant = b;
  bedOnChange?.();
  if (bedVoice) {
    fade(bedVoice, bedVoice.out ?? 1.5);
    bedVoice = null;
  }
  if (!b || !host) return;
  const a = host.ctx();
  if (!a) return;
  const spec = BEDS[b];
  const v: Voice = { src: null, g: null, dead: false, out: spec.fadeOut };
  bedVoice = v;
  void host.load(spec.file).then((buf) => {
    if (!buf || v.dead || muted) return;
    const src = a.createBufferSource();
    const g = a.createGain();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = Math.min(spec.len, buf.duration);
    const vol = spec.vol * Math.max(0, host?.music() ?? 1);
    g.gain.setValueAtTime(0, a.currentTime);
    g.gain.linearRampToValueAtTime(vol, a.currentTime + spec.fadeIn);
    src.connect(g).connect(a.destination);
    v.src = src;
    v.g = g;
    src.start();
  });
}

/** Called with every scene update (music.ts setScene). shop = inside a shop; combat = enemies near (0..1); boss = a boss fight. */
export function clipMusicScene(s: { shop: boolean; combat: number; boss: boolean }) {
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (s.boss) setBed("boss");
  else if (s.combat > 0) {
    lastCombatAt = now;
    setBed("battle");
  } else if (bedWant === "battle" && now - lastCombatAt < BATTLE_HOLD_MS) {
    /* keep the battle bed a moment after the fight, no flicker */
  } else if (s.shop) setBed("shop");
  else setBed(null);
}
/** Leaving the world (title, story reel, game over): every clip bed fades out. */
export function stopClipMusic() {
  setBed(null);
}

// ---- Title screen song: once, a ~5 s silence, again from the start; fade out when the game starts. ----
const TITLE_GAP_MS = 5000;
let titleWant = false;
let titleVoice: Voice | null = null;
let titleTimer: number | null = null;
function titlePlay() {
  titleTimer = null;
  if (!titleWant || muted || !host) return;
  const a = host.ctx();
  if (!a) {
    titleTimer = window.setTimeout(titlePlay, 1000);
    return;
  }
  const v: Voice = { src: null, g: null, dead: false };
  titleVoice = v;
  void host.load("title-song").then((buf) => {
    if (!buf || v.dead || !titleWant || muted) return;
    const src = a.createBufferSource();
    const g = a.createGain();
    src.buffer = buf;
    g.gain.value = 0.8 * Math.max(0, host?.music() ?? 1);
    src.connect(g).connect(a.destination);
    v.src = src;
    v.g = g;
    src.onended = () => {
      if (v.dead || titleVoice !== v) return;
      titleVoice = null;
      if (titleWant && !muted) titleTimer = window.setTimeout(titlePlay, TITLE_GAP_MS);
    };
    src.start();
  });
}
export function startTitleSong() {
  if (titleWant) return;
  titleWant = true;
  bedOnChange?.();
  titlePlay();
}
export function stopTitleSong(fadeSec = 1.8) {
  titleWant = false;
  bedOnChange?.();
  if (titleTimer != null) {
    window.clearTimeout(titleTimer);
    titleTimer = null;
  }
  if (titleVoice) {
    fade(titleVoice, fadeSec);
    titleVoice = null;
  }
}

// ---- Outdoor wind: three 8 s loops chained in random order with 2.5 s crossfades; the level glides to 0 indoors. ----
const WIND_CLIPS = ["wind-1", "wind-2", "wind-3"];
const WIND_LEVEL = 0.5;
let windMaster: GainNode | null = null;
let windTimer: number | null = null;
let windLast = -1;
let windLevel = 0;
let windShape: GainNode | null = null;
function windNext() {
  windTimer = null;
  const a = host?.ctx();
  if (!host || !a || !windMaster) return;
  let i = Math.floor(Math.random() * WIND_CLIPS.length);
  if (i === windLast) i = (i + 1 + Math.floor(Math.random() * (WIND_CLIPS.length - 1))) % WIND_CLIPS.length;
  windLast = i;
  void host.load(WIND_CLIPS[i]!).then((buf) => {
    if (!buf || !windMaster) {
      windTimer = window.setTimeout(windNext, 5000);
      return;
    }
    const src = a.createBufferSource();
    const g = a.createGain();
    src.buffer = buf;
    const t = a.currentTime;
    const d = buf.duration;
    const xf = Math.min(2.5, d * 0.3);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + xf);
    g.gain.setValueAtTime(1, t + d - xf);
    g.gain.linearRampToValueAtTime(0, t + d);
    src.connect(g).connect(windShape ?? windMaster);
    src.onended = () => {
      try {
        g.disconnect();
      } catch {
        /* gone */
      }
    };
    src.start(t);
    windTimer = window.setTimeout(windNext, Math.max(500, (d - xf) * 1000));
  });
}
/** level 0..1: 0 indoors / in dungeons, ~1 on open ground. Called with every scene update. */
export function clipWindScene(level: number) {
  windLevel = Number.isFinite(level) ? Math.max(0, Math.min(1, level)) : 0;
  const a = host?.ctx();
  if (!host || !a) return;
  if (!windMaster) {
    if (windLevel <= 0) return;
    windMaster = a.createGain();
    windMaster.gain.value = 0;
    windMaster.connect(a.destination);
    windShape = a.createGain();
    windShape.gain.value = 1;
    windShape.connect(windMaster);
  }
  if (windTimer == null && windLevel > 0 && !muted) windNext();
  ambStart();
  const target = muted ? 0 : windLevel * WIND_LEVEL * Math.max(0, host.amb());
  windMaster.gain.setTargetAtTime(target, a.currentTime, 0.9);
}

export function setClipMuted(m: boolean) {
  muted = m;
  if (m) pianoStop(0.2);
  if (shapeTick != null) ambApply(0.3);
  if (!m && titleWant && !titleVoice && titleTimer == null) titlePlay();
  if (m) {
    setBed(null);
    stopTitleSong(0.2);
    if (windMaster && host?.ctx()) windMaster.gain.setTargetAtTime(0, host.ctx()!.currentTime, 0.1);
  }
}

// ---- Run 503 WIND_PIANO: wind swells / fades and occasional piano moments while no music plays. ----
const PIANO_CLIPS = ["piano-moment-1", "piano-moment-2", "piano-moment-3"];
const PIANO_LEVEL = 0.5;
const TICK_MS = 500;
let shapeTick: number | null = null;
let gust = 0.8;
let gustQuiet = false;
let gustNextAt = 0;
let pianoNextAt = 0;
let pianoArmed = false;
let pianoLast = 0;
let pianoVoice: Voice | null = null;
const wallNow = () => (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;

function ambState(): AmbState {
  return { outdoor: windLevel, music: bedWant !== null, title: titleWant, muted };
}
function ambApply(tc: number) {
  const a = host?.ctx();
  if (!a || !windShape) return;
  windShape.gain.setTargetAtTime(windFactor(ambState(), gust, pianoVoice !== null), a.currentTime, tc);
}
function pianoStop(fadeSec: number) {
  if (pianoVoice) {
    fade(pianoVoice, fadeSec);
    pianoVoice = null;
  }
}
function pianoPlay() {
  const a = host?.ctx();
  if (!host || !a) return;
  const i = pickPiano(Math.random, pianoLast);
  pianoLast = i;
  const v: Voice = { src: null, g: null, dead: false };
  pianoVoice = v;
  ambApply(0.8);
  void host.load(PIANO_CLIPS[i - 1]!).then((buf) => {
    if (!buf || v.dead || pianoVoice !== v || !pianoAllowed(ambState())) {
      if (pianoVoice === v) {
        pianoVoice = null;
        ambApply(1.0);
      }
      return;
    }
    const src = a.createBufferSource();
    const g = a.createGain();
    src.buffer = buf;
    g.gain.value = PIANO_LEVEL * Math.max(0, host?.music() ?? 1);
    src.connect(g).connect(a.destination);
    v.src = src;
    v.g = g;
    src.onended = () => {
      try {
        g.disconnect();
      } catch {
        /* gone */
      }
      if (pianoVoice !== v) return;
      pianoVoice = null;
      ambApply(1.5);
    };
    src.start();
  });
}
function ambTick() {
  shapeTick = null;
  const now = wallNow();
  const st = ambState();
  let gustTc = 0.6;
  if (now >= gustNextAt) {
    const g = nextGust(Math.random, gustQuiet);
    gust = g.target;
    gustQuiet = g.quiet;
    gustNextAt = now + g.nextIn;
    gustTc = Math.max(2, g.nextIn / 3); // slow, smooth swell across most of the stretch
  }
  const allowed = pianoAllowed(st);
  if (!allowed) {
    if (pianoVoice) pianoStop(st.music || st.title ? 1.0 : 0.6);
    pianoArmed = false;
  } else if (!pianoArmed) {
    pianoArmed = true;
    pianoNextAt = now + nextPianoDelay(Math.random, true);
  } else if (now >= pianoNextAt && !pianoVoice) {
    pianoPlay();
    pianoNextAt = now + nextPianoDelay(Math.random, false);
  }
  ambApply(gustTc);
  // keep ticking while there is wind; stops by itself otherwise
  if (windLevel > 0) shapeTick = window.setTimeout(ambTick, TICK_MS);
}
function ambStart() {
  if (shapeTick == null && typeof window !== "undefined") shapeTick = window.setTimeout(ambTick, TICK_MS);
}
bedOnChange = () => {
  if (!pianoAllowed(ambState()) && pianoVoice) pianoStop(1.0);
  ambApply(bedWant || titleWant ? 0.8 : 2.0);
  ambStart();
};
