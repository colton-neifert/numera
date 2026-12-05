// Run 406 DASH_LAND: the Dash burst always ends on the far pad (a slow frame rate used to leave the hero short, in the ravine).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("Run 406: stepMagic snaps the hero to the dash destination once the burst ends", () => {
  const s = readFileSync("src/game/skills.ts", "utf8");
  assert.match(s, /if \(c\.t >= DASH_S && !c\.landed\) \{\s*c\.landed = true;\s*live\.x = c\.toX;\s*live\.z = c\.toZ;/);
  assert.match(readFileSync("src/game/world3d/dashRules.ts", "utf8"), /landed\?: boolean;/);
});
