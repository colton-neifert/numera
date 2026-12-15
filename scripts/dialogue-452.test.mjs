// Run 452 (Payton t1300u, t1304u-t1306u): NPC talks have no voices, type 2.5x faster, Xbox A / RB advance, B ends;
// the sword passes through villagers with no sparks; after ~4 swings in ~20 s a villager gets mad (cools in ~30 s);
// villager frowns are a thin line (no beard-like chin patch).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { NPC_TALK_VOICES, TALK_TYPE_MS, TALK_TYPE_MS_OLD, talkPadButtons, talkPadPress } from "../src/game/talkInput.ts";
import { NPC_BABBLE } from "../src/game/babble.ts";
import { ANGER_S, isAngry, noteSwing, react } from "../src/game/world3d/reactions.ts";

const over = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const face = readFileSync("src/game/world3d/lush/face.tsx", "utf8");

test("talk: no NPC voices (TTS gated off, babble off)", () => {
  assert.equal(NPC_TALK_VOICES, false);
  assert.equal(NPC_BABBLE, true); // Run 455: Payton turned the picked mumbles on
  assert.match(over, /if \(NPC_TALK_VOICES && line && !askAgain && !muted && !written\) speakLine/);
});

test("talk: typewriter about 2.5x faster", () => {
  const ratio = TALK_TYPE_MS_OLD / TALK_TYPE_MS;
  assert.ok(ratio >= 2.3 && ratio <= 2.7, `ratio ${ratio}`);
  assert.match(over, /\}, TALK_TYPE_MS\);/);
});

test("talk pad: A (0) and RB (5) advance, B (1) ends, edges only", () => {
  const none = talkPadButtons([]);
  assert.equal(talkPadPress(none, talkPadButtons([true]), false), "advance");
  assert.equal(talkPadPress(none, talkPadButtons([false, false, false, false, false, true]), false), "advance");
  assert.equal(talkPadPress(none, talkPadButtons([false, true]), false), "end");
  // Held buttons don't repeat.
  assert.equal(talkPadPress(talkPadButtons([true]), talkPadButtons([true]), false), null);
  assert.equal(talkPadPress(talkPadButtons([false, true]), talkPadButtons([false, true]), false), null);
  // When the talk box has its own buttons, the pad menu's A clicks one: A is left alone, RB still advances.
  assert.equal(talkPadPress(none, talkPadButtons([true]), true), null);
  assert.equal(talkPadPress(none, talkPadButtons([false, false, false, false, false, true]), true), "advance");
  // B wins over A in the same frame.
  assert.equal(talkPadPress(none, talkPadButtons([true, true]), false), "end");
  assert.match(over, /if \(act === "end"\) endTalk\(\);/);
  assert.match(over, /code: "Space", bubbles: true/);
});

test("sword: villagers are not a solid for the sword contact test (no sparks on them)", () => {
  assert.match(canvas, /const end = stepSolids\(live\.x, live\.z, tx, tz, worldId, rt, null, false\);/);
  assert.match(canvas, /skipBlock\?: string \| null,\n  people = true,\n\)/);
});

test("sword swings: 4 swings within 20 s make a villager mad, anger cools after 30 s", () => {
  const id = "t452a";
  for (let f = 0; f < 10; f++) assert.equal(noteSwing(id, 1 + f * 0.016), 1); // one swing, many frames
  noteSwing(id, 3);
  noteSwing(id, 5);
  assert.equal(isAngry(id, 5), false);
  noteSwing(id, 7);
  assert.equal(isAngry(id, 7), true);
  assert.equal(isAngry(id, 7 + ANGER_S - 0.1), true);
  assert.equal(isAngry(id, 7 + ANGER_S + 0.1), false);
  // Spread out swings (one every 8 s) never reach 4 in 20 s.
  const id2 = "t452b";
  for (let k = 0; k < 6; k++) noteSwing(id2, k * 8);
  assert.equal(isAngry(id2, 40), false);
});

test("sword swings: first reactions are startled, the 4th is mad", () => {
  const id = "t452c";
  const moods = [];
  for (const t of [0, 3, 6, 9]) {
    const r = react(id, "slash", t, false, () => 0);
    if (r) moods.push(r.mood);
  }
  assert.equal(moods[0], "surprised");
  assert.equal(moods[moods.length - 1], "mad");
});

test("frown: villagers' frown is a thin line with no filled lips", () => {
  assert.match(face, /if \(kind === "frown"\) \{\n    \/\/ Run 452/);
  assert.match(face, /smFrownThin/);
});

test("chatter bubbles: only sometimes (4 s shown, 15-40 s gaps) and hidden by walls", async () => {
  const amb = await import("../src/game/ambientTalk.ts");
  assert.equal(amb.SHOW_S, 4);
  assert.deepEqual(amb.GAP_S, [15, 40]);
  const ot = readFileSync("src/game/world3d/overheadTalk.tsx", "utf8");
  assert.match(ot, /depthTest: true/);
});

test("villagers: tagged so the camera fade never fades them", () => {
  for (const f of ["src/game/world3d/actors.tsx", "src/game/world3d/folkLife.tsx"]) {
    assert.match(readFileSync(f, "utf8"), /noCamHit: true, noCamFade: true \}\}> \{\/\* Run 452/, f);
  }
});
