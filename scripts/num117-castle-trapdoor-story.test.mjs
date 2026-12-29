import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import {
  CASTLE_JEWELS,
  BOOK_OF_TRUE_NAMES_AT,
  VAULT_AMBUSH_BEATS,
  VAULT_AMBUSH_TOTAL_S,
  castleTrapDoorOpen,
  hasAllCastleJewels,
  pedestalStatus,
  shouldTriggerVaultAmbush,
  newVaultAmbush,
  stepVaultAmbush,
} from "../src/game/castleVault.ts";
import { CASTLE } from "../src/game/world3d/openWorld.ts";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import ts from "typescript";
const _tmp = mkdtempSync(join(tmpdir(), "num117-"));
const _emit = (srcPath, outName) => {
  const src = readFileSync(join(new URL("..", import.meta.url).pathname, srcPath), "utf8")
    .replaceAll('from "./storyCines"', 'from "./storyCines.mjs"')
    .replaceAll('from "./malverakPhases"', 'from "./malverakPhases.mjs"')
    .replaceAll('from "../castleVault"', 'from "./castleVault.mjs"');
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  writeFileSync(join(_tmp, outName), js);
};
_emit("src/game/world3d/storyCines.ts", "storyCines.mjs");
_emit("src/game/world3d/malverakPhases.ts", "malverakPhases.mjs");
_emit("src/game/castleVault.ts", "castleVault.mjs");
_emit("src/game/world3d/cutsceneVoices.ts", "cutsceneVoices.mjs");
const { MALV_INTRO_CLIPS, VAULT_AMBUSH_ALL_CLIPS, vaultAmbushVoiceFor } = await import(join(_tmp, "cutsceneVoices.mjs"));
test.after(() => rmSync(_tmp, { recursive: true, force: true }));

const ROOT = new URL("..", import.meta.url).pathname;
const rd = (p) => readFileSync(join(ROOT, p), "utf8");

test("NUM-117: strict 3-jewel lock & 3-slot pedestal status", () => {
  assert.equal(CASTLE, true, "Numeria Castle stands in the world");
  assert.deepEqual([...CASTLE_JEWELS], ["emerald", "ruby", "sapphire"]);

  // Strict lock: 0, 1, 2 jewels or duplicates NEVER open the trap door
  assert.equal(castleTrapDoorOpen(null), false);
  assert.equal(castleTrapDoorOpen([]), false);
  assert.equal(castleTrapDoorOpen(["emerald"]), false);
  assert.equal(castleTrapDoorOpen(["emerald", "ruby"]), false);
  assert.equal(castleTrapDoorOpen(["emerald", "emerald", "ruby"]), false);
  // Opens cleanly with all 3
  assert.equal(castleTrapDoorOpen(["emerald", "ruby", "sapphire"]), true);
  assert.equal(castleTrapDoorOpen(["sapphire", "emerald", "ruby"]), true);

  assert.equal(hasAllCastleJewels({ emerald: true, ruby: true, sapphire: false }), false);
  assert.equal(hasAllCastleJewels({ emerald: true, ruby: true, sapphire: true }), true);

  const s0 = pedestalStatus({ emerald: false, ruby: false, sapphire: false }, []);
  assert.equal(s0.open, false);
  assert.equal(s0.placedCount, 0);
  assert.equal(s0.remaining, 3);
  assert.equal(s0.nextPlaceable, null);
  assert.match(s0.message, /0 of 3/);

  const s1 = pedestalStatus({ emerald: true, ruby: true, sapphire: false }, ["emerald"]);
  assert.equal(s1.open, false);
  assert.equal(s1.placedCount, 1);
  assert.equal(s1.remaining, 2);
  assert.equal(s1.nextPlaceable, "ruby");

  const s3 = pedestalStatus({ emerald: true, ruby: true, sapphire: true }, ["emerald", "ruby", "sapphire"]);
  assert.equal(s3.open, true);
  assert.equal(s3.placedCount, 3);
  assert.equal(s3.remaining, 0);
  assert.match(s3.message, /Underground Vault/);

  // Verify strict trap door wiring in WorldCanvas & house.tsx (no allTemplesClear bypass)
  const wc = rd("src/game/world3d/WorldCanvas.tsx");
  assert.ok(wc.includes("castleTrapDoorOpen(st.gemsPlaced)"), "WorldCanvas enforces strict 3-jewel trap door lock");
  assert.ok(!wc.includes("st.gemsPlaced.length >= 3 || allTemplesClear"), "WorldCanvas must not allow allTemplesClear bypass");
  const house = rd("src/game/world3d/house.tsx");
  assert.ok(house.includes("castleTrapDoorOpen(placed)"), "house.tsx renders locked/open floor trap door from castleTrapDoorOpen");
  assert.ok(house.includes('name: "Numeria Castle"'), "keep-hall is named Numeria Castle");
});

test("NUM-117: Underground Vault exploration & Book of True Names altar", () => {
  // Does not trigger immediately on entry — lets player walk around & explore first
  assert.equal(shouldTriggerVaultAmbush(0.5, BOOK_OF_TRUE_NAMES_AT.x, BOOK_OF_TRUE_NAMES_AT.z, false), false);
  // Does not trigger while exploring far from the Book before auto-timer
  assert.equal(shouldTriggerVaultAmbush(2.5, 0, 8.0, false), false);
  // Triggers when approaching The Book of True Names after brief exploration
  assert.equal(shouldTriggerVaultAmbush(2.0, BOOK_OF_TRUE_NAMES_AT.x, BOOK_OF_TRUE_NAMES_AT.z + 2.5, false), true);
  // Never re-triggers once ambushDone is true
  assert.equal(shouldTriggerVaultAmbush(9.0, BOOK_OF_TRUE_NAMES_AT.x, BOOK_OF_TRUE_NAMES_AT.z, true), false);

  const biome = rd("src/game/world3d/biome.tsx");
  assert.ok(biome.includes("VaultPillarsAndShaft"), "KeepYard renders Underground Vault pillars & overhead trap door shaft");
  assert.ok(biome.includes("BookOfTrueNamesAltar"), "KeepYard renders The Book of True Names altar");
});

