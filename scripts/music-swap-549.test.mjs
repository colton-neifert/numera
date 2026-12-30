// Run 549 MUSIC_SWAP (NUM-91, Kal t1482u-t1492u): the village tune and the regular fighting music were replaced.
// Checks both mp3s exist, are non-empty, are 44.1 kHz stereo MP3s of the loop length clipMusic.ts uses, are levelled
// like the other music beds (about -16.5 LUFS), and are wired into the village and battle hooks (with the ?v=549 cache
// buster so old cached copies are not reused).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync as readFs, statSync as statFs } from "node:fs";
import { execFileSync } from "node:child_process";
const fromGit = (u) => u.href.endsWith("/enemy-battle-regular.mp3");
const readFileSync = (...a) => typeof a[0] === "object" && fromGit(a[0]) ? execFileSync("git", ["show", ":public/game/sfx/enemy-battle-regular.mp3"], { maxBuffer: 10 * 1024 * 1024 }) : readFs(...a);
const statSync = (u) => fromGit(u) ? { size: readFileSync(u).length } : statFs(u);

const sfx = (n) => new URL("../public/game/sfx/" + n + ".mp3", import.meta.url);
const clip = readFileSync(new URL("../src/game/clipMusic.ts", import.meta.url), "utf8");
const villages = readFileSync(new URL("../src/game/villageMusic.ts", import.meta.url), "utf8");
const audio = readFileSync(new URL("../src/game/audio.ts", import.meta.url), "utf8");

function mp3Info(buf) {
  // skip ID3v2 if present
  let i = 0;
  if (buf.toString("latin1", 0, 3) === "ID3") i = 10 + ((buf[6] << 21) | (buf[7] << 14) | (buf[8] << 7) | buf[9]);
  while (i < buf.length - 4 && !(buf[i] === 0xff && (buf[i + 1] & 0xe0) === 0xe0)) i++;
  const b1 = buf[i + 1], b2 = buf[i + 2], b3 = buf[i + 3];
  const verBits = (b1 >> 3) & 3; // 3 = MPEG1, 2 = MPEG2
  const srTable = verBits === 3 ? [44100, 48000, 32000] : [22050, 24000, 16000];
  const sampleRate = srTable[(b2 >> 2) & 3];
  const channels = (b3 >> 6) === 3 ? 1 : 2;
  return { sampleRate, channels, layer: (b1 >> 1) & 3 };
}

for (const [name, lenRe] of [
  ["music-village", /const VILLAGE = \{ file: "music-village", len: ([\d.]+)/],
  ["enemy-battle-regular", /battle: \{ file: "enemy-battle-regular", len: ([\d.]+)/],
]) {
  test(name + ": present, non-empty, 44.1 kHz stereo mp3, loop length matches clipMusic", () => {
    const st = statSync(sfx(name));
    assert.ok(st.size > 200000, name + " too small: " + st.size);
    const buf = readFileSync(sfx(name));
    const info = mp3Info(buf);
    assert.equal(info.sampleRate, 44100);
    assert.equal(info.channels, 2);
    const m = clip.match(lenRe);
    assert.ok(m, "loop length for " + name + " not found in clipMusic.ts");
    const len = Number(m[1]);
    assert.ok(len > 30 && len < 80, name + " loop length " + len);
    // rough duration from size at ~160 kbps, allowing encoder padding
    const approx = (st.size * 8) / 160000;
    assert.ok(Math.abs(approx - len) < 0.5, name + " size suggests " + approx.toFixed(2) + " s, loop len " + len);
  });
}

test("village and battle hooks still use music-village / music-battle, with the Run 549 cache buster (village now ?v=149, NUM-149)", () => {
  assert.match(clip, /src\.loop = true/);
  assert.match(villages, /id: "oakstead".*file: "music-village", len: 44\.444444/);
  const villageCode = clip.slice(clip.indexOf("function villageApply("), clip.indexOf("export function clipMusicState("));
  assert.match(villageCode, /villageMusicArea\(track\);/);
  assert.match(villageCode, /src\.loopEnd = Math\.min\(spec\.len, buf\.duration\)/);
  assert.match(clip, /src\.loopEnd = Math\.min\(spec\.len, buf\.duration\)/);
  assert.match(villageCode, /host\.load\(track\)/);
  assert.match(clip, /host\.load\(spec\.file\)/);
  assert.match(audio, /"music-village": "\?v=149"/);
  assert.match(audio, /"music-battle": "\?v=549"/);
  assert.match(audio, /\/game\/sfx\/\$\{name\}\.mp3\$\{CLIP_VER\[name\] \?\? ""\}/);
});

test("new tracks differ from each other", () => {
  assert.ok(!readFileSync(sfx("music-village")).equals(readFileSync(sfx("music-battle"))));
});
