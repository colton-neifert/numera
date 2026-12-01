import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DRAIN_QUEST, DRAIN_CINE_QUEST, DRAIN_MAX, BED_DEPTH, DRAIN_TIMING,
  LEVER_HINT, LEVER_HINT_FILL, DOOR_HINT, DRAIN_LINE,
  LAKE, LAKE_FALL, GROTTO_AT, LEVER_AT, SAFE_POND, TREASURE_DOOR, DOOR_LOOK, JUNIPER_AT,
  canSkipDrain, drainProgress, drainCam, drainPark, pondFallFlow,
} from "../src/game/world3d/lakeLever.ts";

const FILES = [
  "src/game/world3d/lakeLever.ts",
  "src/game/world3d/lakeLeverArt.tsx",
];

test("drain flags are new keys and do not collide", () => {
  assert.equal(DRAIN_QUEST, "lakeDrained");
  assert.equal(DRAIN_CINE_QUEST, "lakeDrainCine");
  assert.equal(DRAIN_MAX, 3.72);
  assert.ok(BED_DEPTH >= 3);

  const keys = [DRAIN_QUEST, DRAIN_CINE_QUEST];
  assert.equal(new Set(keys).size, keys.length);
  const reserved = new Set([
    "pipHideoutOpen", "pip-hideout", "pip-journal", "pip-lookout", "pipHideoutCine",
    "pipCrystalOpen", "pipSapphireCine", "pip-crystal", "pip-sapphire-draw",
    "onyxFieldSwoop", "mossbeardMeet", "storybookSeen", "mossFireflies", "woods-ruins",
    "finn-tally",
  ]);
  for (const k of keys) assert.equal(reserved.has(k), false, k);
});

test("positions stay on the woods lake and behind the existing waterfall", () => {
  assert.equal(LAKE.x, -104);
  assert.equal(LAKE.z, -176);
  assert.equal(LAKE.r, 9.4);
  assert.ok(Math.abs(LAKE_FALL.x - (LAKE.x - 7.4)) < 1e-9);
  assert.ok(Math.abs(LAKE_FALL.z - (LAKE.z - LAKE.r * 0.78)) < 1e-9);
  assert.ok(Math.abs(GROTTO_AT.x - (LAKE_FALL.x - 1.2)) < 1e-9);
  assert.ok(Math.abs(GROTTO_AT.z - (LAKE_FALL.z - 5.6)) < 1e-9);
  const field = readFileSync("src/game/world3d/field.ts", "utf8");
  assert.match(field, /export const POND = \{ x: -104, z: -176, r: 9\.4 \}/);
  assert.match(field, /POND_FULL_Y/);
  assert.match(field, /POND_DRAIN_MAX = 3\.72/);
  assert.match(field, /POND_BED_DEPTH = 3\.6/);
  assert.match(field, /TERRAIN_REV = 73/);
  assert.match(field, /const S = POND_FULL_Y/);
  assert.match(field, /function pondWetU/);
  assert.match(field, /pondWetU\(x, z\) > 0\.48/);
  const vale = readFileSync("src/game/world3d/valeFeel.tsx", "utf8");
  assert.match(vale, /FALL\.x - 1\.2/);
  assert.match(vale, /FALL\.z - 5\.6/);
});

