// Run 425 OPEN_FIELD (Payton): no zone wall round Oakstead Field and no fading gate paths; outdoor travel never fades.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const canyon = readFileSync("src/game/world3d/canyonWall.tsx", "utf8");
const ring = readFileSync("src/game/world3d/castleField.ts", "utf8");
const art = readFileSync("src/game/world3d/castleFieldArt.tsx", "utf8");
const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const hub = readFileSync("src/game/world3d/fieldHub.ts", "utf8");

test("Run 425: the canyon ring is only short outcrops round the cracked doorways (no gate path rock)", () => {
  assert.match(canyon, /export const OUTCROP_HALF = /);
  assert.match(canyon, /export function onOutcrop/);
  assert.doesNotMatch(canyon, /function buildPaths/);
  assert.doesNotMatch(canyon, /gatePlugs/);
  assert.doesNotMatch(art, /<Gate /);
});

test("Run 425: the ring is only solid at the outcrops, and the gate paths never start", () => {
  assert.match(ring, /if \(!onOutcrop\(nx, nz\) && !onOutcrop\(live\.x, live\.z\)\) return null;/);
  assert.doesNotMatch(ring, /collideWallPath/);
  assert.doesNotMatch(wc, /watchWallPath\(|stepWallPath|live\.wallPath/);
  assert.equal(existsSync("src/game/world3d/wallPath.ts"), false);
});

test("Run 425: every Field hub cut is a walk-out (no outdoor fades); the castle shows from outside the old wall", () => {
  const ids = [...hub.matchAll(/\n    id: "([a-z]+)",\n    name: "[^"]+",\n((?:    \/\/[^\n]*\n)*)    walkOut: true,/g)].map((m) => m[1]);
  for (const id of ["north", "east", "south", "west", "ne", "nw", "se", "deer", "secret", "lake", "dunes", "castle"]) assert.ok(ids.includes(id), id);
  assert.match(art, /export const CASTLE_SEEN = 150;/);
});
