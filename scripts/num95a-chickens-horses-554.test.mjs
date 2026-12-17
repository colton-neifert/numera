// Run 554A (NUM-95 wave 1, Kal): slower kite + sword lock, village chicken clucks, campfire bare ground, mill
// footing, the hero shadow pinned to the ground in a jump / backflip (t1603u), and no coins from cut grass (t1604u).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as R from "../src/game/world3d/num95Rules.ts";
import { GLIDE_SPEED_MUL, GLIDE_SINK } from "../src/game/world3d/glideRules.ts";

const read = (p) => readFileSync(p, "utf8");
const canvas = read("src/game/world3d/WorldCanvas.tsx");

test("kite: noticeably slower and gentler", () => {
  assert.ok(GLIDE_SPEED_MUL >= 1.55 && GLIDE_SPEED_MUL <= 1.65);
  assert.ok(GLIDE_SINK >= 2.5 && GLIDE_SINK <= 2.6);
});

test("sword is locked on a horse, on the kite, on a pig, on the raft and while holding a chicken", () => {
  const base = { mounted: false, gliding: false, carryHen: false, pigRide: 0, raft: -1 };
  assert.equal(R.swordLocked(base), false);
  for (const o of [{ mounted: true }, { gliding: true }, { carryHen: true }, { pigRide: 2 }, { raft: 0 }]) assert.equal(R.swordLocked({ ...base, ...o }), true, JSON.stringify(o));
  assert.match(canvas, /const swordLock = swordLocked\(/);
  assert.match(canvas, /meleeGear\(\)\) && !swordLock\)/);
});

test("village hens are heard across the village", () => {
  assert.equal(R.chickenHearR(0), 16);
  assert.ok(R.chickenHearR(1) >= 36);
  assert.ok(R.chickenCluckGap(1, 1) < R.chickenCluckGap(0, 0) + 3);
  assert.match(read("src/game/ambience.ts"), /chickenHearR\(s\.village\)/);
});

test("campfires: ~3.2 m bare disc round every fire", () => {
  const d = R.campfireDiscs([{ x: 1, z: 2 }, { x: NaN, z: 0 }]);
  assert.deepEqual(d, [{ x: 1, z: 2, r: 3.2 }]);
  assert.match(read("src/game/world3d/meadowArt.tsx"), /campfireDiscs\(\[\.\.\.CAMPS, FIRE_PIT, CAMP_AT, WAY_FIRE\]\)/);
});

test("field mill has a buried footing (no hover from afar)", () => {
  assert.match(read("src/game/world3d/oakField.tsx"), /name="millFooting"/);
});

test("hero shadow stays on the ground during a jump / backflip and shrinks + fades with height", () => {
  for (const feet of [0.5, 1.5, 3, 6]) {
    const s = R.heroShadow(10, 10 + feet);
    assert.ok(Math.abs(s.y - 10.03) < 1e-9, `shadow at ground+0.03, not at the feet (feet +${feet})`);
  }
  const lo = R.heroShadow(0, 0.5);
  const hi = R.heroShadow(0, 4);
  assert.ok(hi.scale < lo.scale && hi.opacity < lo.opacity);
  const a = read("src/game/world3d/actors.tsx");
  assert.match(a, /heroShadow\(gy, _shFeet\.y\)/);
  assert.match(a, /par\.worldToLocal\(_shPos\)/);
  assert.match(a, /\(!live\.grounded \|\| Boolean\(live\.hop\)\)/);
});

test("cutting grass drops zero coins or gems", () => {
  assert.equal(R.GRASS_CUT_COINS, 0);
  assert.equal(R.GRASS_CUT_GEMS, 0);
  const lg = read("src/game/world3d/longGrass.tsx");
  assert.doesNotMatch(lg, /addCoins/);
  assert.doesNotMatch(lg, /A coin in the grass/);
  assert.doesNotMatch(read("src/game/world3d/lush/grass.tsx"), /kind: "coin"/);
  const ma = read("src/game/world3d/meadowArt.tsx");
  assert.doesNotMatch(ma, /plain tufts give coins/);
  const sec = read("src/game/world3d/secrets.tsx");
  const cut = sec.slice(sec.indexOf("function CutGrass"), sec.indexOf("function CutGrass") + 2500);
  assert.doesNotMatch(cut, /addCoins|pay\(/);
});

test("campfires: no boulder or scattered rock within ~4 m of any fire (Kal t1610u)", async () => {
  assert.equal(R.CAMPFIRE_ROCK_CLEAR, 4.0);
  const fires = [{ x: 0, z: 0 }];
  assert.equal(R.onCampfire(3.9, 0, fires), true);
  assert.equal(R.onCampfire(4.1, 0, fires), false);
  assert.equal(R.onCampfire(4.5, 0, fires, 1.2), true, "a big boulder's edge counts");
  const F = read("src/game/world3d/field.ts");
  assert.match(F, /return list\.filter\(\(r\) => !onCampfire\(r\.x, r\.z, fires, rockRadius\(r\.s\)\)\)/);
  assert.match(F, /\.\.\.CAMPS\.map\(\(c\) => \(\{ x: c\.x, z: c\.z \}\)\), vPull\(VX, VZ \+ 8\), CAMP_AT, WAY_FIRE/);
  assert.match(read("src/game/world3d/island/islandRocks.tsx"), /filter\(\(r\) => !onCampfire\(r\.x, r\.z, FIRES\)\)/);
});

