// Raincall polish: playing the song sets live.raining, rainT ticks down, no new C-magic.
// Short cines: waystone wake, teleport swirl, new-magic; tap-to-skip; first-time-only for wake and magic.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const songs = readFileSync("src/game/songs.ts", "utf8");
const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const weather = readFileSync("src/game/world3d/mysteryLayer.tsx", "utf8");
const skills = readFileSync("src/game/skills.ts", "utf8");
const shortCine = readFileSync("src/game/world3d/shortCine.tsx", "utf8");
const waystones = readFileSync("src/game/world3d/island/waystones.tsx", "utf8");
const travel = readFileSync("src/game/components/WaystoneTravel.tsx", "utf8");
const hud = readFileSync("src/game/components/Hud.tsx", "utf8");
const overworld = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
const live = readFileSync("src/game/world3d/live.ts", "utf8");
const buttons = readFileSync("src/game/cButtons.ts", "utf8");

test("Raincall still exists as the storm flute song, not a new C-skill", () => {
  assert.match(songs, /id: "storm".*name: "Raincall"/s);
  assert.match(songs, /live\.rainT = 22/);
  assert.match(songs, /live\.raining = true/);
  const m = buttons.match(/export const C_ITEMS = \[([^\]]+)\]/);
  assert.ok(m, "C_ITEMS list");
  const items = m[1].split(",").map((s) => s.replace(/["'\s]/g, "")).filter(Boolean);
  assert.ok(!items.includes("rain"), "no new rain C-item");
  assert.ok(!items.includes("raincall"), "no new raincall C-item");
});

test("live.raining follows rainT and the sky path, and rainT ticks down", () => {
  assert.match(canvas, /live\.raining = storm \|\| \(live\.rainT > 0 && !live\.house && !live\.dungeon\)/);
  assert.match(weather, /live\.rainT = Math\.max\(0, live\.rainT - dt\)/);
});

test("short cines: wake, teleport, magic, with skip and first-time wake/magic", () => {
  assert.match(live, /"wake" \| "teleport" \| "magic"/);
  assert.match(shortCine, /export function startWakeCine/);
  assert.match(shortCine, /export function startTeleportCine/);
  assert.match(shortCine, /export function startMagicCine/);
  assert.match(shortCine, /wayWakeCine/);
  assert.match(shortCine, /c\.skip/);
  assert.match(skills, /if \(knowsSkill\(id\)\) return/);
  assert.match(skills, /startMagicCine/);
  assert.match(waystones, /startWakeCine/);
  assert.match(travel, /startTeleportCine/);
  assert.doesNotMatch(hud, /startTeleportCine/); // Run 425: the old map screen (and its tap-to-travel) is gone
  assert.match(overworld, /cineKind === "wake" \|\| cineKind === "teleport" \|\| cineKind === "magic"/);
  assert.match(overworld, /aria-label="Skip"/);
  assert.match(overworld, /New magic/);
});
