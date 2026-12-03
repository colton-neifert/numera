// Run 387 FLOWER_POSE: the crouch-grab is slower (about 1.8× the old 0.5 s), eases in and out, and every setter uses GRAB_T.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "grab-"));
writeFileSync(join(dir, "g.mjs"), ts.transpileModule(readFileSync("src/game/world3d/grabPose.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const G = await import(pathToFileURL(join(dir, "g.mjs")).href);

test("Run 387: grab lasts about 1.5–2× the old 0.5 s", () => {
  assert.ok(G.GRAB_T >= 0.75 && G.GRAB_T <= 1.1, `GRAB_T=${G.GRAB_T}`);
});

test("Run 387: bend eases in, holds, eases out, and is 0 at both ends", () => {
  assert.equal(G.grabBend(G.GRAB_T), 0);
  assert.equal(G.grabBend(0), 0);
  assert.equal(G.grabBend(-1), 0);
  const mid = G.grabBend(G.GRAB_T / 2);
  assert.ok(mid > 0.98 && mid <= 1, `mid ${mid}`);
  const early = G.grabBend(G.GRAB_T * 0.9);
  const late = G.grabBend(G.GRAB_T * 0.1);
  assert.ok(early > 0.05 && early < 0.6, `ease in ${early}`);
  assert.ok(late > 0.05 && late < 0.6, `ease out ${late}`);
  assert.ok(G.grabBend(G.GRAB_T * 0.85) < G.grabBend(G.GRAB_T * 0.7), "still rising in the first third");
});

test("Run 387: pose and all grabT setters share GRAB_T, none still hard-code 0.5 s", () => {
  const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
  assert.match(actors, /grabBend\(live\.grabT\)/);
  assert.doesNotMatch(actors, /live\.grabT \/ 0\.5/);
  for (const f of ["src/game/world3d/pantryPlay.tsx", "src/game/world3d/townLife.tsx", "src/game/world3d/n64.tsx"]) {
    const s = readFileSync(f, "utf8");
    assert.match(s, /live\.grabT = GRAB_T/);
    assert.doesNotMatch(s, /live\.grabT = 0\.5/);
  }
});

test("Run 388: stoop bows FORWARD (hero faces -z: torso/root pitch negative, arms/thighs forward, shins fold back)", () => {
  const P = G.GRAB_POSE;
  assert.ok(P.torso < -0.4 && P.root < 0, `torso=${P.torso} root=${P.root}`);
  assert.ok(P.rArm > 0.8 && P.lArm > 0, "arms reach forward/down in front");
  assert.ok(P.lThigh > 0 && P.rThigh > 0 && P.lShin < 0 && P.rShin < 0, "knees bend like a stoop");
  const src = readFileSync("src/game/world3d/actors.tsx", "utf8");
  const i = src.indexOf("const f = grabBend(live.grabT);");
  const seg = src.slice(i, i + 1400);
  assert.ok(seg.includes("GRAB_POSE.torso * f") && seg.includes("GRAB_POSE.root * f"), "actors uses GRAB_POSE");
  assert.ok(!/torso\.current\.rotation\.set\(0\.\d+ \* f/.test(seg), "no positive (lean-back) torso pitch");
});

test("Run 398: the stoop is deeper (hips sink, knees bend more) and actors uses GRAB_DROP", () => {
  assert.ok(G.GRAB_DROP >= 0.3 && G.GRAB_DROP <= 0.4);
  assert.ok(G.GRAB_POSE.lShin <= -1.3 && G.GRAB_POSE.torso < 0 && G.GRAB_POSE.rArm > 1.25);
  assert.match(readFileSync("src/game/world3d/actors.tsx", "utf8"), /-GRAB_DROP \* f/);
});
