import { replayOcarinaSong, sfx, stopOcarina, stopHarp, setMusicDuck } from "./audio";
import { playerMaxHp } from "./content";
import { useGame } from "./store";
import { live } from "./world3d/live";
import { CLOCK_WOOD } from "./world3d/field";
import { TEMPLE_GATES, noFieldArch } from "./world3d/village";
import { openShrine } from "./world3d/puzzles";
import { fillRed, healRed, keepYellow } from "./kitchen106";

export const NOTE_LETTER: Record<string, string> = {
  KeyA: "A",
  KeyS: "S",
  KeyD: "D",
  KeyF: "F",
  KeyG: "G",
  KeyH: "H",
};

export const NOTE_FREQ: Record<string, number> = {
  A: 294,
  S: 349,
  D: 440,
  F: 494,
  G: 587,
  H: 698,
};

export type SongId = "oak" | "sun" | "horse" | "time" | "lull" | "storm";

export const SONGS: {
  id: SongId;
  name: string;
  notes: string;
  beats: number[];
  teacher: string;
  blurb: string;
}[] = [
  { id: "oak", name: "Oak’s Song", notes: "ADGFDSAD", beats: [1, 1, 1.5, 0.5, 1, 1, 0.5, 2], teacher: "mira", blurb: "The vale knows you. Doors listen." },
  { id: "sun", name: "Dawn Gleam", notes: "DGHGFDSA", beats: [0.75, 0.75, 1.5, 0.75, 0.75, 1, 0.75, 2], teacher: "tallow", blurb: "Turns night to morning. Fills hearts." },
  { id: "horse", name: "Bramble's Call", notes: "SDFGDSAS", beats: [0.5, 0.5, 0.5, 1.5, 0.75, 0.75, 1, 2], teacher: "hal", blurb: "Bramble knows this. She comes running." },
  { id: "time", name: "Homeward Hymn", notes: "ASDFGDSA", beats: [1, 1, 1, 1, 1.5, 1, 1, 2], teacher: "bram", blurb: "Takes you home. Opens the old clock." },
  { id: "lull", name: "Nana’s Lullaby", notes: "DASADGFD", beats: [1.5, 1, 1, 1, 1.5, 1, 1, 2], teacher: "nana", blurb: "Lizards sleep. People remember you." },
  { id: "storm", name: "Raincall", notes: "ADFHGDSA", beats: [0.5, 0.5, 0.5, 1, 1, 1, 1, 2], teacher: "willow", blurb: "Rain. The sky listens." },
];

export const TEACH: Record<string, SongId> = Object.fromEntries(SONGS.map((s) => [s.teacher, s.id])) as Record<string, SongId>;

export function notePhrase(notes: string) {
  return notes.split("").join(" ");
}

const AURA: Record<SongId, string> = {
  oak: "#c9e070",
  sun: "#f4c060",
  horse: "#e8d48a",
  time: "#7ec8d4",
  lull: "#c8b0e0",
  storm: "#6a88c8",
};

/** Flute loot is rare so cutting grass still matters. */
const SONG_LOOT_CHANCE = 0.15;

function songGivesLoot() {
  return Math.random() < SONG_LOOT_CHANCE;
}

export function pushNote(letter: string) {
  live.songBuf = (live.songBuf + letter).slice(-16);
}

export function peekSong(letter: string): SongId | null {
  const next = (live.songBuf + letter).slice(-16);
  const known = useGame.getState().songs ?? [];
  for (const s of SONGS) {
    if (!known.includes(s.id)) continue;
    if (next.endsWith(s.notes)) return s.id;
  }
  return null;
}

export function completeSong(id: SongId) {
  const song = SONGS.find((s) => s.id === id);
  if (!song) return;
  live.songBuf = "";
  live.songLock = true;
  live.songOk = song.name;
  live.songAura = { color: AURA[id] ?? "#c9a227", t: 3.2 };
  stopOcarina();
  stopHarp();
  sfx.songOk();
  replayOcarinaSong(song.notes.split(""), NOTE_FREQ, () => {
    live.songLock = false;
    live.ocarina = false;
    setMusicDuck(false);
    applySong(id);
  }, song.beats);
}

