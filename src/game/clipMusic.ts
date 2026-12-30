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
 *
 * Run 515 VILLAGE_FADE + ENEMY_MUSIC (NUM-77, Kal t1437u): a warm village tune (music-village, round 5 M2; Run 549 NUM-91: new piano + acoustic guitar loop, 48.0 s) follows the
 * hero's distance to the nearest village (musicMix.ts villageAmount): silent far away, fading in as he walks closer, full
 * inside the village, fading out as he leaves. NUM-149 (Kal t1919u-t1920u): new piano-only village song, 44.44 s loop.
 * Its level is set every 250 ms from the hero's position and glides with a
 * 0.45 s time constant. Boss / enemy (battle) / shop music take priority: the village tune fades out under them and comes
 * back after. The enemy music itself (round 6 R1) already faded in when enemies chase the hero and out ~3.5 s after; it
 * is unchanged, and now also checked every 250 ms so it starts as soon as an enemy notices him.
 */
import { nextGust, nextPianoDelay, pickPiano, pianoAllowed, windFactor, type AmbState } from "./ambienceSched";
import { mixTargets, newBedState, stepBed, type MixTargets } from "./musicMix";
import { VILLAGE_MUSIC, villageMusicArea, type VillageTrack } from "./villageMusic";
type Host = { ctx: () => AudioContext | null; load: (name: string) => Promise<AudioBuffer | null>; music: () => number; amb: () => number; release?: (name: string) => void };
let host: Host | null = null;
let muted = false;
export function setClipMusicHost(h: Host) {
  host = h;
}

export type AreaBed = "forest-exploring" | "mountain-pass-adventure" | "snowy-lands" | "desert-hot-lands" | "enemy-camp-sneaking";
export type ClipBed = "shop" | "battle" | "boss" | "house" | "knee" | "ash" | "special" | AreaBed;
const AREA_BEDS: AreaBed[] = ["forest-exploring", "mountain-pass-adventure", "snowy-lands", "desert-hot-lands", "enemy-camp-sneaking"];
const TIMED_VILLAGE = { "sunset-village-evening": 71.4, "night-village-lullaby": 79.4 };
/** len = exact loop length in seconds of the file (the mp3 may carry encoder padding after it). */
const BEDS: Record<ClipBed, { file: string; len: number; vol: number; fadeIn: number; fadeOut: number }> = {
  shop: { file: "indoor-shop", len: 64.0, vol: 0.5, fadeIn: 1.2, fadeOut: 1.6 },
  battle: { file: "enemy-battle-regular", len: 63.4, vol: 0.55, fadeIn: 1.4, fadeOut: 2.0 },
  boss: { file: "music-boss", len: 39.857, vol: 0.66, fadeIn: 1.0, fadeOut: 2.2 },
  house: { file: "indoor-home", len: 72.0, vol: 0.5, fadeIn: 1.1, fadeOut: 1.4 },
  ash: { file: "indoor-ash-training", len: 64.0, vol: 0.46, fadeIn: 1.1, fadeOut: 1.4 },
  special: { file: "indoor-special", len: 72.0, vol: 0.5, fadeIn: 1.1, fadeOut: 1.4 },
  "forest-exploring": { file: "forest-exploring", len: 63.4, vol: 0.46, fadeIn: 1.8, fadeOut: 1.8 },
  "mountain-pass-adventure": { file: "mountain-pass-adventure", len: 71.4, vol: 0.46, fadeIn: 1.8, fadeOut: 1.8 },
  "snowy-lands": { file: "snowy-lands", len: 71.4, vol: 0.46, fadeIn: 1.8, fadeOut: 1.8 },
  "desert-hot-lands": { file: "desert-hot-lands", len: 63.173, vol: 0.46, fadeIn: 1.8, fadeOut: 1.8 },
  "enemy-camp-sneaking": { file: "enemy-camp-sneaking", len: 63.4, vol: 0.46, fadeIn: 1.8, fadeOut: 1.8 },
  // NUM-237: knee ball tournament and pickup matches.
  knee: { file: "kneeball-tournament-phonk", len: 64.0, vol: 0.42, fadeIn: 1.2, fadeOut: 1.6 },
};

let kneeMatchMusic = false;
/** Takes priority over the world's music while the hero plays a knee ball match. */
export function setKneeMatchMusic(on: boolean) {
  if (on === kneeMatchMusic) {
    // Audio may not have been unlocked on the first frame of the match.
    if (on && !muted && !worldStopped && bedWant === "knee" && !bedVoice && host?.ctx()) {
      bedWant = null;
      applyMix();
    }
    return;
  }
  kneeMatchMusic = on;
  applyMix();
}

type Voice = { src: AudioBufferSourceNode | null; g: GainNode | null; dead: boolean; out?: number; file?: VillageTrack; timer?: number; rampUntil?: number };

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
  if (v.timer !== undefined) window.clearTimeout(v.timer);
  v.timer = window.setTimeout(() => {
    try {
      s.stop();
    } catch {
      /* ended */
    }
    villageFading.delete(v);
  }, sec * 1000 + 80);
}

