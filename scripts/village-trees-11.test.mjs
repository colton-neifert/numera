// NUM-11 (Kal): the weird banana plant / tall green blade plant in the little village (Oakstead) is replaced by a
// normal leafy oak tree, and the bananas still hang there and can still be picked.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const pp = readFileSync("src/game/world3d/pantryPlay.tsx", "utf8");

test("the village banana spot is the Oakstead one beside the fire pit", () => {
  assert.match(pp, /export const VILLAGE_BANANA = 2;/);
  assert.match(pp, /\{ x: FIRE_PIT\.x - 9\.5, z: FIRE_PIT\.z \+ 5\.5, yaw: 1\.2 \}/);
});

test("the village spot renders a normal leafy oak (LushTree), not the flat banana-blade plant", () => {
  assert.match(pp, /import \{ LushTree \} from "\.\/lush\/trees";/);
  const start = pp.indexOf("if (i === VILLAGE_BANANA) {");
  assert.ok(start > 0, "village branch exists");
  const end = pp.indexOf("\n  }\n", start);
  const branch = pp.slice(start, end);
  assert.match(branch, /<LushTree kind="oak"/);
  assert.match(branch, /name="villageBananaTree"/);
  assert.doesNotMatch(branch, /boxGeometry args=\{\[0\.7, 0\.04, 2\.0\]\}/, "no flat banana blades");
  assert.doesNotMatch(branch, /cylinderGeometry args=\{\[0\.16, 0\.24, 2\.6, 7\]\}/, "no banana-plant trunk");
  // The old blade plant is still only the fallback for the two home-wood plants, after the village branch returns.
  const blades = pp.indexOf("boxGeometry args={[0.7, 0.04, 2.0]}");
  // NUM-88: the old blade plant is gone entirely (replaced by the curved banana palm), which is fine too.
  assert.ok(blades < 0 || blades > end, "blade leaves come after the village early-return");
});

test("bananas still hang on the village tree and picking is unchanged", () => {
  const start = pp.indexOf("if (i === VILLAGE_BANANA) {");
  const branch = pp.slice(start, pp.indexOf("\n  }\n", start));
  assert.match(branch, /<group ref=\{bunch\}/);
  // NUM-88: the straight capsule bananas became a curved banana bunch (bananaPalm.ts bananaBunchGeo).
  assert.match(branch, /<mesh geometry=\{VBUNCH\}/);
  assert.match(pp, /bunch\.current\.visible = pantryState\.banana\[i\] === 0;/);
  assert.match(pp, /BANANAS\.forEach/);
  assert.match(pp, /useGame\.getState\(\)\.addPantry\("banana", n\)/);
  assert.match(pp, /BANANAS\.map\(\(b, i\) =>/);
});
