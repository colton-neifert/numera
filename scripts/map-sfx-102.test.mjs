import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { existsSync, readFileSync, statSync } from "node:fs";

// NUM-102 MAP_SFX: opening / closing the world map plays the dedicated map open / close clips.
const wm = readFileSync("src/game/worldMap.ts", "utf8");
const audio = readFileSync("src/game/audio.ts", "utf8");

describe("NUM-102 map open / close sounds", () => {
  it("the map clips ship in public/game/sfx and are not empty", () => {
    for (const n of ["map-open", "map-close"]) {
      const f = "public/game/sfx/" + n + ".mp3";
      assert.ok(existsSync(f), f);
      assert.ok(statSync(f).size > 3000, f + " too small");
    }
  });
  it("audio exposes mapOpen / mapClose that play the map clips", () => {
    assert.match(audio, /mapOpen: \(\) => \{[\s\S]*?playClip\("map-open"/);
    assert.match(audio, /mapClose: \(\) => \{[\s\S]*?playClip\("map-close"/);
  });
  it("openWorldMap plays the map open sound and closeWorldMap the map close sound", () => {
    const open = wm.slice(wm.indexOf("export function openWorldMap"), wm.indexOf("export function closeWorldMap"));
    const close = wm.slice(wm.indexOf("export function closeWorldMap"), wm.indexOf("export function toggleWorldMap"));
    assert.match(open, /sfx\.mapOpen\(\)/);
    assert.match(close, /sfx\.mapClose\(\)/);
    assert.doesNotMatch(wm, /sfx\.pack(Open|Close)\(\)/);
  });
  it("toggleWorldMap routes through openWorldMap / closeWorldMap", () => {
    assert.match(wm, /export function toggleWorldMap\(\) \{\s*if \(worldMap\.open\) closeWorldMap\(\);\s*else openWorldMap\(\);/);
  });
});