function fillHearts() {
  const g = useGame.getState();
  const max = playerMaxHp(g.xp, g.outfit, g.heartsExtra ?? 0);
  useGame.setState({ hp: fillRed(g.hp, max) });
}

const SHRINE = { x: -82, z: 12 };

function applySong(id: SongId) {
  const g = useGame.getState();
  if (id === "oak") {
    live.songOpen = true;
    if (songGivesLoot()) g.healGrass();
    sfx.ok();
    const mouth = TEMPLE_GATES.find((t) => !noFieldArch(t.world) && Math.hypot(live.x - t.x, live.z - t.z) < 6);
    if (mouth && !live.house && !live.warp) {
      live.dungeonExitAt = { x: mouth.x, z: mouth.z };
      // Nothing animates gateUse, so it only jammed secrets; warp straight in (same spot the gate walk-in used).
      live.warp = { to: mouth.world, x: 0, z: 16.2 };
      live.hint = "Oak’s Song. The door knows you.";
    } else if (!live.house && g.currentWorld === "meadow" && Math.hypot(live.x - SHRINE.x, live.z - (SHRINE.z + 21)) < 14) {
      // Played at the Sun Shrine's front: the bars open (same saved flag as the stone plates).
      openShrine();
      live.shrineOpen = true;
      live.hint = "Oak’s Song. The Sun Shrine opens.";
    } else {
      live.hint = "Oak’s Song. The vale knows you.";
    }
  } else if (id === "sun") {
    const dark = live.dusk > 0.55;
    live.day = dark ? 0.12 : 0.72;
    fillHearts();
    sfx.heal();
    live.hint = dark ? "Morning. Hearts filled." : "Night. Hearts filled.";
  } else if (id === "horse") {
    if (!g.hasHorse) {
      live.hint = "No horse answers yet.";
    } else if (live.mounted) {
      sfx.neigh();
      live.hint = "You're already on her.";
    } else if (live.house || live.cave || live.dungeon || g.currentWorld !== "meadow") {
      live.hint = "She can't hear you here.";
    } else {
      const dx = live.horseX == null ? 99 : live.x - live.horseX;
      const dz = live.horseZ == null ? 99 : live.z - live.horseZ;
      if (Math.hypot(dx, dz) < 16) {
        const fx = -Math.sin(live.yaw);
        const fz = -Math.cos(live.yaw);
        live.horseX = live.x + fx * 28;
        live.horseZ = live.z + fz * 28;
      }
      live.horseCall = true;
      live.horseYaw = Math.atan2(-(live.x - (live.horseX ?? live.x)), -(live.z - (live.horseZ ?? live.z)));
      sfx.neigh();
      live.hint = "Bramble heard you.";
    }
  } else if (id === "time") {
    if (Math.hypot(live.x - CLOCK_WOOD.x, live.z - CLOCK_WOOD.z) < 10) {
      sfx.warp();
      live.hint = "The clock opened.";
      live.songOpen = true;
    } else {
      sfx.warp();
      live.hint = "Homeward Hymn. Home.";
      window.setTimeout(() => {
        live.x = 0;
        live.z = 12;
        g.enterWorld("meadow");
      }, 400);
    }
  } else if (id === "lull") {
    if (songGivesLoot()) g.healGrass();
    live.hush = 18;
    sfx.lull();
    live.hint = "Nana’s Lullaby. The lizards sleep.";
  } else if (id === "storm") {
    live.rainT = 22;
    if (!live.house && !live.dungeon) live.raining = true;
    sfx.ok();
    // Brief 20 phase 2: the sealed crag is gone (Fire is the first temple now), so the rain no longer breaks it.
    live.hint = "Raincall. The sky listens.";
  }
}
