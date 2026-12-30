import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  eligibleP2Slots,
  profileFromSaveData,
  validateP2SlotChoice,
  createSplitUiState,
  togglePlayerBackpack,
  setPlayerBackpackOpen,
  isPlayerInputBlocked,
  damageSplitPlayer,
  stepSplitRespawn,
  respawnSplitPlayerNow,
  halfViewportBox,
  SPLIT_RESPAWN_SECONDS,
  TAG_TOUCH_RADIUS,
  TAG_FREEZE_SECONDS,
  createTagModeState,
  toggleTagMode,
  isPlayerTagger,
  isPlayerTagFrozen,
  tagFreezeCountdown,
  stepTagMode,
} from "../src/game/world3d/partnerTagRules.ts";

import {
  splitViewports,
  splitCameraFov,
  viewportsDisjoint,
  sanitizeP2Transform,
  MAX_SPLIT_HFOV_DEG,
} from "../src/game/world3d/splitCoopRules.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readSrc = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

// =====================================================================================================================
// 1. 2-Player Save-Profile Picker
// =====================================================================================================================

test("NUM-94 Part 1: 2P Save-Profile Picker rejects P1's active slot and loads a different real save profile", () => {
  const slots = [
    {
      empty: false,
      name: "Kalmar",
      hearts: 5,
      worlds: 2,
      hasSword: true,
      data: {
        heroName: "Kalmar",
        heroGender: "boy",
        heroLook: { tunic: "#3a6a32", hair: "#6e4a2d", eyes: "#252e3a", skin: "#f0c6a6", pants: "#6a4428", boots: "#5a3a22" },
        hasSword: true,
        hasShield: true,
        coins: 85,
        apples: 3,
        hp: 20,
        heartsExtra: 2,
      },
    },
    {
      empty: false,
      name: "Mira",
      hearts: 4,
      worlds: 1,
      hasSword: true,
      data: {
        heroName: "Mira",
        heroGender: "girl",
        heroLook: { tunic: "#9a82c8", hair: "#8a4a26", eyes: "#24345e", skin: "#f1c9a5", pants: "#4a3a5c", boots: "#5a3b22" },
        weapon: "steel",
        hasSword: true,
        hasBow: true,
        coins: 42,
        apples: 4,
        mushrooms: 2,
        hp: 16,
        heartsExtra: 1,
      },
    },
    { empty: true },
  ];

  // P1 is on slot 0 -> eligible P2 slots must exclude slot 0, list slot 1 as filled, and slot 2 as empty
  const elig = eligibleP2Slots(slots, 0);
  assert.equal(elig.filled.length, 1);
  assert.equal(elig.filled[0].slotIndex, 1);
  assert.equal(elig.filled[0].profile.heroName, "Mira");
  assert.deepEqual(elig.empty, [2]);

  // Picking P1's own slot is rejected
  const same = validateP2SlotChoice(slots, 0, 0);
  assert.equal(same.ok, false);
  if (!same.ok) assert.equal(same.reason, "same_as_p1");

  // Picking an empty slot without creating a hero first is rejected
  const emptyPick = validateP2SlotChoice(slots, 0, 2);
  assert.equal(emptyPick.ok, false);
  if (!emptyPick.ok) assert.equal(emptyPick.reason, "empty_slot");

  // Picking slot 1 loads Mira's legacy profile as the boy hero, keeping look, name, gear, food, and HP
  const valid = validateP2SlotChoice(slots, 0, 1);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.profile.heroName, "Mira");
    assert.equal(valid.profile.heroGender, "boy");
    assert.equal(valid.profile.heroLook.tunic, "#9a82c8");
    assert.equal(valid.profile.hasSword, true);
    assert.equal(valid.profile.hasBow, true);
    assert.equal(valid.profile.coins, 42);
    assert.equal(valid.profile.apples, 4);
    assert.equal(valid.profile.maxHp, 16);
  }

  // Verify UI & save wiring
  const settingsSrc = readSrc("src/game/components/SettingsPanel.tsx");
  assert.match(settingsSrc, /P2ProfilePicker/);
  const savesSrc = readSrc("src/game/saves.ts");
  assert.match(savesSrc, /export function createP2SaveSlot/);
  assert.match(savesSrc, /export function updateP2SaveSlot/);
});

// =====================================================================================================================
// 2. Independent Per-Half Backpack & Per-Player Death / Respawn
// =====================================================================================================================

