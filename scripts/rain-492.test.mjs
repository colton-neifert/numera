import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const cliff = read("src/game/world3d/cliffPlay.ts");
const world = read("src/game/world3d/WorldCanvas.tsx");
const secrets = read("src/game/world3d/secrets.tsx");

describe("RAIN_492 rain slip and visible rain", () => {
  it("rain is on while rainT runs or during the scheduled storm", () => {
    assert.match(world, /live\.raining = storm \|\| \(live\.rainT > 0 && !live\.house && !live\.dungeon\);/);
  });

  it("on cliffs in the rain, after a little climbing his hands slip and he falls", () => {
    assert.match(cliff, /if \(live\.raining && !cliff\.leap && r\.kind !== "top" && r\.kind !== "bottom"\) \{[\s\S]{0,400}if \(wetRise > wetLimit\) \{[\s\S]{0,400}return "fall";/);
  });

  it("on walls, rocks and props in the rain he slides back a bit, then can try again", () => {
    assert.match(cliff, /if \(live\.raining && S\.slideT <= 0 && v > 0\) \{[\s\S]{0,300}if \(S\.wet > S\.wetLimit\) \{[\s\S]{0,200}S\.slideT = SLIDE_T;/);
  });

  it("the rain streaks are drawn in the meadow while it rains", () => {
    assert.match(secrets, /export function RainFall\(\)/);
    assert.match(secrets, /const on = \(live\.rainT > 0 \|\| live\.raining\) && !live\.house;/);
    assert.match(world, /import \{ HiddenSecrets, RainFall, TreasureChest \} from "\.\/secrets";/);
    assert.match(world, /\{worldId === "meadow" \? <RainFall \/> : null\}/);
  });

  it("after pulling up onto the abandoned cart, forward is ignored for a moment so he stays on top", () => {
    assert.match(cliff, /\} else if \(kind === "prop"\) \{[\s\S]{0,700}live\.grounded = true;[\s\S]{0,300}live\.crestT = 0\.45;/);
  });

  it("no QA hook left in the climb code", () => {
    assert.doesNotMatch(cliff, /__qaClimb/);
  });
});