test("NUM-117: startled-turn villain ambush cutscene beats & transition to vault boss fight", () => {
  assert.equal(VAULT_AMBUSH_BEATS.length, 7);
  const st = newVaultAmbush();

  // Beat 0 (gaze): hero looks away at the Book of True Names (yaw 0, headTurn 0)
  const b0 = stepVaultAmbush(st, 0.5);
  assert.equal(b0.beatIndex, 0);
  assert.equal(b0.beat.phase, "gaze");
  assert.equal(b0.heroYaw, 0);
  assert.equal(b0.headTurn, 0);
  assert.equal(b0.startled, false);
  assert.equal(b0.enteredBeat, 0);

  // Beat 1 (footsteps): hero still looking away while Malverak walks in from behind (+Z -> closer)
  const b1Start = stepVaultAmbush(st, VAULT_AMBUSH_BEATS[0].dur);
  assert.equal(b1Start.beatIndex, 1);
  assert.equal(b1Start.beat.phase, "footsteps");
  assert.equal(b1Start.heroYaw, 0);
  const zBefore = b1Start.villainZ;
  const b1Mid = stepVaultAmbush(st, 2.0);
  assert.ok(b1Mid.villainZ < zBefore, "Malverak walks closer from behind the hero");

  // Beat 2 (turn): hero slowly turns around & gets startled!
  let sawTurning = false;
  let sawStartled = false;
  let steps = 0;
  let last = b1Mid;
  while (!last.done && steps < 400) {
    last = stepVaultAmbush(st, 0.1);
    steps++;
    if (last.beat.phase === "turn") {
      if (last.heroYaw > 0.1 && last.heroYaw < Math.PI - 0.1) sawTurning = true;
      if (last.startled) sawStartled = true;
    }
  }
  assert.ok(sawTurning, "hero smoothly turns head/body toward Malverak");
  assert.ok(sawStartled, "hero triggers startled reaction on turn beat");
  assert.equal(last.done, true, "ambush cutscene finishes cleanly and hands off to the Vault Boss Fight");
  assert.ok(VAULT_AMBUSH_TOTAL_S >= 20 && VAULT_AMBUSH_TOTAL_S <= 34);
});

test("NUM-117: all new & rewritten cutscene voice MP3s exist, are non-empty mono MP3s, and wired", () => {
  const expectedClips = [
    ...VAULT_AMBUSH_ALL_CLIPS,
    ...MALV_INTRO_CLIPS,
    "cutscenes/intro-0",
    "cutscenes/intro-1",
    "cutscenes/intro-2",
    "cutscenes/intro-3",
    "cutscenes/intro-5",
    "cutscenes/intro-6",
    "cutscenes/intro-7-boy",
    "cutscenes/intro-7-girl",
    "cutscenes/intro-8",
    "cutscenes/castle-0",
    "cutscenes/castle-1",
    "cutscenes/castle-2-boy",
    "cutscenes/castle-2-girl",
    "cutscenes/castle-3-boy",
    "cutscenes/castle-3-girl",
    "cutscenes/castle-4",
    "cutscenes/castle-5",
    "cutscenes/ending-0",
    "cutscenes/ending-1",
    "cutscenes/ending-2",
    "cutscenes/ending-3",
    "cutscenes/ending-4-boy",
    "cutscenes/ending-4-girl",
    "cutscenes/ending-5",
    "cutscenes/ending-6",
  ];

  // Verify boy & girl hero clip routing
  assert.equal(vaultAmbushVoiceFor(0, "boy", "young")?.clip, "cutscenes/vault-0-boy");
  assert.equal(vaultAmbushVoiceFor(0, "girl", "young")?.clip, "cutscenes/vault-0-girl");
  assert.equal(vaultAmbushVoiceFor(1, "boy", "young")?.clip, "cutscenes/vault-1-caelan");
  assert.equal(vaultAmbushVoiceFor(2, "girl", "teen")?.clip, "cutscenes/vault-2-girl");

  for (const clip of expectedClips) {
    const filePath = join(ROOT, "public/game/sfx", clip + ".mp3");
    assert.ok(existsSync(filePath), "missing voice clip: " + clip);
    const sz = statSync(filePath).size;
    assert.ok(sz > 1000, "voice clip too small: " + clip + " (" + sz + " bytes)");
  }

  // Spot-check mono channel count with ffprobe on vault ambush clips
  for (const clip of ["cutscenes/vault-0-boy", "cutscenes/vault-1-caelan", "cutscenes/vault-2-girl", "cutscenes/castle-0", "cutscenes/ending-0"]) {
    const filePath = join(ROOT, "public/game/sfx", clip + ".mp3");
    const out = execFileSync("ffprobe", [
      "-v", "error", "-select_streams", "a:0",
      "-show_entries", "stream=codec_name,channels",
      "-of", "csv=p=0", filePath,
    ], { encoding: "utf8" }).trim();
    assert.equal(out, "mp3,1", clip + " must be mono mp3, got: " + out);
  }

  const wc = rd("src/game/world3d/WorldCanvas.tsx");
  assert.ok(wc.includes("vaultAmbushVoiceFor("), "WorldCanvas wires vault ambush spoken voice clips");
});
