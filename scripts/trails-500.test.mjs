// Run 500 (NUM-66): kite wind streaks from the four corners while gliding, the bomb-ball streak trail
// (held and moving, thrown or rolling; fades as it slows, gone when stopped), and Xbox A dropping him from the kite.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { PAD, emptySample, freshHolds, mapPadFrame } from "../src/game/padMap.ts";

const read = (p) => readFileSync(p, "utf8");
const kite = read("src/game/world3d/kiteWindTrail.tsx");
const ball = read("src/game/world3d/ballTrail.tsx");
const glider = read("src/game/world3d/kiteGlider.tsx");
const canvas = read("src/game/world3d/WorldCanvas.tsx");
const input = read("src/game/input.ts");
const aBtn = read("src/game/aButton.ts");

/** Pull the exported pure constants/functions out of a .tsx module and run them (JSX can't load in node directly). */
async function pureExports(src) {
  const keep = [];
  const re = /^export (?:const \w+[^=]*=[\s\S]*?;|function (?!KiteWindTrail|BallTrail)\w+[\s\S]*?^})/gm;
  for (const m of src.matchAll(re)) keep.push(m[0]);
  const js = ts.transpileModule(keep.join("\n"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
}

test("kite streaks: four corners, thin, short-lived", async () => {
  const k = await pureExports(kite);
  assert.equal(k.KITE_CORNERS.length, 4);
  assert.ok(k.KITE_TRAIL_LIFE > 0.1 && k.KITE_TRAIL_LIFE < 0.5, "streaks are quick");
  assert.ok(k.KITE_TRAIL_MAX_M > 0.5 && k.KITE_TRAIL_MAX_M <= 3);
  assert.match(kite, /export const KITE_TRAIL_HALF_W = 0\.0\d+;/, "thin streaks (Run 514: exported, 0.016)");
  // bright at the corner, fading to nothing at the tail, scaled by the fade in/out
  assert.ok(k.kiteStreakBright(1, 1) > k.kiteStreakBright(0.5, 1));
  assert.equal(k.kiteStreakBright(0, 1), 0);
  assert.equal(k.kiteStreakBright(1, 0), 0);
  assert.equal(k.kiteStreakBright(-1, 1), 0);
});

test("kite streaks: mounted on the kite, one pooled mesh, no per-frame allocations", () => {
  assert.match(glider, /<KiteWindTrail deploy=\{deploy\} \/>/);
  assert.equal((kite.match(/new THREE\.Mesh\(/g) ?? []).length, 1, "one mesh");
  const frame = kite.slice(kite.indexOf("useFrame("));
  assert.doesNotMatch(frame, /new (THREE\.|Array|Float32Array|Uint16Array|\[|\{)/, "no allocations inside the frame loop");
    assert.doesNotMatch(frame, /\.shift\(|\.slice\(|\.map\(|setIndex\(|held\.current\.push\((?!o\))/);
  assert.match(kite, /scene\.add\(mesh\)/, "mesh lives in the scene root");
});

test("bomb ball trail: strength is 0 when stopped, grows with speed, full when fast", async () => {
  const b = await pureExports(ball);
  assert.equal(b.ballTrailStrength(0), 0);
  assert.equal(b.ballTrailStrength(b.BALL_TRAIL_STOP), 0);
  assert.equal(b.ballTrailStrength(NaN), 0);
  const mid = (b.BALL_TRAIL_STOP + b.BALL_TRAIL_FULL) / 2;
  assert.ok(b.ballTrailStrength(mid) > 0 && b.ballTrailStrength(mid) < 1);
  assert.ok(b.ballTrailStrength(mid) > b.ballTrailStrength(b.BALL_TRAIL_STOP + 0.1), "fades as it slows");
  assert.equal(b.ballTrailStrength(b.BALL_TRAIL_FULL), 1);
  assert.equal(b.ballTrailStrength(50), 1);
});

test("bomb ball trail: held bomb and live bombs, one pooled mesh, no per-frame allocations", () => {
  assert.match(canvas, /<BallTrail \/>/);
  assert.match(read("src/game/world3d/AuthoredHero.tsx"), /name="heroHeldBomb"/);
  assert.match(read("src/game/world3d/actors.tsx"), /name="heroHeldBomb"/);
  assert.match(ball, /o\.name === "heroHeldBomb"/);
  assert.match(ball, /live\.bombs/);
  assert.match(ball, /live\.holding !== "bomb" && !live\.bombCarry/, "no held trail unless the bomb is in hand");
  assert.match(ball, /buf\.who\[s\]/, "trails follow the same bomb object when the list shifts");
  assert.equal((ball.match(/<mesh /g) ?? []).length, 1, "one mesh");
  const frame = ball.slice(ball.indexOf("useFrame("));
  assert.doesNotMatch(frame, /new (THREE\.|Array|Float32Array|Uint16Array|\[|\{)/, "no allocations inside the frame loop");
    assert.doesNotMatch(frame, /\.shift\(|\.slice\(|\.map\(|setIndex\(|held\.current\.push\((?!o\))/);
});

test("Xbox A drops him from the kite", () => {
  assert.equal(PAD.A, 0);
  const a = mapPadFrame(emptySample(), (() => { const s = emptySample(); s.connected = true; s.buttons[PAD.A] = true; return s; })(), "field", 100, freshHolds(), false).actions;
  assert.deepEqual(a, [{ type: "aHold", held: true }]);
  assert.match(input, /else if \(a\.type === "aHold"\) padAHold\(a\.held\);/);
  assert.match(input, /if \(live\.climbing \|\| live\.ledge \|\| live\.gliding \|\| live\.zipping\) \{\s*pressPadA\(\);/);
  assert.match(aBtn, /if \(live\.climbing \|\| live\.ledge \|\| live\.gliding\) \{\s*queueDrop\(\);/);
  const drop = canvas.slice(canvas.indexOf("if (!freeze && consumeDrop())"));
  assert.match(drop.slice(0, 1600), /if \(live\.gliding\) \{\s*kiteSpent\.current = true;\s*live\.gliding = false;/);
});
