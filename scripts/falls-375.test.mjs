import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const art = readFileSync(new URL("../src/game/world3d/waterArt.tsx", import.meta.url), "utf8");
const meadow = readFileSync(new URL("../src/game/world3d/meadowArt.tsx", import.meta.url), "utf8");
const canyon = readFileSync(new URL("../src/game/world3d/canyon.tsx", import.meta.url), "utf8");

describe("FALLS_375", () => {
  it("builds a bowed curtain, not a flat wall poster", () => {
    assert.match(art, /export function curtainGeo/);
    assert.match(art, /foot-flared curtain/);
    assert.doesNotMatch(art, /planeGeometry args=\{\[fallW, lipY, 1, 1\]\}/);
  });
  it("puts a hill fall into the Oakstead east stream and a far cliff fall on the canyon wall", () => {
    assert.match(art, /OAK_HILL_FALL/);
    assert.match(art, /x: 79\.4/);
    assert.match(art, /FAR_CLIFF_FALL/);
    assert.match(meadow, /<MeadowFalls \/>/);
    assert.match(canyon, /VolumeFall/);
    assert.match(canyon, /FAR_CLIFF_FALL/);
    assert.match(canyon, /cliffCrestY/);
  });
  it("keeps cheap mist and ripple rings, no particle storm", () => {
    assert.match(art, /length: 8/);
    assert.match(art, /Shimmering ripple rings/);
    assert.doesNotMatch(art, /pointsMaterial/i);
  });
});
