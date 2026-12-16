import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const src = (p) => readFileSync(new URL("../src/game/world3d/" + p, import.meta.url), "utf8");

describe("FADES_482", () => {
  it("home-wood south log no longer fades on the island", () => {
    assert.match(src("forestPocket.tsx"), /if \(!ISLAND_ON && inside && !live\.realmWarp && dDeep < 1\.15\)/);
  });
  it("Field gaps into Waystone Hollow no longer fade on the island", () => {
    const w = src("waystone.tsx");
    assert.match(w, /farOpenNow && !live\.mounted && !ISLAND_ON/);
    assert.match(w, /if \(!ISLAND_ON && out < 0\.9 && out > -3/);
  });
  it("Oldroot Field mouth is sealed and does not fade on the island", () => {
    assert.match(src("realms.tsx".replace(".tsx", ".ts")), /if \(ISLAND_ON && m === MOUTH_HOME\) continue;/);
    assert.match(src("realms.ts"), /sealed Field mouth is solid rock/);
    assert.match(src("oldroot.tsx"), /old Field mouth is sealed with fallen rock/);
  });
});