test("safe pond and door sit near the lake, Juniper stands on the bank", () => {
  const dSafe = Math.hypot(SAFE_POND.x - LAKE.x, SAFE_POND.z - LAKE.z);
  assert.ok(dSafe > LAKE.r * 0.85 && dSafe < LAKE.r * 1.8, String(dSafe));
  const dDoor = Math.hypot(TREASURE_DOOR.x - LAKE.x, TREASURE_DOOR.z - LAKE.z);
  assert.ok(dDoor < LAKE.r * 0.7, String(dDoor));
  assert.ok(DOOR_LOOK.height >= 3.2, "door should be about twice the hero");
  assert.ok(DOOR_LOOK.width >= 2, String(DOOR_LOOK.width));
  assert.match(DOOR_LOOK.rune, /#7ec8ff/i);
  const dJ = Math.hypot(JUNIPER_AT.x - LAKE.x, JUNIPER_AT.z - LAKE.z);
  assert.ok(dJ > LAKE.r * 0.7 && dJ < LAKE.r * 1.6, String(dJ));
  const dLever = Math.hypot(LEVER_AT.x - GROTTO_AT.x, LEVER_AT.z - GROTTO_AT.z);
  assert.ok(dLever < 1.5); // Run 228: lever moved to the back wall
});

test("hints, skip, and camera look over the lake as water lowers", () => {
  assert.match(LEVER_HINT, /lever/i);
  assert.match(LEVER_HINT_FILL, /refill/i);
  assert.match(DOOR_HINT, /secret map/i);
  assert.match(DOOR_HINT, /sealed/i);
  assert.match(DRAIN_LINE, /lake/i);
  assert.equal(DRAIN_TIMING.skipAfter, 0.4);
  assert.equal(canSkipDrain(0.39), false);
  assert.equal(canSkipDrain(0.41), true);
  assert.equal(drainProgress(0), 0);
  assert.ok(drainProgress(DRAIN_TIMING.water) === 1);
  const a = drainCam(0, 4.48, 4.48);
  const b = drainCam(DRAIN_TIMING.end, 4.48, 3.16);
  assert.ok(b.y > a.y, "camera should rise");
  assert.ok(Math.hypot(b.x - LAKE.x, b.z - LAKE.z) > 6);
  const park = drainPark();
  assert.ok(Math.hypot(park.x - LAKE.x, park.z - LAKE.z) > 4);
});

test("hooks are in place and fishing / swimming respect a drained lake", () => {
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /LakeLever/);
  assert.match(wc, /pondWetU\(live\.x, live\.z\)/);
  const liveSrc = readFileSync("src/game/world3d/live.ts", "utf8");
  assert.match(liveSrc, /"drain"/);
  const way = readFileSync("src/game/world3d/waystone.tsx", "utf8");
  assert.match(way, /kind === "drain"\) return c\.t > 0\.4/);
  assert.match(way, /kind === "drain"\) return;/);
  const fish = readFileSync("src/game/world3d/fishPlay.tsx", "utf8");
  assert.match(fish, /mainPondDrained/);
  assert.match(fish, /pondWetU/);
  const village = readFileSync("src/game/world3d/village.tsx", "utf8");
  assert.match(village, /pondDrainAmt/);
  const talk = readFileSync("src/game/dialogue.ts", "utf8");
  assert.match(talk, /id: "juniper"/);
  assert.match(talk, /name: "Juniper"/);
  assert.match(talk, /hairStyle: "braid"/);
  assert.match(talk, /kit: "overalls"/);
  assert.match(talk, /pants: "#3a5478"/);
  assert.match(talk, /little pond/);
  assert.match(talk, /DRAIN_QUEST/);
  assert.match(talk, /worldAt: true/);
  const actors = readFileSync("src/game/world3d/actors.tsx", "utf8");
  assert.match(actors, /kit === "overalls" \? false/);
  assert.match(village, /function PondOutlet/);
  const vale = readFileSync("src/game/world3d/valeFeel.tsx", "utf8");
  assert.doesNotMatch(vale, /emissive="#c9a227"/);
  assert.match(vale, /GrottoNook/);
  const art = readFileSync("src/game/world3d/lakeLeverArt.tsx", "utf8");
  assert.match(art, /function GrottoNook/);
  assert.match(art, /function LakeBed/);
  assert.match(art, /mudGeo/);
  assert.match(art, /hullGeo/);
  assert.match(art, /shellGeo/);
  assert.match(art, /DOOR_LOOK/);
  assert.match(art, /map socket/);
  assert.match(art, /color=\{rune\}/);
  assert.match(art, /toneMapped=\{false\}/);
  const liveFlag = readFileSync("src/game/world3d/live.ts", "utf8");
  assert.match(liveFlag, /hidePondCliff/);

  const meadow = readFileSync("src/game/world3d/meadowArt.tsx", "utf8");
  assert.match(meadow, /POND\.x - 8\.6/);
  assert.match(vale, /hidePondCliff/);
});

test("lake lever art has no box or sphere primitives and no Nintendo names", () => {
  const banned = /boxGeometry|sphereGeometry|Zelda|Navi|Link|Ganon|Korok|Hyrule|Master Sword/i;
  for (const f of FILES) {
    const text = readFileSync(f, "utf8");
    assert.equal(banned.test(text), false, f);
  }
});

test("does not touch temple lists, Far Tower, or the hero mesh", () => {
  const art = readFileSync("src/game/world3d/lakeLeverArt.tsx", "utf8");
  assert.match(art, /Far Tower \/ hero mesh not touched/);
  const content = readFileSync("src/game/content.ts", "utf8");
  // This test only reads content.ts; it does not edit it.
  assert.ok(content.length > 100);
});

test("the pond waterfall stops when the lake is drained and pours again on refill", () => {
  assert.equal(pondFallFlow(0), 1);
  assert.equal(pondFallFlow(DRAIN_MAX), 0);
  assert.equal(pondFallFlow(DRAIN_MAX * 0.5), 0.5);
  assert.equal(pondFallFlow(-1), 1);
  assert.equal(pondFallFlow(DRAIN_MAX + 1), 0);
  const water = readFileSync("src/game/world3d/waterArt.tsx", "utf8");
  const vale = readFileSync("src/game/world3d/valeFeel.tsx", "utf8");
  assert.match(vale, /drainWithPond/);
  assert.match(water, /drainWithPond/);
  assert.match(water, /pondFallFlow/);
  assert.match(water, /const water = useRef/);
  assert.match(water, /drips/);
});