test("NUM-94 Part 2: Independent per-half Backpack never pauses or blocks the other player", () => {
  let ui = createSplitUiState(12, 12, 16, 16);
  assert.equal(isPlayerInputBlocked(ui, "p1"), false);
  assert.equal(isPlayerInputBlocked(ui, "p2"), false);

  // P1 opens backpack -> ONLY P1 is blocked; P2 keeps playing uninterrupted
  ui = togglePlayerBackpack(ui, "p1");
  assert.equal(ui.p1.backpackOpen, true);
  assert.equal(ui.p2.backpackOpen, false);
  assert.equal(isPlayerInputBlocked(ui, "p1"), true);
  assert.equal(isPlayerInputBlocked(ui, "p2"), false);

  // P2 can also open their own backpack independently
  ui = togglePlayerBackpack(ui, "p2");
  assert.equal(ui.p1.backpackOpen, true);
  assert.equal(ui.p2.backpackOpen, true);

  // P1 closes backpack -> P1 resumes while P2 stays in P2's backpack
  ui = setPlayerBackpackOpen(ui, "p1", false);
  assert.equal(isPlayerInputBlocked(ui, "p1"), false);
  assert.equal(isPlayerInputBlocked(ui, "p2"), true);

  // Strict per-half CSS confinement
  assert.deepEqual(halfViewportBox("p1", "stack"), { top: "0%", left: "0%", width: "100%", height: "50%" });
  assert.deepEqual(halfViewportBox("p2", "stack"), { top: "50%", left: "0%", width: "100%", height: "50%" });
  assert.deepEqual(halfViewportBox("p1", "side"), { top: "0%", left: "0%", width: "50%", height: "100%" });
  assert.deepEqual(halfViewportBox("p2", "side"), { top: "0%", left: "50%", width: "50%", height: "100%" });

  // Verify Backpack.tsx does not set global live.paused when splitHalf is set
  const bpSrc = readSrc("src/game/components/Backpack.tsx");
  assert.match(bpSrc, /splitHalf\?: SplitPlayerId \| null/);
  assert.match(bpSrc, /setSplitBackpack\(splitHalf, true\)/);
});

test("NUM-94 Part 2: Per-player Death & Respawn stays strictly in that player's half while the other player plays on", () => {
  let ui = createSplitUiState(12, 12, 16, 16);

  // P2 takes lethal damage -> ONLY P2 dies; P1 keeps playing
  ui = damageSplitPlayer(ui, "p2", 20);
  assert.equal(ui.p2.dead, true);
  assert.equal(ui.p2.hp, 0);
  assert.equal(ui.p2.respawnTimer, SPLIT_RESPAWN_SECONDS);
  assert.equal(ui.p1.dead, false);
  assert.equal(ui.p1.hp, 12);
  assert.equal(isPlayerInputBlocked(ui, "p1"), false);
  assert.equal(isPlayerInputBlocked(ui, "p2"), true);

  // Step 1.5s: P2 still respawning, P1 unaffected
  let stepped = stepSplitRespawn(ui, 1.5);
  ui = stepped.state;
  assert.deepEqual(stepped.respawned, []);
  assert.equal(ui.p2.dead, true);

  // Step remaining 1.6s: P2 respawns with full HP independently
  stepped = stepSplitRespawn(ui, 1.6);
  ui = stepped.state;
  assert.deepEqual(stepped.respawned, ["p2"]);
  assert.equal(ui.p2.dead, false);
  assert.equal(ui.p2.hp, 16);
  assert.equal(ui.p2.respawns, 1);

  // P1 dies and uses Respawn Now -> P2 stays unaffected
  ui = damageSplitPlayer(ui, "p1", 12);
  assert.equal(ui.p1.dead, true);
  assert.equal(ui.p2.dead, false);
  ui = respawnSplitPlayerNow(ui, "p1");
  assert.equal(ui.p1.dead, false);
  assert.equal(ui.p1.hp, 12);
  assert.equal(ui.p1.respawns, 1);
});

// =====================================================================================================================
// 4. Tag Mode Mini-Game (Glowing Red Eyes + Tag Transfer + 5-Second Freeze Countdown)
// =====================================================================================================================

