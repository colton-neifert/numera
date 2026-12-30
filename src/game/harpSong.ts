/**
 * NUM-150 HARP_REQUIRED (Kal: "Need to use the harp to finish the game, and it should be a big part of it").
 * One harp song, the Golden Harp Song, is needed at every step of the finish:
 *  - the three jewel pedestals (the jewel waits until the song is played beside it),
 *  - the castle jewel stand (each jewel goes into the stand with the song),
 *  - the Far Tower crystal,
 *  - after King Malverak falls (the ending waits until the song is played).
 * The notes are shown wherever the song is needed, so it works even if nobody taught it.
 * Notes chosen so the song never clashes with the six taught songs (see scripts/num150-harp.test.mjs).
 * Pure data + helpers, no DOM/Three imports.
 */
import { live } from "./world3d/live";
import { SONGS, notePhrase } from "./songs";
import { sfx } from "./audio";
import { useGame } from "./store";
import { MALVERAK_BEATEN } from "./world3d/storyCines";

export const HARP_SONG_NAME = "Golden Harp Song";
export const HARP_SONG_NOTES = "HGFDHAG";
/** Saved quest flag: the Golden Harp Song was played after King Malverak fell. */
export const QUEST_HARP_ENDING = "harpEndingSong";

/** The notes as a kid-friendly line: "H G F D H A G". */
export function harpSongPhrase() {
  return notePhrase(HARP_SONG_NOTES);
}

/** True when the notes just played (buffer + this letter) end with the Golden Harp Song. Never needs teaching. */
export function peekHarpSong(letter: string, buf: string = live.songBuf): boolean {
  return (buf + letter).slice(-16).endsWith(HARP_SONG_NOTES);
}

/**
 * True when candidate `c` could be mistaken for, or swallow, an existing song `e`:
 * any prefix of one ends with the other (so one fires part-way through or instead of the other).
 */
export function songsClash(c: string, e: string): boolean {
  for (let j = 1; j <= c.length; j++) if (c.slice(0, j).endsWith(e)) return true;
  for (let j = 1; j <= e.length; j++) if (e.slice(0, j).endsWith(c)) return true;
  return false;
}

export function harpSongClashes(): string[] {
  return SONGS.filter((s) => songsClash(HARP_SONG_NOTES, s.notes)).map((s) => s.id);
}

/** Bumped every time the Golden Harp Song is played; places that listen remember the last seq they handled. */
export const harpSongPlay = { seq: 0, at: -1e9 };

export function markHarpSong(now: number = live.playT) {
  harpSongPlay.seq += 1;
  harpSongPlay.at = now;
}

/** A song played up to this many seconds before stepping up to the spot still counts. */
export const HARP_SONG_GRACE_S = 2.5;

export function harpSongFresh(now: number = live.playT) {
  return now - harpSongPlay.at <= HARP_SONG_GRACE_S;
}

/** Hint line for a spot that waits for the song. `hasHarp` false points to the harp chest without spoiling anything. */
export function harpWaitHint(what: string, hasHarp: boolean) {
  if (!hasHarp) return `${what} is waiting for a harp song. The harp sleeps in a chest by the west shrine.`;
  return `${what} is waiting for a song. Play the ${HARP_SONG_NAME} on your harp: ${harpSongPhrase()}`;
}

/**
 * The Golden Harp Song was played. Spots that need it (jewel pedestals, castle stand, Far Tower crystal, the end)
 * watch harpSongPlay.seq. Played anywhere after King Malverak falls, it lets the ending begin.
 */
export function completeHarpSong() {
  live.songBuf = "";
  markHarpSong();
  live.songAura = { color: "#ffe08a", t: 2.4 };
  sfx.songOk();
  const g = useGame.getState();
  if ((g.quests?.[MALVERAK_BEATEN] ?? 0) >= 1 && (g.quests?.[QUEST_HARP_ENDING] ?? 0) < 1) {
    g.setQuest(QUEST_HARP_ENDING, 1);
    live.hint = "The Golden Harp Song rings out across Numeria.";
  }
}
