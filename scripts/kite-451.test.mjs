// Run 451 KITE_FAST + RAIN_SINK + FALL_20FT + A_DROP (Payton t1289u):
//  - the kite flies about 1.9x faster,  - it sinks a bit faster in the rain,  - a fall only hurts above 6 m (~20 ft),
//  - Xbox A (button 0) drops him off the kite, Xbox B (button 1) does not.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { GLIDE_RAIN_SINK_MUL, GLIDE_SINK, GLIDE_SPEED_MUL, FALL_SAFE, glideSink, fallDamage, landingDamage } from "../src/game/world3d/glideRules.ts";
import { PAD, emptySample, freshHolds, mapPadFrame } from "../src/game/padMap.ts";

const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const input = readFileSync("src/game/input.ts", "utf8");
const aBtn = readFileSync("src/game/aButton.ts", "utf8");

test("kite: Run 451 made it about 1.8-2x the old forward speed (1.6 -> 3.0); Run 514 eased it to 2.3", () => {
  // Run 514 (NUM-83): Kal found 3.0 a little too fast, so it is ~23% slower now but still faster than Run 451's 1.6.
  // Run 554A (NUM-95): Kal wanted it slower and easier to steer: back to about Run 340's 1.6.
  assert.ok(GLIDE_SPEED_MUL >= 1.5 && GLIDE_SPEED_MUL <= 1.7, `mul ${GLIDE_SPEED_MUL}`);
  assert.match(canvas, /live\.gliding \? GLIDE_SPEED_MUL : 1/);
});

test("kite: rain sink is 1.3-1.5x the dry sink, dry unchanged", () => {
  assert.equal(glideSink(false), GLIDE_SINK);
  assert.equal(GLIDE_SINK, 2.6); // Run 554A: gentler float
  assert.ok(GLIDE_RAIN_SINK_MUL >= 1.3 && GLIDE_RAIN_SINK_MUL <= 1.5);
  assert.ok(Math.abs(glideSink(true) - 2.6 * GLIDE_RAIN_SINK_MUL) < 1e-9);
  assert.match(canvas, /const sinkCap = glideSink\(live\.raining\)/);
});

test("fall damage: nothing up to 6 m (about 20 ft), gentle growth above", () => {
  assert.equal(FALL_SAFE, 6);
  for (const h of [0, 1, 3, 5, 5.5, 6]) assert.equal(fallDamage(h), 0, `${h} m is safe`);
  assert.equal(fallDamage(6.01), 1, "just over 20 ft = a quarter-heart");
  assert.ok(fallDamage(8) <= 2);
  assert.ok(fallDamage(20) > fallDamage(10) && fallDamage(10) >= fallDamage(8));
  assert.equal(fallDamage(1000), 28, "capped");
  // Kite drop and plain falls share landingDamage: gliding itself is free, the fall after a drop is by height.
  const L = (o) => landingDamage({ fallH: 12, hp: 40, gliding: false, glidedRecently: false, water: false, exempt: false, ...o });
  assert.ok(L({}) > 0);
  assert.equal(L({ fallH: 5.9 }), 0);
  assert.equal(L({ gliding: true }), 0);
  assert.equal(L({ exempt: true }), 0, "climbing stays exempt");
});

test("fall damage: an A-drop from the kite measures the fall from where he let go", () => {
  // The drop sets kiteSpent, and the frame the kite closes resets the fall top to his current height; a spent kite
  // end is not "glided recently", so the landing can hurt by the drop height.
  const drop = canvas.slice(canvas.indexOf("if (!freeze && consumeDrop())"));
  const kiteDrop = drop.slice(0, drop.indexOf("live.speed = 0;"));
  assert.match(kiteDrop, /if \(live\.gliding\) \{\s*kiteSpent\.current = true;\s*live\.gliding = false;/);
  assert.match(canvas, /glideEnd\.current = kiteSpent\.current \? -9 : live\.playT/);
  assert.match(canvas, /glidedRecently: live\.playT - glideEnd\.current < 0\.25/);
});

function sample(down = []) {
  const s = emptySample();
  s.connected = true;
  s.buttons = [];
  for (const b of down) s.buttons[b] = true;
  return s;
}

test("pad: Xbox A (bottom, button 0) is the let-go; B (button 1) is not", () => {
  assert.equal(PAD.A, 0);
  assert.equal(PAD.B, 1);
  const holds = freshHolds();
  const a = mapPadFrame(sample(), sample([PAD.A]), "field", 100, holds, false).actions;
  assert.deepEqual(a, [{ type: "aHold", held: true }]);
  const b = mapPadFrame(sample(), sample([PAD.B]), "field", 200, holds, false).actions;
  assert.deepEqual(b, [{ type: "mountBurst" }], "B = item / gallop, never a drop");
  // input.ts: the A hold goes to padAHold, which lets go at once on the kite; B never queues a drop.
  assert.match(input, /if \(live\.climbing \|\| live\.ledge \|\| live\.gliding \|\| live\.zipping\) \{\s*pressPadA\(\);/);
  const mb = input.slice(input.indexOf('a.type === "mountBurst"'));
  assert.doesNotMatch(mb.slice(0, mb.indexOf("} else if")), /queueDrop/);
  assert.match(aBtn, /if \(live\.climbing \|\| live\.ledge \|\| live\.gliding\) \{\s*queueDrop\(\);/);
});
