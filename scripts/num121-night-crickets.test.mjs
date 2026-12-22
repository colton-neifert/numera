// NUM-121: night birds swap for crickets (Kal: "There shouldn't be birds and stuff. At night, there should be crickets").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import {
  birdSongAmt,
  cricketAmt,
  dayCritterAmt,
  dayCritterLift,
  DAY_CRITTER_LEAVE,
  DAY_CRITTER_GONE,
} from "../src/game/nightCritters.ts";

const src = (p) => readFileSync(new URL("..", import.meta.url).pathname + p, "utf8");
const steps = Array.from({ length: 101 }, (_, i) => i / 100);

test("daytime critters are fully out by day, leave over dusk 0.3..0.62 and are gone all night", () => {
  assert.equal(DAY_CRITTER_LEAVE, 0.3);
  assert.equal(DAY_CRITTER_GONE, 0.62);
  for (const d of [0, 0.1, 0.2, 0.3]) assert.equal(dayCritterAmt(d), 1, "day " + d);
  for (const d of [0.62, 0.7, 0.85, 1]) assert.equal(dayCritterAmt(d), 0, "night " + d);
  assert.ok(dayCritterAmt(0.46) > 0.3 && dayCritterAmt(0.46) < 0.7, "mid-dusk part way out");
  for (let i = 1; i < steps.length; i++) assert.ok(dayCritterAmt(steps[i]) <= dayCritterAmt(steps[i - 1]) + 1e-12, "monotone");
  assert.equal(dayCritterLift(0), 0);
  assert.ok(dayCritterLift(1) > 5, "birds climb away toward their roost");
});

test("daytime birdsong fades completely out at night; crickets fade in at dusk and out at dawn", () => {
  for (const d of [0, 0.1, 0.25]) assert.equal(birdSongAmt(d), 1);
  for (const d of [0.6, 0.8, 1]) assert.equal(birdSongAmt(d), 0, "birds silent at night " + d);
  for (const d of [0, 0.2, 0.35]) assert.equal(cricketAmt(d), 0, "no crickets by day " + d);
  for (const d of [0.7, 0.85, 1]) assert.equal(cricketAmt(d), 1, "crickets all night " + d);
  // crossfade at dusk: both audible somewhere in between
  assert.ok(steps.some((d) => birdSongAmt(d) > 0.1 && cricketAmt(d) > 0.1), "dusk crossfade");
  for (let i = 1; i < steps.length; i++) {
    assert.ok(birdSongAmt(steps[i]) <= birdSongAmt(steps[i - 1]) + 1e-12);
    assert.ok(cricketAmt(steps[i]) >= cricketAmt(steps[i - 1]) - 1e-12);
  }
  // dawn is the same curve read backwards (dusk falls 1 -> 0), so symmetric behaviour
  assert.equal(cricketAmt(NaN), 0);
  assert.equal(birdSongAmt(NaN), 1);
});

test("daytime birds and butterflies are hidden at night", () => {
  const alive = src("src/game/world3d/alivePlay.tsx");
  assert.match(alive, /<DayCritters>\s*<BirdFlush \/>\s*<GroundBirds \/>\s*<\/DayCritters>/, "meadow ground birds + woods burst birds");
  assert.match(alive, /dayCritterAmt\(live\.dusk\) > 0\.5/, "woods birds do not burst out at night");
  const secrets = src("src/game/world3d/secrets.tsx");
  for (const c of ["TownFlock", "Butterflies", "TownBirds", "FenceBirds", "PathButterfly", "HomeBirds"]) {
    assert.match(secrets, new RegExp("<DayCritters>\\s*<" + c + " />\\s*</DayCritters>"), c + " wrapped");
  }
  assert.match(src("src/game/world3d/yardPlay.tsx"), /<DayCritters>\s*<Butterflies \/>\s*<\/DayCritters>/, "yard butterflies");
  const moments = src("src/game/world3d/moments.tsx");
  assert.match(moments, /flyG\.current\.visible = dayCritterAmt\(live\.dusk\) > 0\.01/, "village butterflies");
  assert.match(src("src/game/world3d/island/coastArt.tsx"), /dayBirds <= 0\.01/, "shore gulls");
  assert.match(src("src/game/world3d/hiddenLands.tsx"), /bird\.current\.visible = dayBird > 0\.01/, "hidden-lands bird");
  assert.match(src("src/game/world3d/wowPlay.tsx"), /birds\.current\.visible = dayBirds > 0\.01/, "Elder Oak birds");
  const wrap = src("src/game/world3d/dayCritters.tsx");
  assert.match(wrap, /o\.visible = a > 0\.01/);
  assert.match(wrap, /dayCritterAmt\(live\.dusk\)/);
});

test("night owls, fireflies and night glow bugs are kept", () => {
  for (const f of [
    "src/game/world3d/nightLife.tsx",
    "src/game/world3d/fieldPlay.tsx",
    "src/game/world3d/darkWoods.tsx",
    "src/game/world3d/whistleFireflies.tsx",
  ]) {
    const s = src(f);
    assert.doesNotMatch(s, /dayCritterAmt|DayCritters/, f + " not hidden by the daytime-critter rule");
  }
  assert.match(src("src/game/world3d/nightLife.tsx"), /<Fireflies \/>/);
  assert.match(src("src/game/world3d/secrets.tsx"), /function NightOwl\(/);
  assert.doesNotMatch(src("src/game/world3d/secrets.tsx"), /<DayCritters>\s*<NightOwl/);
});

test("ambience.ts uses the dusk/dawn crossfade curves for birds and crickets", () => {
  const a = src("src/game/ambience.ts");
  assert.match(a, /import \{ birdSongAmt, cricketAmt \} from "\.\/nightCritters"/);
  assert.match(a, /const day = birdSongAmt\(night\);/);
  assert.match(a, /const deep = cricketAmt\(night\);/);
  assert.match(a, /setLoop\("amb-birds", outdoor && !raining \? 0\.42 \* day : 0\)/);
  assert.match(a, /setLoop\("amb-crickets", outdoor \? 0\.4 \* deep : 0\)/);
  assert.doesNotMatch(a, /night - 0\.55\) \/ 0\.25/, "old late-night-only cricket ramp removed");
});

test("night cricket loop is present, a real MP3, mono ~64 kbps, 10-14 s", () => {
  const p = new URL("../public/game/sfx/amb-crickets.mp3", import.meta.url).pathname;
  const buf = readFileSync(p);
  assert.ok(statSync(p).size > 40000, "non-empty");
  const id3 = buf.subarray(0, 3).toString() === "ID3";
  const off = id3 ? 10 + ((buf[6] << 21) | (buf[7] << 14) | (buf[8] << 7) | buf[9]) : 0;
  assert.equal(buf[off], 0xff, "frame sync");
  assert.equal(buf[off + 1] & 0xe0, 0xe0, "frame sync");
  const brIdx = buf[off + 2] >> 4;
  const rates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  assert.equal(rates[brIdx], 64, "64 kbps");
  const mode = buf[off + 3] >> 6;
  assert.equal(mode, 3, "mono");
  const kbps = rates[brIdx];
  const secs = ((buf.length - off) * 8) / (kbps * 1000);
  assert.ok(secs >= 10 && secs <= 14.1, "loop length " + secs);
});
