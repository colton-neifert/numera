import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MOSS_QUEST,
  MOSS_LINE,
  MOSS_HOUSE,
  MOSS_AT,
  MOSS_TIMING,
  canSkipMoss,
  mossCam,
} from "../src/game/world3d/mossCine.ts";

test("Mossbeard meet uses a new played-once quest key", () => {
  assert.equal(MOSS_QUEST, "mossbeardMeet");
  assert.notEqual(MOSS_QUEST, "mossFireflies");
  assert.notEqual(MOSS_QUEST, "fieldVisit");
});

test("the hello line and house stay where Payton set them", () => {
  assert.equal(MOSS_LINE, "Ah, I've been expecting you!");
  assert.equal(MOSS_HOUSE.x, -130);
  assert.equal(MOSS_HOUSE.z, -155);
  assert.equal(MOSS_AT.x, -128);
  assert.equal(MOSS_AT.z, -156);
});

test("the meet cine is skippable after a short beat and then ends", () => {
  assert.equal(canSkipMoss(0), false);
  assert.equal(canSkipMoss(0.4), false);
  assert.equal(canSkipMoss(0.41), true);
  assert.ok(MOSS_TIMING.bubble < MOSS_TIMING.end);
  assert.ok(MOSS_TIMING.end > 4);
});

test("the camera stands in front of the door and looks toward the house", () => {
  const cam = mossCam(4);
  const dx = cam.lx - cam.x;
  const dz = cam.lz - cam.z;
  const fx = Math.sin(0.7), fz = Math.cos(0.7);
  // Looking roughly toward the door (house +Z).
  assert.ok(dx * fx + dz * fz < 0, "camera should look back toward the house");
  assert.ok(Math.hypot(cam.x - MOSS_HOUSE.x, cam.z - MOSS_HOUSE.z) > 5, "stand back far enough to frame the cap");
  assert.ok(cam.ly > cam.y, "look a little up so the beard, door, cap and owl share the frame");
});

test("Waystone stepping leaves the Mossbeard cine alone", () => {
  const text = readFileSync(new URL("../src/game/world3d/waystone.tsx", import.meta.url), "utf8");
  assert.match(text, /if \(c\?\.kind === "moss"\) return c\.t > 0\.4;/);
  assert.match(text, /if \(live\.cine\.kind === "moss"\) return;/);
});

test("first Mossbeard talk starts the cine instead of opening the box", () => {
  const spots = readFileSync(new URL("../src/game/mathSpots.ts", import.meta.url), "utf8");
  assert.match(spots, /id === "mossbeard" && tryStartMossCine\(\)/);
  const cine = readFileSync(new URL("../src/game/world3d/mossMeetCine.tsx", import.meta.url), "utf8");
  assert.match(cine, /pendingTalk = "mossbeard"/);
  assert.match(cine, /setQuest\(MOSS_QUEST, 1\)/);
  assert.match(cine, /playCutsceneVoice\(MINI_CINE_CLIPS\.mossMeet/);
});

test("moss cine files stay free of box, sphere, and Nintendo names", () => {
  const files = [
    "src/game/world3d/mossCine.ts",
    "src/game/world3d/mossMeetCine.tsx",
    "src/game/mathSpots.ts",
  ];
  const banned = /zelda|link|ganon|navi|hyrule|epona|nidoran|charizard|smaug/i;
  for (const f of files) {
    const text = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.equal(banned.test(text), false, f);
    if (f.includes("moss")) {
      assert.equal(/<boxGeometry|BoxGeometry/.test(text), false, f + " box");
      assert.equal(/<sphereGeometry|SphereGeometry/.test(text), false, f + " sphere");
    }
  }
});
