// Run 330 GRASS_FIRE: fire arrows set grass alight — bounded spread, black char, regrowth, safe towns (pure rules).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "fire-"));
writeFileSync(join(dir, "r.mjs"), ts.transpileModule(readFileSync("src/game/world3d/grassFireRules.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText);
const R = await import(pathToFileURL(join(dir, "r.mjs")).href);

test("Run 330: grass catches only where it grows, never in towns or water", () => {
  assert.ok(R.igniteRadius(0.9, false, false) >= 3.5);
  assert.ok(R.igniteRadius(0.9, false, false) <= 7);
  assert.equal(R.igniteRadius(0.1, false, false), 0, "bare ground");
  assert.equal(R.igniteRadius(1, true, false), 0, "town safe");
  assert.equal(R.igniteRadius(1, false, true), 0, "water");
});

test("Run 330: the flame ring spreads out to its max, burns out, the char fades back to grass", () => {
  const b = { x: 0, z: 0, t: 0, maxR: 6 };
  assert.ok(R.burnRing(b) >= R.MIN_R && R.burnHeat(b) === 0);
  b.t = R.SPREAD_S * 0.5;
  const mid = R.burnRing(b);
  assert.ok(mid > R.MIN_R && mid < 6 && R.burnHeat(b) === 1);
  b.t = R.SPREAD_S;
  assert.ok(Math.abs(R.charR(b) - 6) < 1e-9, "never past max radius");
  b.t = R.SPREAD_S + 2;
  assert.equal(R.burnHeat(b), 0, "burned out");
  assert.equal(R.charAmt(b), 1, "still black");
  b.t = (R.SPREAD_S + R.REGROW_S) / 2 + 5;
  assert.ok(R.charAmt(b) > 0 && R.charAmt(b) < 1, "growing back");
  b.t = R.REGROW_S + 1;
  assert.equal(R.charAmt(b), 0, "grown back");
});

test("Run 330: at most MAX_BURNS fires, and no stacking on a fire that is still burning", () => {
  const list = [];
  assert.ok(R.addBurn(list, 0, 0, 5));
  assert.equal(R.addBurn(list, 0.5, 0, 5), false, "same spot while burning");
  for (let i = 1; i < 20; i++) R.addBurn(list, i * 50, 0, 5);
  assert.equal(list.length, R.MAX_BURNS);
});

test("Run 330: fire arrows are wired: wand phrase, grass shader burns, meadow mounts the fire", () => {
  const wand = readFileSync("src/game/wandCommands.ts", "utf8");
  assert.match(wand, /fire\\s\*arrows\?/);
  const grass = readFileSync("src/game/world3d/lush/grass.tsx", "utf8");
  assert.match(grass, /uBurns/);
  assert.match(readFileSync("src/game/world3d/meadowArt.tsx", "utf8"), /<GrassFire \/>/);
  const fire = readFileSync("src/game/world3d/grassFire.tsx", "utf8");
  assert.match(fire, /townSafe/);
  assert.match(fire, /inMarketZone/);
});
