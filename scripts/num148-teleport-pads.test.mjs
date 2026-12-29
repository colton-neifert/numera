// NUM-148: teleport arrivals land on a pad, which launches the hero high; walking onto a pad does nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "tp148-"));
const tx = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "waystoneRules.js"), tx("src/game/world3d/island/waystoneRules.ts"));
writeFileSync(join(dir, "p.mjs"), tx("src/game/world3d/island/teleportPadRules.ts").replace('"./waystoneRules"', '"./waystoneRules.js"'));
const P = await import(pathToFileURL(join(dir, "p.mjs")).href);
const W = await import(pathToFileURL(join(dir, "waystoneRules.js")).href);

test("NUM-148: one pad at every waystone arrival spot", () => {
  assert.equal(P.TELEPORT_PADS.length, W.WAYSTONES.length);
  for (const w of W.WAYSTONES) {
    const a = W.arriveAt(w);
    const p = P.padAtArrival(a.x, a.z);
    assert.ok(p && p.id === w.id, w.id);
  }
});

test("NUM-148: a spot that is not a teleport arrival has no pad launch", () => {
  const w = W.WAYSTONES[0];
  assert.equal(P.padAtArrival(w.x, w.z), null); // standing at the stone itself
  assert.equal(P.padAtArrival(0, 0), null);
});

test("NUM-148: the launch goes really high (about 60 m) and the spring wobbles then settles", () => {
  const h = (P.LAUNCH_VY * P.LAUNCH_VY) / (2 * 48);
  assert.ok(h > 50, "peak " + h);
  assert.equal(P.springStretch(-1), 0);
  assert.equal(P.springStretch(P.SPRING_S + 0.1), 0);
  let ups = 0, prev = 0, dirn = 0;
  for (let t = 0.2; t < P.SPRING_S; t += 0.02) {
    const v = P.springStretch(t);
    const d = Math.sign(v - prev);
    if (d && dirn && d !== dirn) ups++;
    if (d) dirn = d;
    prev = v;
  }
  assert.ok(ups >= 4, "bounces " + ups);
  assert.equal(P.springFade(P.SPRING_S + 0.1), 0);
});

test("NUM-148: the launch is only wired to teleport arrivals, and letting go of jump does not cut it", () => {
  const cine = readFileSync("src/game/world3d/shortCine.tsx", "utf8");
  assert.match(cine, /phase = "launch"/);
  assert.match(cine, /live\.springPop = LAUNCH_VY/);
  assert.match(cine, /NUM111_CLIPS\.hopBoing/);
  const pads = readFileSync("src/game/world3d/island/teleportPads.tsx", "utf8");
  assert.doesNotMatch(pads, /springPop|launchFromPad/); // standing on a pad never launches
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /!live\.horseAuto && !live\.padRise/);
});

test("NUM-148: the arrive step does not run again during the launch phase (it would reset the 0.9 s wait)", () => {
  const cine = readFileSync("src/game/world3d/shortCine.tsx", "utf8");
  assert.match(cine, /if \(c\.kind === "teleport" && c\.phase !== "launch"\) \{/);
});
