// Run 291 NO_ENEMIES: Payton "take allll of them away ... add new realistic enemies later".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("one switch, off by default, ?enemies=1 brings them back", () => {
  const s = read("src/game/foesSwitch.ts");
  assert.match(s, /export const ENEMIES_ENABLED = false;/);
  assert.match(s, /get\("enemies"\)/);
});

test("nothing hostile mounts while the switch is off", () => {
  const w = read("src/game/world3d/WorldCanvas.tsx");
  for (const tag of ["DriftJellies", "EmberBats", "ForestFoes", "CompendiumFoes", "Foes worldId", "FoeShots"]) {
    const line = w.split("\n").find((l) => l.includes(`<${tag}`));
    assert.ok(line && line.includes("enemiesOn()"), `${tag} waits behind enemiesOn()`);
  }
  const f = read("src/game/world3d/field.ts");
  assert.match(f, /export function fieldActors\(world: WorldId\)[^]*enemiesOn\(\) \? all : \{ \.\.\.all, enemies: \[\] \}/);
  for (const [file, body] of [["ashmaw", "<Wolf"], ["thornmantis", "<Mantis />"], ["brinecoil", "<Serpent />"]]) {
    const s = read(`src/game/world3d/${file}.tsx`);
    assert.ok(s.includes(`enemiesOn() ? ${body}`), `${file} beast waits behind enemiesOn()`);
  }
  const j = read("src/game/world3d/jailQuest.tsx");
  assert.match(j, /enemiesOn\(\) \? <NinjaMan/);
  assert.match(j, /enemiesOn\(\) && \(seen \|\| d < 1\.0\)/);
});

test("kill-to-progress opens by itself: beasts, wardens, Snapjaw room, boss bars, stockade cells", () => {
  const p = read("src/game/world3d/peaceClear.tsx");
  assert.match(p, /setQuest\(quest, 1\)/);
  assert.match(p, /grantHeartContainer\(heart\)/);
  const pl = read("src/game/world3d/puzzleLayer.tsx");
  assert.match(pl, /peaceBosses/);
  assert.match(pl, /markDefeated\(worldId, b\.id\)/);
  assert.match(pl, /bossBeaten \|\| !enemiesOn\(\)\) continue/);
  assert.match(read("src/game/world3d/currentRoom.tsx"), /done \|\| !enemiesOn\(\)/);
  assert.match(read("src/game/world3d/jailQuest.tsx"), /heroInCell\(i\) && !enemiesOn\(\)[^]*setQuest\("jailFree", m\)/);
});
