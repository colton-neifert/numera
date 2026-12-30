// NUM-150: the Golden Harp Song is needed to finish, and it must never clash with the six taught songs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

const harpSrc = read("src/game/harpSong.ts");
const HARP = /HARP_SONG_NOTES = "([A-Z]+)"/.exec(harpSrc)[1];
const SONGS = [...read("src/game/songs.ts").matchAll(/\{ id: "(\w+)", name: "[^"]+", notes: "([A-Z]+)"/g)].map((m) => ({ id: m[1], notes: m[2] }));

/** Same rule as songsClash in harpSong.ts: any prefix of one ends with the other. */
function songsClash(c, e) {
  for (let j = 1; j <= c.length; j++) if (c.slice(0, j).endsWith(e)) return true;
  for (let j = 1; j <= e.length; j++) if (e.slice(0, j).endsWith(c)) return true;
  return false;
}

test("NUM-150: six taught songs are found", () => {
  assert.equal(SONGS.length, 6);
});

test("NUM-150: the Golden Harp Song does not clash with any taught song", () => {
  assert.match(harpSrc, /export function songsClash/);
  for (const s of SONGS) assert.equal(songsClash(HARP, s.notes), false, `${s.id} (${s.notes}) clashes with ${HARP}`);
});

test("NUM-150: playing any taught song never ends on the harp song, and the harp song never ends on a taught song", () => {
  // Simulate a player: play each taught song (twice, to catch overlaps across repeats) and check the tail.
  for (const s of SONGS) {
    const seq = s.notes + s.notes;
    for (let j = 1; j <= seq.length; j++) assert.ok(!seq.slice(0, j).endsWith(HARP), `${s.id} reaches the harp song`);
  }
  const seq = HARP + HARP;
  for (let j = 1; j <= seq.length; j++) for (const s of SONGS) assert.ok(!seq.slice(0, j).endsWith(s.notes), `harp song reaches ${s.id}`);
});

test("NUM-150: the harp song is checked before the taught songs, and uses only harp notes", () => {
  const input = read("src/game/input.ts");
  assert.match(input, /if \(harpHit\) completeHarpSong\(\);\s*else if \(hit\) completeSong\(hit\);/);
  assert.match(HARP, /^[ASDFGH]+$/);
});

test("NUM-150: the ending waits for the harp song after the king falls", () => {
  const sc = read("src/game/world3d/storyCines.ts");
  assert.match(sc, /MALVERAK_BEATEN\] \?\? 0\) >= 1 && \(s\.quests\[QUEST_HARP_ENDING\] \?\? 0\) >= 1/);
});

test("NUM-150: no sitting while the harp is out", () => {
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /!live\.ocarina && \/\/ NUM-150/);
});
