// Run 476: every game sound must actually contain sound. The Run 472-475 soldier sounds shipped with only
// ~50 ms of audio followed by digital silence. Fails if any sfx/music file has under 150 ms of sound, or if a
// soldier sound (rb-/tk-/cj-/dj-/fm-/hk-*) ends in more than 120 ms of digital silence.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const SR = 44100;
function decode(f) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", String(SR), "-"], { maxBuffer: 1 << 28 });
  assert.equal(r.status, 0, "ffmpeg failed on " + f + ": " + r.stderr);
  const b = r.stdout;
  return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4));
}
function lastSound(x) {
  for (let i = x.length - 1; i >= 0; i--) if (Math.abs(x[i]) > 1e-4) return (i + 1) / SR;
  return 0;
}

const dir = "public/game/sfx";
const files = readdirSync(dir).filter((f) => /\.(mp3|ogg|wav|m4a)$/.test(f));

test("sfx: every file has at least 150 ms of sound", () => {
  assert.ok(files.length > 50);
  const bad = [];
  for (const f of files) {
    const x = decode(join(dir, f));
    const ls = lastSound(x);
    if (ls < 0.15) bad.push(f + " (" + Math.round(ls * 1000) + " ms of sound, " + Math.round((x.length / SR) * 1000) + " ms long)");
  }
  assert.deepEqual(bad, []);
});

test("sfx: soldier sounds are not cut off into digital silence", () => {
  const bad = [];
  for (const f of files.filter((f) => /^(rb|tk|cj|dj|fm|hk)-/.test(f))) {
    const x = decode(join(dir, f));
    const tail = x.length / SR - lastSound(x);
    if (tail > 0.12) bad.push(f + " (" + Math.round(tail * 1000) + " ms silent tail)");
  }
  assert.deepEqual(bad, []);
});
