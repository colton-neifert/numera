// NUM-145 (Kal): people only make talking sounds when the player really talks to them,
// not when words just float above their heads (overhead chatter or reactions).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const ot = readFileSync("src/game/world3d/overheadTalk.tsx", "utf8");
const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");

test("overhead chatter and reaction words play no talking sounds", () => {
  assert.doesNotMatch(ot, /playBabble\(/);
  assert.doesNotMatch(ot, /villagerReact\(/);
});

test("overhead words still show", () => {
  assert.match(ot, /setThinWords\(sp, o\.text/);
});

test("a real conversation still plays the person's talk sound on each new line", () => {
  assert.match(actors, /live\.talking && live\.talkNpc === moodId/);
  assert.match(actors, /if \(line && !hero && moodId\) playBabble\(/);
});
