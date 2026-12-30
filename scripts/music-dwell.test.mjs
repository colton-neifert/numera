// Music boundary dwell: flickering between two beds must not restart the music; a steady new bed switches
// after the dwell, danger switches at once. music.ts is bundled with esbuild and run without Web Audio
// (ac() returns null), so only the bed bookkeeping is exercised. music.ts and live.ts are transpiled with the
// project's TypeScript into a temp dir.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

async function loadMusic() {
  const dir = mkdtempSync(join(tmpdir(), "music-"));
  const js = (path) => ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  writeFileSync(join(dir, "live.mjs"), js("src/game/world3d/live.ts"));
  writeFileSync(join(dir, "score.mjs"), js("src/game/score/score.ts"));
  writeFileSync(join(dir, "engine.mjs"), js("src/game/score/engine.ts").replace(/from ["']\.\/score["']/, 'from "./score.mjs"'));
  writeFileSync(
    join(dir, "music.mjs"),
    js("src/game/music.ts")
      .replace(/from ["']\.\/world3d\/live["']/, 'from "./live.mjs"')
      .replace(/from ["']\.\/score\/engine["']/, 'from "./engine.mjs"')
      .replace(/from ["']\.\/score\/score["']/, 'from "./score.mjs"')
      .replace(/from ["']\.\/clipMusic["']/, 'from "./clipMusic.mjs"')
      .replace(/from ["']\.\/indoorMusic["']/, 'from "./indoorMusic.mjs"')
      .replace(/from ["']\.\/areaMusic["']/, 'from "./areaMusic.mjs"')
      .replace(/from ["']\.\/ambience["']/, 'from "./ambience.mjs"')
      .replace(/from ["']\.\/musicMix["']/, 'from "./musicMix.mjs"').replace(/from ["']\.\/villageMusic["']/, 'from "./villageMusic.mjs"')
      .replace(/from ["']\.\/world3d\/soldiers\/soldierAlert["']/, 'from "./soldierAlert.mjs"')
      .replace(/from ["']\.\/store["']/, 'from "./storeStub.mjs"'),
  );
  writeFileSync(
    join(dir, "clipMusic.mjs"),
    js("src/game/clipMusic.ts")
      .replace(/from ["']\.\/ambienceSched["']/, 'from "./ambienceSched.mjs"')
      .replace(/from ["']\.\/musicMix["']/, 'from "./musicMix.mjs"').replace(/from ["']\.\/villageMusic["']/, 'from "./villageMusic.mjs"'),
  );
  writeFileSync(join(dir, "indoorMusic.mjs"), js("src/game/indoorMusic.ts"));
  writeFileSync(join(dir, "areaMusic.mjs"), "export function areaMusicHere(){return null} export function villageTimeMusic(){return null}");
  writeFileSync(join(dir, "musicMix.mjs"), js("src/game/musicMix.ts"));
  writeFileSync(join(dir, "villageMusic.mjs"), js("src/game/villageMusic.ts"));
  writeFileSync(join(dir, "soldierAlert.mjs"), js("src/game/world3d/soldiers/soldierAlert.ts"));
  writeFileSync(join(dir, "storeStub.mjs"), 'export const useGame = { getState: () => ({ combat: null, doorQuiz: null, screen: "overworld" }) };');
  writeFileSync(join(dir, "ambienceSched.mjs"), js("src/game/ambienceSched.ts"));
  writeFileSync(join(dir, "live.mjs"), js("src/game/world3d/live.ts"));
  writeFileSync(
    join(dir, "ambience.mjs"),
    js("src/game/ambience.ts").replace(/from ["']\.\/audio["']/, 'from "./audioStub.mjs"').replace(/from ["']\.\/world3d\/live["']/, 'from "./live.mjs"')
      .replace(/from ["']\.\/nightCritters["']/, 'from "./nightCritters.mjs"'), // NUM-121 dusk/dawn bird + cricket curves
  );
  writeFileSync(join(dir, "nightCritters.mjs"), js("src/game/nightCritters.ts"));
  writeFileSync(join(dir, "audioStub.mjs"), "export function loadClip(){return Promise.resolve(null)} export function playClip(){}");
  return import(pathToFileURL(join(dir, "music.mjs")).href);
}

let clock = 0;
globalThis.performance = { now: () => clock };

test("boundary flicker does not switch beds; a steady bed does after the dwell; battle is immediate", async () => {
  const m = await loadMusic();
  clock = 0;
  m.setScene({ bed: "field", now: true });
  assert.equal(m.currentBed(), "field");
  // Walk the village edge: town/field alternate every 400 ms for 6 s.
  for (let i = 0; i < 15; i++) {
    clock += 400;
    m.setScene({ bed: i % 2 ? "field" : "town" });
    assert.equal(m.currentBed(), "field", `flicker switched at step ${i}`);
  }
  // Step into town and stay.
  for (let i = 0; i < 5; i++) {
    clock += 400;
    m.setScene({ bed: "town" });
  }
  assert.equal(m.currentBed(), "town");
  // A fight starts: immediate.
  clock += 400;
  m.setScene({ bed: "battle" });
  assert.equal(m.currentBed(), "battle");
  // Fight flickers off for a moment: stays on battle.
  clock += 400;
  m.setScene({ bed: "town" });
  assert.equal(m.currentBed(), "battle");
  // Dusk hovering at the threshold keeps whichever it is on.
  m.setScene({ bed: "field", now: true });
  for (let i = 0; i < 10; i++) {
    clock += 400;
    m.setScene({ bed: "field", night: i % 2 ? 0.5 : 0.58 });
  }
  assert.notEqual(m.currentBed(), "town");
});