function stopVillageNow(v: Voice) {
  v.dead = true;
  if (v.timer !== undefined) window.clearTimeout(v.timer);
  try {
    v.src?.stop();
    v.g?.disconnect();
  } catch {
    /* ended */
  }
  villageFading.delete(v);
}

let bedVoice: Voice | null = null;
let bedWant: ClipBed | null = null;
let bedOnChange: (() => void) | null = null;
const bedState = newBedState();
const bedFading = new Set<Voice>();

// ---- Village tunes: one selected track; a previous track remains only while crossfading or fading out. ----
const VILLAGE = { file: "music-village", len: 44.444444, vol: 0.56 };
const VILLAGE_TC = 0.45;
const VILLAGE_CROSSFADE = 1.2;
let villageVoice: Voice | null = null;
let villagePending: Voice | null = null;
const villageFading = new Set<Voice>();
let villageTrack: VillageTrack = "music-village";
let villageApplied = 0;
let villageLevel = 0;
let worldStopped = false;
let lastMix: MixTargets = { bed: null, village: 0, music: false };

function setBed(b: ClipBed | null) {
  if (muted || worldStopped) b = null;
  if (b === bedWant) return;
  bedWant = b;
  bedOnChange?.();
  if (bedVoice) {
    // At most one outgoing bed: a quick third change ends anything already fading out.
    for (const old of bedFading) stopVillageNow(old);
    bedFading.clear();
    if (bedVoice.src) {
      const old = bedVoice;
      bedFading.add(old);
      window.setTimeout(() => bedFading.delete(old), (old.out ?? 1.5) * 1000 + 80);
    }
    fade(bedVoice, bedVoice.out ?? 1.5);
    bedVoice = null;
  }
  if (!b || !host) return;
  const a = host.ctx();
  if (!a) return;
  const spec = BEDS[b];
  // Decoded songs are large; keep only the current indoor song in the cache.
  const indoorFiles = [BEDS.shop.file, BEDS.house.file, BEDS.ash.file, BEDS.special.file];
  for (const f of indoorFiles) if (f !== spec.file) host.release?.(f);
  for (const area of AREA_BEDS) if (area !== spec.file) host.release?.(area);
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
const wallMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

let indoorVariant: "ash" | "special" | null = null;
let areaBed: AreaBed | null = null;
export function clipMusicScene(s: { area?: AreaBed | null; indoorVariant?: "ash" | "special" | null; shop: boolean; house?: boolean; combat: number; boss: boolean; village?: number; villageTrack?: VillageTrack | null }) {
  worldStopped = false;
  areaBed = s.area ?? null;
  indoorVariant = s.indoorVariant ?? null;
  stepBed(bedState, { boss: s.boss, combat: s.combat > 0, shop: s.shop, house: Boolean(s.house) }, wallMs());
  if (typeof s.village === "number") {
    villageLevel = s.village;
    villageTrack = s.villageTrack ?? "music-village";
  }
  applyMix();
}

/** Run 515: the fast check (music.ts, every 250 ms) with fresh combat / village values; keeps the last shop flag. */
export function clipMusicTick(s: { area?: AreaBed | null; indoorVariant?: "ash" | "special" | null; combat: number; boss: boolean; village: number; villageTrack?: VillageTrack | null; shop?: boolean; house?: boolean }) {
  if (worldStopped) return;
  if (s.indoorVariant !== undefined) indoorVariant = s.indoorVariant;
  if (s.area !== undefined) areaBed = s.area;
  stepBed(bedState, { boss: s.boss, combat: s.combat > 0, shop: s.shop ?? bedState.bed === "shop", house: s.house ?? bedState.bed === "house" }, wallMs());
  villageLevel = s.village;
  villageTrack = s.villageTrack ?? "music-village";
  applyMix();
}

/** Leaving the world (title, story reel, game over): every clip bed fades out. */
export function stopClipMusic() {
  worldStopped = true;
  areaBed = null;
  stepBed(bedState, { boss: false, combat: false, shop: false, house: false }, wallMs() + 1e6);
  bedState.lastCombatAt = -1e9;
  applyMix();
}

function applyMix() {
  const t = kneeMatchMusic && !muted && !worldStopped
    ? { bed: "knee" as const, village: 0, music: true }
    : mixTargets({ village: villageLevel, bed: bedState.bed, muted, stopped: worldStopped });
  let chosen: ClipBed | null = t.bed === "house" && indoorVariant ? indoorVariant : t.bed;
  if (!chosen && areaBed && !muted && !worldStopped) {
    // Enemy camps take over the outskirts of a village; villages otherwise keep their own music.
    if (t.village <= 0 || areaBed === "enemy-camp-sneaking") {
      chosen = areaBed;
      t = { bed: null, village: 0, music: true };
    }
  }
  setBed(chosen);
  villageApply(t.village);
  const was = lastMix.music;
  lastMix = t;
  if (was !== t.music) bedOnChange?.();
}

function villageVolume(level: number) {
  return level * VILLAGE.vol * Math.max(0, host?.music() ?? 1);
}

function retireVillage(v: Voice, sec: number) {
  if (v.src && v.g) villageFading.add(v);
  fade(v, sec);
}

function silenceVillage(sec: number) {
  if (villagePending) {
    stopVillageNow(villagePending);
    villagePending = null;
  }
  // Night, battle, mute and cutscenes also end any voices left over from a crossfade.
  for (const v of villageFading) {
    if (sec <= 0.2) retireVillage(v, sec);
  }
  if (villageVoice) {
    const v = villageVoice;
    villageVoice = null;
    retireVillage(v, sec);
  }
}

function villageApply(level: number) {
  villageApplied = level;
  const a = host?.ctx();
  if (!host || !a) return;
  if (level <= 0) {
    silenceVillage(1.4);
    return;
  }
  const track = villageTrack;
  if (villagePending && villagePending.file !== track) {
    stopVillageNow(villagePending);
    villagePending = null;
  }
  if (villageVoice?.file === track) {
    const g = villageVoice.g;
    if (g && !(villageVoice.rampUntil !== undefined && a.currentTime < villageVoice.rampUntil)) {
      try {
        g.gain.setTargetAtTime(villageVolume(level), a.currentTime, VILLAGE_TC);
      } catch {
        /* ignore */
      }
    }
    return;
  }
  if (villagePending) return;

  // Returning to a track that is still fading away: revive it rather than starting the same song twice.
  for (const v of villageFading) {
    if (v.file === track && v.src && v.g) {
      if (v.timer !== undefined) window.clearTimeout(v.timer);
      v.timer = undefined;
      villageFading.delete(v);
      v.dead = false;
      if (villageVoice) retireVillage(villageVoice, VILLAGE_CROSSFADE);
      villageVoice = v;
      v.rampUntil = a.currentTime + VILLAGE_CROSSFADE;
      try {
        v.g.gain.cancelScheduledValues(a.currentTime);
        v.g.gain.setValueAtTime(v.g.gain.value, a.currentTime);
        v.g.gain.linearRampToValueAtTime(villageVolume(level), a.currentTime + VILLAGE_CROSSFADE);
      } catch {
        /* ignore */
      }
      return;
    }
  }

  const v: Voice = { src: null, g: null, dead: false, file: track };
  villagePending = v;
  // Keep only the requested village song in the decoded cache; active voices retain their own buffers until stopped.
  for (const area of VILLAGE_MUSIC) if (area.file !== track) host.release?.(area.file);
  for (const f of Object.keys(TIMED_VILLAGE)) if (f !== track) host.release?.(f);
  void host.load(track).then((buf) => {
    if (v.dead || villagePending !== v) return;
    villagePending = null;
    if (!buf || muted || worldStopped || villageApplied <= 0 || villageTrack !== track) return;
    // At most two village voices, and only for the short crossfade between them.
    const fading = [...villageFading];
    const previous = villageVoice ?? fading.pop() ?? null;
    for (const old of fading) stopVillageNow(old);
    if (villageVoice) retireVillage(villageVoice, VILLAGE_CROSSFADE);
    villageVoice = v;
    const spec: { len: number } = track === "sunset-village-evening" || track === "night-village-lullaby"
      ? { len: TIMED_VILLAGE[track] }
      : villageMusicArea(track);
    const src = a.createBufferSource();
    const g = a.createGain();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = 0;
    src.loopEnd = Math.min(spec.len, buf.duration);
    // start from silence and fade in
    g.gain.setValueAtTime(0, a.currentTime);
    const want = villageVolume(villageApplied);
    if (previous) {
      v.rampUntil = a.currentTime + VILLAGE_CROSSFADE;
      g.gain.linearRampToValueAtTime(want, a.currentTime + VILLAGE_CROSSFADE);
    } else g.gain.setTargetAtTime(want, a.currentTime, VILLAGE_TC);
    src.connect(g).connect(a.destination);
    v.src = src;
    v.g = g;
    src.start();
  }, () => {
    if (villagePending === v) villagePending = null;
    v.dead = true;
  });
}

/** DEV probes / tests: what the mixer wants right now. */
export function clipMusicState() {
  return { bed: bedWant, village: lastMix.village, music: lastMix.music, stopped: worldStopped, villageTrack: villageVoice?.file ?? null };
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
  if (!m && kneeMatchMusic) applyMix();
  if (m) {
    setBed(null);
    silenceVillage(0.2);
    lastMix = { ...lastMix, village: 0, music: false };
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
  return { outdoor: windLevel, music: bedWant !== null || lastMix.village > 0, title: titleWant, muted };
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
  ambApply(bedWant || lastMix.village > 0 || titleWant ? 0.8 : 2.0);
  ambStart();
};