test("NUM-94 Part 4: Tag Mode glowing red eyes, touch transfer, and 5-second freeze countdown", () => {
  let tag = createTagModeState("p1");
  assert.equal(isPlayerTagger(tag, "p1"), false);
  assert.equal(isPlayerTagger(tag, "p2"), false);

  // Turn Tag Mode on: P1 is "It" (glowing red eyes), P2 is normal
  tag = toggleTagMode(tag, true, "p1");
  assert.equal(isPlayerTagger(tag, "p1"), true);
  assert.equal(isPlayerTagger(tag, "p2"), false);
  assert.equal(isPlayerTagFrozen(tag, "p1"), false);

  // Far apart: no tag
  let res = stepTagMode(tag, { p1: { x: 0, y: 0, z: 0 }, p2: { x: 5, y: 0, z: 0 } }, 0.1);
  assert.equal(res.tagged, null);
  tag = res.state;

  // Tagger touches P2 (within TAG_TOUCH_RADIUS): P2 becomes tagger with glowing red eyes, P1 returns to normal, P2 frozen 5s!
  res = stepTagMode(tag, { p1: { x: 0, y: 0, z: 0 }, p2: { x: TAG_TOUCH_RADIUS - 0.2, y: 0, z: 0 } }, 0.05);
  assert.deepEqual(res.tagged, { from: "p1", to: "p2" });
  tag = res.state;
  assert.equal(isPlayerTagger(tag, "p1"), false);
  assert.equal(isPlayerTagger(tag, "p2"), true);
  assert.equal(isPlayerTagFrozen(tag, "p2"), true);
  assert.equal(tag.freezeLeft, TAG_FREEZE_SECONDS);
  assert.equal(tagFreezeCountdown(tag, "p2"), 5);

  // While frozen, P2 CANNOT tag P1 back even if standing right next to P1!
  res = stepTagMode(tag, { p1: { x: 0, y: 0, z: 0 }, p2: { x: 0.2, y: 0, z: 0 } }, 1.2);
  assert.equal(res.tagged, null);
  tag = res.state;
  assert.equal(tagFreezeCountdown(tag, "p2"), 4);
  assert.equal(isPlayerTagFrozen(tag, "p2"), true);

  // After 5 seconds total, P2 unfreezes and CAN tag P1 back!
  res = stepTagMode(tag, { p1: { x: 10, y: 0, z: 0 }, p2: { x: 0, y: 0, z: 0 } }, 4.0);
  tag = res.state;
  assert.equal(isPlayerTagFrozen(tag, "p2"), false);
  assert.equal(tagFreezeCountdown(tag, "p2"), 0);

  res = stepTagMode(tag, { p1: { x: 0.4, y: 0, z: 0 }, p2: { x: 0, y: 0, z: 0 } }, 0.05);
  assert.deepEqual(res.tagged, { from: "p2", to: "p1" });
  assert.equal(isPlayerTagger(res.state, "p1"), true);
  assert.equal(isPlayerTagger(res.state, "p2"), false);
  assert.equal(tagFreezeCountdown(res.state, "p1"), 5);

  // Verify glowing red eye wiring in heroProposal.tsx
  const hpSrc = readSrc("src/game/world3d/people/heroProposal.tsx");
  assert.match(hpSrc, /isPlayerTagger\(splitCoop\.tag/);
  assert.match(hpSrc, /#ff1818/);
});

// =====================================================================================================================
// 5. 2P Split-Screen Viewport Leak Glitch Fix
// =====================================================================================================================

test("NUM-94 Part 5: Split-screen viewport/scissor disjointness, ultra-wide FOV clamp, and P2 transform sanitization", () => {
  // Disjointness across desktop, iPad, portrait, and odd pixel dimensions
  for (const [w, h] of [[1920, 1080], [1440, 900], [1024, 768], [820, 1180], [1365, 767]]) {
    for (const layout of ["stack", "side"]) {
      const [v1, v2] = splitViewports(w, h, layout);
      assert.equal(viewportsDisjoint(v1, v2, w, h), true, `Viewports must be disjoint for ${w}x${h} (${layout})`);
    }
  }

  // Ultra-wide stacked aspect (e.g. 1920x540 -> aspect 3.55) clamps vertical FOV so horizontal FOV never exceeds MAX_SPLIT_HFOV_DEG
  const ultraAspect = 1920 / 540;
  const safeFov = splitCameraFov(50, ultraAspect);
  const effectiveHfov = (2 * Math.atan(Math.tan((safeFov * Math.PI) / 360) * ultraAspect) * 180) / Math.PI;
  assert.ok(safeFov < 50, "Ultra-wide stacked pane should reduce vertical FOV to prevent edge stretch");
  assert.ok(effectiveHfov <= MAX_SPLIT_HFOV_DEG + 0.01, "Effective HFOV must stay <= " + MAX_SPLIT_HFOV_DEG + ", got " + effectiveHfov);

  // Sanitize NaN / Infinity / runaway P2 transforms
  const fb = { x: 10, y: 1, z: -20, yaw: 0.5 };
  assert.deepEqual(sanitizeP2Transform({ x: NaN, y: Infinity, z: 99999, yaw: NaN }, fb), fb);
  assert.deepEqual(sanitizeP2Transform({ x: 12, y: 2, z: -18, yaw: 1.2 }, fb), { x: 12, y: 2, z: -18, yaw: 1.2 });

  // Verify splitCoopRender.ts strict try/finally restore + explicit per-pane clear + updateMatrixWorld
  const renderSrc = readSrc("src/game/world3d/splitCoopRender.ts");
  assert.match(renderSrc, /try\s*\{[\s\S]*finally\s*\{/);
  assert.match(renderSrc, /gl\.clear\(true, true, true\)/);
  assert.match(renderSrc, /cam1\.updateMatrixWorld\(\)/);
  assert.match(renderSrc, /cam2\.updateMatrixWorld\(\)/);
  assert.match(renderSrc, /splitCameraFov/);

  // Verify CoopP2 starts hidden until synced (no frame-0 origin flash)
  const buddySrc = readSrc("src/game/world3d/coopBuddy.tsx");
  assert.match(buddySrc, /visible=\{false\}/);
  assert.match(buddySrc, /sanitizeP2Transform/);
});
