// NUM-114: Full real Player 2 controls, gear, rechargeable bombs, full backpack & co-op distance pull tether
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");

test("NUM-114: source wiring for P2 real equipped gear, outfitOverride, rechargeable bombs, full backpack & tether", () => {
  const cb = src("src/game/world3d/coopBuddy.tsx");
  assert.match(cb, /outfitOverride,/);
  assert.match(cb, /<Humanoid look=\{humanLook\} hero moodId="hero" \/>/);
  assert.match(cb, /<P2BombMesh \/>/);
  assert.match(cb, /<CoopTetherBeam \/>/);
  assert.match(cb, /stepCoopTether\(/);
  assert.doesNotMatch(cb, /applyBombCmd\(/); // NUM-245: P2 bombs are gone
  assert.match(cb, /consumeP2Arrow\(/);

  const kit = src("src/game/world3d/people/heroOutfitKit.tsx");
  assert.match(kit, /if \(outfitOverride !== undefined\) return outfitOverride;/);
  assert.match(kit, /if \(plainLook\) return "";/);

  const wc = src("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /splitCoop.p2BlastCb = \(x, y, z\) => bombBallBlast\({ x, y, z }\);/);
  assert.match(wc, /p2AttackPower\(splitCoop.p2Profile\)/);

  const ov = src("src/game/components/SplitCoopOverlay.tsx");
  assert.match(ov, /p2-pack-tab-/);
  assert.match(ov, /tabBtn\("gear",/);
  assert.match(ov, /p2-pack-tab-/);
  assert.match(ov, /tabBtn\("outfits",/);
  assert.match(ov, /p2-pack-tab-/);
  assert.match(ov, /tabBtn\("food",/);
  assert.match(ov, /p2-pack-tab-/);
  assert.match(ov, /tabBtn\("items",/);
  assert.doesNotMatch(ov, /p2-bomb-badge/); // NUM-245: P2 bomb badge is gone
  assert.match(ov, /p2-tether-badge/);
  assert.match(ov, /p2-controls-hint/);

  // P2 sword cuts grass & smashes breakables too
  assert.match(src("src/game/world3d/breakables.tsx"), /splitCoop.p2Slash/);
  assert.match(src("src/game/world3d/longGrass.tsx"), /splitCoop.p2Slash/);
  assert.match(src("src/game/world3d/lush/grass.tsx"), /splitCoop.p2Slash/);
});

const probe = String.raw`
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};
globalThis.window = { location: { search: "" }, localStorage: globalThis.localStorage, addEventListener() {} };
console.warn = () => {};

import assert from "node:assert/strict";
const R = await import("./src/game/world3d/splitCoopRules.ts");
const P = await import("./src/game/world3d/partnerTagRules.ts");
const PG = await import("./src/game/world3d/p2GearRules.ts");
const B = await import("./src/game/bombBall.ts");
const G = await import("./src/game/heroGear.ts");

// 1. P2 loads & saves real equipped sword, shield, bow, outfit, arrows, and items from P2's save slot
const saveData = {
  heroName: "Kalmar",
  heroGender: "boy",
  hasSword: true,
  hasShield: true,
  hasBow: true,
  hasBombs: true,
  hasWaterSuit: true,
  arrows: 18,
  arrowsMax: 30,
  heroOutfit: "royal",
  wearSuit: "",
  apples: 3,
  mushrooms: 2,
  fish: 1,
  cooked: 1,
  wood: 12,
  rocks: 5,
  coins: 77,
  hp: 8,
  heartsExtra: 1,
  quests: {},
};
G.addGear(saveData.quests, "giant_glowing_sword", 1);
G.addGear(saveData.quests, "starforged_bow", 1);

let prof = P.profileFromSaveData(1, saveData);
assert.equal(prof.heroName, "Kalmar");
assert.equal(prof.hasShield, true);
assert.equal(prof.hasBow, true);
assert.equal(prof.hasBombs, true);
assert.equal(prof.arrows, 18);
assert.equal(prof.heroOutfit, "royal");
assert.equal(P.p2VisualOutfitId(prof), "royal");
assert.equal(PG.p2AttackPower(prof), 1, "Hero sword starts at ATK 1");

// Equip Giant Glowing Sword -> updates quests, attack power, and save patch
const eqSword = PG.equipP2Melee(prof, "giant_glowing_sword");
prof = eqSword.profile;
assert.equal(PG.p2EquippedMelee(prof)?.id, "giant_glowing_sword");
assert.ok(PG.p2AttackPower(prof) >= 3, "Giant Glowing Sword increases P2 attack power");
assert.ok(eqSword.patch.quests && eqSword.patch.holding === "sword");

// Equip Starforged Bow -> updates quests & save patch
const eqBow = PG.equipP2Bow(prof, "starforged_bow");
prof = eqBow.profile;
assert.equal(PG.p2EquippedBow(prof)?.id, "starforged_bow");

// Equip outfit & temple suit -> updates visual outfit id & save patch
const eqOut = P.equipP2Outfit(prof, "fire", "");
prof = eqOut.profile;
assert.equal(P.p2VisualOutfitId(prof), "fire");
assert.equal(eqOut.patch.heroOutfit, "fire");
const eqSuit = P.equipP2Outfit(prof, "fire", "water");
prof = eqSuit.profile;
assert.equal(P.p2VisualOutfitId(prof), "suit-water");

// Eat food from P2 backpack -> heals HP, decrements count, returns save patch
const ate = P.eatP2Food(prof, "apples", 8, prof.maxHp);
assert.equal(ate.ok, true);
assert.equal(ate.profile.apples, 2);
assert.equal(ate.nextHp, 12);
assert.equal(ate.patch.apples, 2);
assert.equal(ate.patch.hp, 12);

// Consume arrows when firing P2 bow -> decrements arrows, blocks at 0
const shot = P.consumeP2Arrow(prof, 1);
assert.equal(shot.ok, true);
assert.equal(shot.profile.arrows, 17);
const emptyShot = P.consumeP2Arrow({ ...prof, arrows: 0 }, 1);
assert.equal(emptyShot.ok, false);

// 2. P2 movement speed & sword swing speed match P1's constants/parity (NOT slow!)
assert.equal(R.P2_TUNE.walkCap, 3.12, "gentle walk cap matches HERO_WALK_CAP (NUM-132)");
assert.equal(R.P2_TUNE.walk, 8.2, "full run speed matches P1 runCap 8.2 m/s (NUM-132)");
assert.equal(R.P2_TUNE.dash, 11.32, "sprint speed matches P1 8.2 * 1.38 = 11.32 m/s (NUM-132)");
assert.ok(R.P2_TUNE.swingS <= 0.25, "sword swing is snappy (<= 0.25s), got " + R.P2_TUNE.swingS);
assert.ok(R.P2_SLASH.r >= 2.0, "sword reach matches P1");

const flat = () => 0;
const free = () => null;
// Full-stick run accelerates cleanly near 10 m/s
let p2 = R.freshP2(0, 0, 0, 0);
for (let k = 0; k < 40; k++) p2 = R.stepP2(p2, { ...R.NO_INPUT, moveY: 1 }, 0, 1 / 60, flat, free);
assert.ok(p2.speed > 7.7 && p2.speed <= 8.201, "P2 runs at ~8.2 m/s, got " + p2.speed);
// Sprint/dash accelerates cleanly near 13.8 m/s
let p2s = R.freshP2(0, 0, 0, 0);
for (let k = 0; k < 40; k++) p2s = R.stepP2(p2s, { ...R.NO_INPUT, moveY: 1, dash: true }, 0, 1 / 60, flat, free);
assert.ok(p2s.speed > 10.6 && p2s.speed <= 11.321, "P2 sprints at ~11.3 m/s, got " + p2s.speed);
// 3-hit sword combo cycles 0 -> 1 -> 2
let c = R.freshP2(0, 0, 0, 0);
c = R.stepP2(c, { ...R.NO_INPUT, swing: true }, 0, 1 / 60, flat, free);
assert.equal(c.combo, 0);
for (let k = 0; k < 18; k++) c = R.stepP2(c, R.NO_INPUT, 0, 1 / 60, flat, free);
c = R.stepP2(c, { ...R.NO_INPUT, swing: true }, 0, 1 / 60, flat, free);
assert.equal(c.combo, 1);
for (let k = 0; k < 18; k++) c = R.stepP2(c, R.NO_INPUT, 0, 1 / 60, flat, free);
c = R.stepP2(c, { ...R.NO_INPUT, swing: true }, 0, 1 / 60, flat, free);
assert.equal(c.combo, 2);
// Dodge roll triggers cleanly
let rl = R.freshP2(0, 0, 0, 0);
rl = R.stepP2(rl, { ...R.NO_INPUT, roll: true }, 0, 1 / 60, flat, free);
assert.ok(rl.rollT > 0 && rl.speed > 4, "P2 dodge roll burst");

// 3. P2 Rechargeable bombs (1.2s cooldown, infinite, NO bomb count)
assert.equal(B.BOMB_COOLDOWN, 1.2);
const bs = B.freshBombBall();
const pose = { x: 0, y: 0, z: 0, yaw: Math.PI, speed: 5 };
assert.equal(B.applyBombCmd(bs, "lb", pose, flat).event, "spawn");
assert.equal(bs.phase, "held");
assert.equal(B.applyBombCmd(bs, "throw", pose, flat).event, "throw");
assert.equal(bs.phase, "world");
B.stepBombBall(bs, 0.1, flat);
const det = B.applyBombCmd(bs, "lb", pose, flat);
assert.equal(det.event, "detonate");
assert.ok(det.blast);
assert.equal(bs.phase, "cooldown");
assert.equal(bs.cool, 1.2);
// During cooldown cannot spawn; after 1.25s can spawn again infinitely
assert.equal(B.applyBombCmd(bs, "lb", pose, flat).event, "cooldown");
B.stepBombBall(bs, 1.25, flat);
assert.equal(bs.phase, "idle");
assert.equal(B.applyBombCmd(bs, "lb", pose, flat).event, "spawn");

// 4. Co-op Distance Pull Tether (zero inside soft radius, smooth increasing pull beyond soft, safe catch-up beyond hard)
const p1 = { x: 0, y: 0, z: 0, yaw: 0 };
const inside = R.computeCoopTether(p1, { x: 30, z: 0 });
assert.equal(inside.active, false);
assert.equal(inside.strength, 0);
assert.equal(inside.pullSpeed, 0);
assert.equal(inside.needsWarp, false);

const nearPull = R.computeCoopTether(p1, { x: 52, z: 0 });
const farPull = R.computeCoopTether(p1, { x: 75, z: 0 });
assert.equal(nearPull.active, true);
assert.equal(farPull.active, true);
assert.ok(farPull.strength > nearPull.strength, "pull strength increases with distance");
assert.ok(farPull.pullSpeed > nearPull.pullSpeed, "pull speed increases with distance");
assert.equal(nearPull.needsWarp, false);
assert.equal(farPull.needsWarp, false);
assert.ok(nearPull.dirX < -0.99, "pulls from +X back toward P1 at origin");

// Stepping tether drags P2 closer to P1 along terrain
let dragged = R.freshP2(60, 0, 0, 0);
const resDrag = R.stepCoopTether(p1, dragged, 0.05, flat, free);
assert.equal(resDrag.warped, false);
assert.ok(resDrag.state.x < 60, "P2 smoothly pulled closer to P1");

// Beyond hardRadius -> safe catch-up warp near P1 (not stranded)
const tooFar = R.freshP2(110, 0, 0, 0);
const resWarp = R.stepCoopTether(p1, tooFar, 0.05, flat, free);
assert.equal(resWarp.warped, true);
assert.ok(Math.hypot(resWarp.state.x - p1.x, resWarp.state.z - p1.z) <= R.COOP_TETHER.warpDropDist + 0.5, "P2 safely caught up beside P1");

// Tag Mode uses generous soft radius so Tag chases stay fun
const tagMid = R.computeCoopTether(p1, { x: 50, z: 0 }, { tagActive: true });
assert.equal(tagMid.active, false, "Tag Mode allows wider free chase radius");

console.log("NUM114_OK");
`;

test("NUM-114: real P2 save persistence, P1-parity movement/combat, rechargeable bombs & co-op distance tether", () => {
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 1 << 24,
  });
  assert.match(raw, /NUM114_OK/);
});
