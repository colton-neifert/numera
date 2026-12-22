// Run 148 SONG_LESSON (OoT-style): a teacher takes out a flute and plays the song note by note while the staff fills
// in, then the hero takes out his and repeats it on the same staff. A wrong note and the teacher plays it again;
// the whole song and it is learned (saved through learnSong, same as before), then played back once.
import { setMusicDuck, sfx, stopOcarina, stopHarp, replayOcarinaSong, playTeacherNote } from "./audio";
import { teacherInstrument } from "./harpPluck";
import { NOTE_FREQ, SONGS, type SongId } from "./songs";
import { useGame } from "./store";
import { live } from "./world3d/live";

const BEAT_MS = 330;
let timers: number[] = [];
const later = (ms: number, fn: () => void) => { timers.push(window.setTimeout(fn, ms)); };
function clearTimers() { for (const t of timers) window.clearTimeout(t); timers = []; }

export function songOf(id: string) { return SONGS.find((s) => s.id === id); }

export function startLesson(id: SongId, teacher: string) {
  const song = songOf(id);
  if (!song) return;
  clearTimers();
  stopOcarina();
  stopHarp();
  live.ocarina = false;
  live.songBuf = "";
  live.songOk = null;
  setMusicDuck(true);
  live.lesson = { song: id, teacher, phase: "teach", shown: 0, played: "", tries: 0 };
  teach();
}

function teach() {
  const L = live.lesson;
  const song = L && songOf(L.song);
  if (!L || !song) return;
  L.phase = "teach";
  L.shown = 0;
  L.played = "";
  live.ocarina = false;
  // A beat to lift the flute, then the notes as written (their own lengths).
  let at = 900;
  song.notes.split("").forEach((n, i) => {
    const hold = Math.max(180, (song.beats[i] ?? 1) * BEAT_MS);
    later(at, () => { if (live.lesson !== L) return; L.shown = i + 1; playTeacherNote(NOTE_FREQ[n] ?? 440, teacherInstrument(L.teacher), n); });
    later(at + hold - 40, () => { if (live.lesson === L) stopOcarina(); });
    at += hold + 30;
  });
  later(at + 700, () => {
    if (live.lesson !== L) return;
    L.phase = "repeat";
    L.played = "";
    live.songBuf = "";
    live.songOk = null;
    live.songLock = false;
    live.ocarina = true; // the hero takes his out
    live.hint = "Your turn. Play it back.";
  });
}

/** A note from the player while it is his turn. Returns true when the lesson took it. */
export function lessonNote(letter: string): boolean {
  const L = live.lesson;
  const song = L && songOf(L.song);
  if (!L || !song || L.phase !== "repeat") return false;
  const want = song.notes[L.played.length];
  if (letter !== want) {
    L.phase = "wrong";
    L.played += letter;
    L.tries += 1;
    later(260, () => { stopOcarina(); stopHarp(); sfx.miss(); });
    later(1300, () => { if (live.lesson === L) { live.hint = "Not quite. Listen again."; teach(); } });
    return true;
  }
  L.played += letter;
  if (L.played.length < song.notes.length) return true;
  // The whole song: learned. Played back once, then the flute goes away.
  L.phase = "done";
  live.songLock = true;
  useGame.getState().learnSong(L.song);
  later(380, () => {
    stopOcarina();
  stopHarp();
    sfx.songOk();
    replayOcarinaSong(song.notes.split(""), NOTE_FREQ, () => {
      live.songLock = false;
      live.ocarina = false;
      setMusicDuck(false);
      live.hint = `You learned ${song.name}! ${song.blurb}`;
      later(2600, () => { if (live.lesson === L) live.lesson = null; });
    }, song.beats);
  });
  return true;
}

/** Walked off or put the flute away mid-lesson. */
export function cancelLesson(msg?: string) {
  if (!live.lesson) return;
  clearTimers();
  stopOcarina();
  stopHarp();
  live.lesson = null;
  live.songLock = false;
  live.ocarina = false;
  setMusicDuck(false);
  if (msg) live.hint = msg;
}

// Dev probes start a lesson directly (screenshots/run148/_lesson.mjs).
if (import.meta.env.DEV) (window as unknown as { __lesson?: unknown }).__lesson = { startLesson, cancelLesson };
