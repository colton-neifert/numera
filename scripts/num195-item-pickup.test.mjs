// NUM-195: item pickups use the new sound under a fresh file name.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
// Worktrees may share a public folder, so read the staged game assets from git.
const asset = (name) =>
  execFileSync("git", ["show", ":public/game/sfx/" + name + ".mp3"], { cwd: root, maxBuffer: 4 << 20 });

test("item pickup plays the new clip once at normal volume", () => {
  const audio = read("src/game/audio.ts");
  const line = audio.match(/^\s*pick:.*$/m);
  assert.ok(line, "pick sound entry");
  const calls = [];
  const js = ts.transpileModule("return {" + line[0] + "};", {}).outputText;
  const sounds = new Function("playClip", js)((...args) => calls.push(args));
  sounds.pick();
  assert.deepEqual(calls, [["item-pickup-195", 0.85]]);
});

test("the new pickup clip is audible and differs from the old one", () => {
  const next = asset("item-pickup-195");
  const old = asset("item-pick");
  assert.ok(next.length > 1000);
  assert.ok(!next.equals(old));
  const pcm = execFileSync("ffmpeg", ["-v", "error", "-i", "pipe:0", "-f", "s16le", "-ac", "1", "-ar", "44100", "pipe:1"], {
    input: next,
    maxBuffer: 4 << 20,
  });
  assert.ok(pcm.length / 2 / 44100 > 0.15);
  let peak = 0;
  for (let i = 0; i + 1 < pcm.length; i += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
  assert.ok(peak > 100);
});

test("archery bullseyes keep their existing sound", () => {
  assert.match(read("src/game/world3d/ArcheryRange.tsx"), /playClip\("item-pick", 0\.55, \{ rate: 1\.1 \}\)/);
  assert.ok(asset("item-pick").length > 1000);
});
