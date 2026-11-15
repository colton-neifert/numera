import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ONYX_QUEST,
  ONYX_TOWER,
  ONYX_PERCH_LOCAL_Y,
  ONYX_TIMING,
  onyxPhaseAt,
  canSkipOnyx,
  onyxRealmOk,
} from "../src/game/world3d/onyxCine.ts";

test("onyx field swoop uses a new played-once quest key", () => {
  assert.equal(ONYX_QUEST, "onyxFieldSwoop");
  assert.notEqual(ONYX_QUEST, "fieldVisit");
});

test("Onyx lands on the mid-Field Far Tower crown", () => {
  assert.equal(ONYX_TOWER.x, -40);
  assert.equal(ONYX_TOWER.z, -24);
  assert.ok(ONYX_PERCH_LOCAL_Y > 40 && ONYX_PERCH_LOCAL_Y < 55, "perch should be the existing crown, got " + ONYX_PERCH_LOCAL_Y);
  const ring = Math.hypot(ONYX_TOWER.x, ONYX_TOWER.z + 8);
  assert.ok(ring < 198, "tower stays inside the Field ring");
});

test("cutscene phases follow a skippable timeline", () => {
  assert.equal(onyxPhaseAt(0), "swoop");
  assert.equal(onyxPhaseAt(ONYX_TIMING.swoop - 0.01), "swoop");
  assert.equal(onyxPhaseAt(ONYX_TIMING.swoop), "roar");
  assert.equal(onyxPhaseAt(ONYX_TIMING.roar), "fire");
  assert.equal(onyxPhaseAt(ONYX_TIMING.fire), "land");
  assert.equal(onyxPhaseAt(ONYX_TIMING.end), "done");
  assert.equal(canSkipOnyx(0), false);
  assert.equal(canSkipOnyx(0.5), true);
});

test("onyx cine text has no Nintendo names", () => {
  const files = [
    "src/game/world3d/onyxCine.ts",
    "src/game/world3d/onyxFieldCine.tsx",
    "src/game/world3d/onyxCineAudio.ts",
  ];
  const banned = /zelda|link|ganon|navi|hyrule|epona|nidoran|charizard|smaug/i;
  for (const f of files) {
    const text = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.equal(banned.test(text), false, f);
    assert.equal(/<boxGeometry|BoxGeometry/.test(text), false, f + " box");
    assert.equal(/<sphereGeometry|SphereGeometry/.test(text), false, f + " sphere");
  }
});

test("the swoop can start on the open Field, not inside other realms", () => {
  assert.equal(onyxRealmOk("surface"), true);
  assert.equal(onyxRealmOk(""), true);
  assert.equal(onyxRealmOk(null), true);
  assert.equal(onyxRealmOk("waystone"), false);
  assert.equal(onyxRealmOk("deepwood"), false);
  assert.equal(onyxRealmOk("market"), false);
});

test("Waystone stepping leaves the Onyx Field cine alone", () => {
  const text = readFileSync(new URL("../src/game/world3d/waystone.tsx", import.meta.url), "utf8");
  assert.match(text, /if \(c\?\.kind === "onyx"\) return c\.t > 0\.4;/);
  assert.match(text, /if \(live\.cine\.kind === "onyx"\) return;/);
});

test("Onyx mesh is tagged so the camera fade leaves it alone", () => {
  const text = readFileSync(new URL("../src/game/world3d/onyx.tsx", import.meta.url), "utf8");
  assert.match(text, /noCamHit:\s*true/);
  assert.match(text, /noCamFade:\s*true/);
  assert.match(text, /noCull:\s*true/);
  assert.equal(/<boxGeometry|BoxGeometry/.test(text), false, "onyx.tsx box");
  assert.equal(/<sphereGeometry|SphereGeometry/.test(text), false, "onyx.tsx sphere");
});

test("Onyx cine and geo stay free of box and sphere primitives", () => {
  for (const f of ["src/game/world3d/onyxGeo.ts", "src/game/world3d/onyx.tsx", "src/game/world3d/onyxFieldCine.tsx"]) {
    const text = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.equal(/<boxGeometry|BoxGeometry/.test(text), false, f + " box");
    assert.equal(/<sphereGeometry|SphereGeometry/.test(text), false, f + " sphere");
    const banned = /zelda|link|ganon|navi|hyrule|epona|nidoran|charizard|smaug/i;
    assert.equal(banned.test(text), false, f + " nintendo");
  }
});
