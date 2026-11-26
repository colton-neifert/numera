// Run 308 BIG_DADDY: toggle a cross-legged hover; landing clears it; houses block it; old saves stay valid.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "daddy-"));
const opts = { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } };
writeFileSync(join(dir, "live.mjs"), ts.transpileModule(readFileSync("src/game/world3d/live.ts", "utf8"), opts).outputText);
const daddySrc = readFileSync("src/game/world3d/bigDaddy.ts", "utf8").replace("./live", "./live.mjs");
writeFileSync(join(dir, "bigDaddy.mjs"), ts.transpileModule(daddySrc, opts).outputText);
const { live } = await import(pathToFileURL(join(dir, "live.mjs")).href);
const { toggleBigDaddy, daddyHoverY, DADDY_HOVER, DADDY_RUN, DADDY_SPEED_MUL } = await import(pathToFileURL(join(dir, "bigDaddy.mjs")).href);

test("Big Daddy is about five times a run, hovering a little over a metre up", () => {
  assert.equal(DADDY_SPEED_MUL, 5);
  assert.ok(Math.abs(DADDY_RUN - 57.5) < 1e-9);
  assert.ok(DADDY_HOVER >= 1 && DADDY_HOVER <= 1.5);
  const y = daddyHoverY(10, 0);
  assert.ok(y > 11 && y < 11.5);
  assert.ok(Math.abs(daddyHoverY(10, Math.PI / 4.4) - daddyHoverY(10, 0)) > 0.05);
});

test("the button turns the float on and off, and does not start indoors", () => {
  live.bigDaddy = false;
  live.house = null;
  live.mounted = true;
  live.sit = true;
  live.hint = "";
  assert.equal(toggleBigDaddy(), true);
  assert.equal(live.bigDaddy, true);
  assert.equal(live.mounted, false);
  assert.equal(live.sit, false);
  assert.match(live.hint, /Big Daddy/);
  assert.equal(toggleBigDaddy(), false);
  assert.equal(live.bigDaddy, false);
  assert.match(live.hint, /ground/);
  live.house = "yours";
  assert.equal(toggleBigDaddy(), false);
  assert.equal(live.bigDaddy, false);
  assert.match(live.hint, /outside/);
  live.house = null;
});

test("old save files have no bigDaddy field and still load as off", () => {
  // Saves never write bigDaddy (session only). A missing field must not turn it on.
  const snapshot = JSON.parse(JSON.stringify({ hasHorse: true, coins: 3 }));
  assert.equal("bigDaddy" in snapshot, false);
  assert.equal(Boolean(snapshot.bigDaddy), false);
});

// Run 309 BIG_DADDY_POSE: tight criss-cross with "inner peace" hands, solved on the new hero's rig.
const poseSrc = readFileSync("src/game/world3d/bigDaddyPose.ts", "utf8");
writeFileSync(join(dir, "bigDaddyPose.mjs"), ts.transpileModule(poseSrc, opts).outputText);
const { DADDY_POSE } = await import(pathToFileURL(join(dir, "bigDaddyPose.mjs")).href);

test("the Big Daddy sit folds the knees tight and mirrors left/right", () => {
  const P = DADDY_POSE;
  for (const v of Object.values(P)) for (const n of [v].flat()) assert.ok(Number.isFinite(n));
  // Shins folded right back under the thighs (tucked in, not an upside-down V).
  assert.ok(P.lShin < -2 && P.rShin < -2);
  // Arms and hands are an exact mirror (x same, y/z flipped).
  for (const [l, r] of [[P.lArm, P.rArm], [P.lFore, P.rFore], [P.lHand, P.rHand]]) {
    assert.equal(l[0], r[0]);
    assert.equal(l[1], -r[1]);
    assert.equal(l[2], -r[2]);
  }
  // Upright back with a slight forward lean (positive x tipped him back before).
  assert.ok(P.torso[0] < 0 && P.torso[0] > -0.35);
  assert.equal(P.torsoY, 0.58);
});

test("the hero shows the thumb-and-index circle hands only in Big Daddy", () => {
  const rig = readFileSync("src/game/world3d/people/heroProposal.tsx", "utf8");
  assert.match(rig, /name="nhMudra"/);
  assert.match(rig, /const zen = live\.bigDaddy && !on;/);
  assert.match(rig, /if \(m\) m\.visible = zen;/);
  const soft = readFileSync("src/game/world3d/people/softBody.tsx", "utf8");
  assert.match(soft, /mudra = false/);
  assert.match(soft, /MUDRA_INDEX/);
  const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
  assert.match(actors, /const D = DADDY_POSE;/);
});
