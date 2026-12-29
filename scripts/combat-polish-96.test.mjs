// NUM-96 COMBAT_POLISH:
// 1. Dramatic slow-mo knockback air-pop hits & clean recovery
// 2. "Hit X for Sneak Strike" prompt, KeyX/touch wiring, dramatic slow wind-up -> 3x damage slam
// 3. Snappier base-tier enemy TTK, much stronger higher tiers, and non-gold varied per-species tier palettes
// 4. Only furry beasts roll; jumpy/springy Cinderjaw lizards; slimmer Frostmaw & Rustback + swaying spiky fur tufts
// 5. 1-2 rare fallen wooden sticks under trees (melee-only, 0.5x sword damage, snaps after 6 hits)
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;

const probe = String.raw`
const C = await import("./src/game/world3d/combatFeel557.ts");
const B = await import("./src/game/world3d/soldiers/soldierBrain.ts");
const D = await import("./src/game/world3d/soldiers/soldierDefs.ts");
const F = await import("./src/game/world3d/fallenSticks96.ts");
const G = await import("./src/game/heroGear.ts");
const RB = await import("./src/game/world3d/soldiers/rustbackModel.ts");
const FM = await import("./src/game/world3d/soldiers/frostmawModel.ts");
const WM = await import("./src/game/world3d/soldiers/soldierWeaponModels.ts");

const out = {};
const hero = (x, z, o = {}) => ({
  x, z, y: 0, noise: 0.4, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true, ...o,
});
function lone(kind, tier = 0, st = "chase") {
  const c = D.CAMPS.find((x) => x.kind === kind);
  const s = B.makeSoldier({ ...c, tiers: [tier], sleeper: -1 }, 0, 1.3);
  s.x = 0; s.z = 0; s.yaw = 0; s.seatX = 0; s.seatZ = 0; s.campX = 0; s.campZ = 0;
  s.st = st;
  s.alerted = st === "chase";
  return s;
}

// 1. Slow-mo knockback air-pop + recovery
{
  const s = lone("rustback", 2, "chase");
  const startHp = s.hp;
  const ev = B.stepSoldier(s, 1 / 30, hero(0, -1.5, { slash: { x: 0, z: 0, r: 2.5 }, power: 0.6 }), { canAttack: true, solid: null });
  const ky0 = s.ky;
  let maxKnockY = 0;
  for (let i = 0; i < 60; i++) {
    B.stepSoldier(s, 1 / 30, hero(0, 8), { canAttack: false, solid: null });
    if (s.knockY > maxKnockY) maxKnockY = s.knockY;
  }
  C.resetDrama();
  const dramaStart = C.dramaSlowmo();
  let minScale = 1;
  for (let i = 0; i < 30; i++) minScale = Math.min(minScale, C.stepDrama(0.03));
  const afterSpike = C.stepDrama(10);
  out.knock = {
    strong: ev.some((e) => e.k === "struck" && e.strong),
    hurt: s.hp < startHp,
    ky0,
    maxKnockY,
    endKnockY: s.knockY,
    dramaStart,
    minScale,
    afterSpike,
    dramaActive: C.dramaActive(),
  };
}

// 2. Sneak Strike prompt, tap, timing, 3x damage
{
  const f = { id: "rb1-0", x: 0, z: -2.0, unaware: true, dead: false };
  C.updateSneakPrompt(f);
  const pId = C.sneakPrompt()?.id ?? null;
  C.tapSneakStrike();
  const tap1 = C.consumeSneakStrikeTap();
  const tap2 = C.consumeSneakStrikeTap();
  C.updateSneakPrompt(null);
  const pCleared = C.sneakPrompt();

  const duWindup = C.sneakSwingStep(0.1, 0.1) - 0.1;
  const duSlam = C.sneakSwingStep(0.55, 0.1) - 0.55;

  const sNorm = lone("rustback", 2, "sit");
  const sSneak = lone("rustback", 2, "sit");
  const eNorm = B.stepSoldier(sNorm, 1 / 30, hero(0, -1.5, { slash: { x: 0, z: 0, r: 2.5 } }), { canAttack: true, solid: null }).find((e) => e.k === "struck");
  const eSneak = B.stepSoldier(sSneak, 1 / 30, hero(0, -1.5, { slash: { x: 0, z: 0, r: 2.5 }, sneak: true }), { canAttack: true, solid: null }).find((e) => e.k === "struck");
  out.sneak = { pId, tap1, tap2, pCleared, duWindup, duSlam, normDmg: eNorm.dmg, sneakDmg: eSneak.dmg, sneakStrong: eSneak.strong };
}

// 3. TTK, higher-tier scaling, non-gold varied palettes
{
  out.tierMul = D.TIER_MUL;
  out.kinds = {};
  for (const [id, k] of Object.entries(D.SOLDIER_KINDS)) {
    const s0 = lone(id, 0);
    const s2 = lone(id, 2);
    out.kinds[id] = {
      hp: k.hp,
      hp0: s0.maxHp,
      hp2: s2.maxHp,
      dmg0: B.soldierDmg(s0),
      dmg2: B.soldierDmg(s2),
      tiers: k.tiers,
    };
  }
}

// 4. Species movement (roll restricted to furry beasts, jumpy Cinderjaw lizards) + slim bellies + spiky fur tufts
{
  const rolls = {};
  const hops = {};
  for (const kind of Object.keys(D.SOLDIER_KINDS)) {
    let r = 0, h = 0;
    for (let trial = 0; trial < 5; trial++) {
      const s = lone(kind, 1, "chase");
      s.archer = false; // NUM-165: index 0 of a region's first camp is now an archer, who stands and shoots instead of rolling
      s.seed = 17 + trial * 97;
      s.rollCd = 0;
      s.hopCd = 0.2;
      for (let i = 0; i < 240; i++) {
        const ev = B.stepSoldier(s, 1 / 30, hero(0, 3.2, { swinging: i % 15 < 4 }), { canAttack: true, solid: null, canRoll: true });
        for (const e of ev) {
          if (e.k === "roll") r++;
          if (e.k === "hop") h++;
        }
      }
    }
    rolls[kind] = r;
    hops[kind] = h;
  }
  const rb = RB.rustbackRig(0);
  const fm = FM.frostmawRig(0);
  out.species = {
    rolls,
    hops,
    rbSlimX: RB.SLIM_X,
    fmSlimX: FM.SLIM_X,
    rbFurVerts: rb.fur?.getAttribute("position")?.count ?? 0,
    rbFurW: Boolean(rb.fur?.getAttribute("tuftW")),
    fmFurVerts: fm.fur?.getAttribute("position")?.count ?? 0,
    fmFurW: Boolean(fm.fur?.getAttribute("tuftW")),
  };
}

// 5. Rare fallen sticks under trees
{
  const stick = G.GEAR[F.FALLEN_STICK_ID];
  const q = {};
  G.addGear(q, F.FALLEN_STICK_ID, 1);
  G.setEquipped(q, "melee", F.FALLEN_STICK_ID);
  const eq = G.equippedGear(q, "melee");
  const hits = [];
  for (let i = 0; i < stick.uses; i++) hits.push(G.wearGearOnce(q, F.FALLEN_STICK_ID));
  const m = WM.weaponModel(F.FALLEN_STICK_ID);
  out.sticks = {
    spots: F.FALLEN_STICKS,
    stick,
    eq,
    hits,
    modelVerts: m.geo?.getAttribute("position")?.count ?? 0,
  };
}

console.log(JSON.stringify(out));
`;

const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const o = JSON.parse(raw.trim().split("\n").pop());

test("1. Dramatic slow-mo knockback: strong hit pops enemy airborne and arcs cleanly back to ground; slow-mo never sticks", () => {
  assert.equal(o.knock.strong, true);
  assert.equal(o.knock.hurt, true);
  assert.ok(o.knock.ky0 > 3.5, "ky0=" + o.knock.ky0);
  assert.ok(o.knock.maxKnockY > 0.35, "maxKnockY=" + o.knock.maxKnockY);
  assert.equal(o.knock.endKnockY, 0);
  assert.equal(o.knock.dramaStart, true);
  assert.ok(o.knock.minScale < 0.2 && o.knock.minScale >= 0.1, "minScale=" + o.knock.minScale); // V2 depth ~0.15x
  assert.equal(o.knock.afterSpike, 1);
  assert.equal(o.knock.dramaActive, false);
});

test("2. Sneak Strike: prompt state, KeyX/touch wiring, dramatic slow wind-up -> slam, and 3x damage", () => {
  assert.equal(o.sneak.pId, "rb1-0");
  assert.equal(o.sneak.tap1, true);
  assert.equal(o.sneak.tap2, false);
  assert.equal(o.sneak.pCleared, null);
  assert.ok(o.sneak.duSlam > o.sneak.duWindup * 2.5, `slam (${o.sneak.duSlam}) >> windup (${o.sneak.duWindup})`);
  assert.equal(o.sneak.sneakDmg, o.sneak.normDmg * 3);
  assert.equal(o.sneak.sneakStrong, true);

  const promptSrc = readFileSync(root + "src/game/components/SneakStrikePrompt.tsx", "utf8");
  assert.ok(promptSrc.includes("Hit X for Sneak Strike"));
  const owsSrc = readFileSync(root + "src/game/screens/OverworldScreen.tsx", "utf8");
  assert.ok(owsSrc.includes("<SneakStrikePrompt />"));
  const inpSrc = readFileSync(root + "src/game/input.ts", "utf8");
  assert.ok(inpSrc.includes('e.code === "KeyX"') && inpSrc.includes("tapSneakStrike()"));
});

test("3. Enemy TTK & Non-Gold Varied Tier Colors: snappier base HP, much stronger high tiers, zero gold", () => {
  const goldish = (hex) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return r > 175 && g > 140 && b < 110 && r - b > 90 && g - b > 60;
  };
  assert.ok(o.tierMul[2].hp >= 2.5);
  assert.ok(o.tierMul[2].dmg >= 4);

  const ladders = new Set();
  for (const [id, k] of Object.entries(o.kinds)) {
    assert.ok(k.hp >= 5 && k.hp <= 8, `${id} base HP (${k.hp}) is snappy`);
    assert.ok(k.hp2 >= k.hp0 * 2.5, `${id} tier 2 HP (${k.hp2}) >> tier 0 (${k.hp0})`);
    assert.ok(k.dmg2 > k.dmg0, `${id} tier 2 dmg > tier 0`);
    for (const [ti, t] of k.tiers.entries()) {
      assert.ok(!goldish(t.armor), `${id} tier ${ti} armor ${t.armor} must not be gold`);
      assert.ok(!goldish(t.trim), `${id} tier ${ti} trim ${t.trim} must not be gold`);
      assert.ok(!goldish(t.cloth), `${id} tier ${ti} cloth ${t.cloth} must not be gold`);
    }
    ladders.add(k.tiers.map((t) => t.armor).join(","));
  }
  assert.equal(ladders.size, Object.keys(o.kinds).length, "distinct tier color ladder per species");
});

test("4. Species movement & model polish: only furry beasts roll, jumpy/springy Cinderjaw lizards, slim bellies + spiky fur tufts", () => {
  assert.ok(o.species.rolls.rustback > 0, "rustback rolls");
  assert.ok(o.species.rolls.frostmaw > 0, "frostmaw rolls");
  for (const k of ["thornkin", "cinderjaw", "dunejackal", "hollowknight"]) {
    assert.equal(o.species.rolls[k], 0, k + " must NEVER roll");
  }
  assert.ok(o.species.hops.cinderjaw >= 8, "cinderjaw hops frequently: " + o.species.hops.cinderjaw);
  assert.ok(o.species.hops.cinderjaw > o.species.hops.hollowknight, "cinderjaw hops more than hollowknight");
  assert.ok(o.species.rbSlimX < 0.85, "Rustback slimmed");
  assert.ok(o.species.fmSlimX < 0.92, "Frostmaw slimmed");
  assert.ok(o.species.rbFurW && o.species.rbFurVerts > 300, "Rustback spiky fur tufts");
  assert.ok(o.species.fmFurW && o.species.fmFurVerts > 300, "Frostmaw spiky fur tufts");
});

test("5. Rare Fallen Sticks under trees: 1-2 in whole world, melee-only, half sword damage, snaps after 6 hits", () => {
  assert.ok(o.sticks.spots.length >= 1 && o.sticks.spots.length <= 2, "1-2 sticks in whole world");
  for (const s of o.sticks.spots) {
    const d = Math.hypot(s.x - s.treeX, s.z - s.treeZ);
    assert.ok(d > 0.6 && d < 2.5, `${s.id} tucked under its tree (d=${d})`);
  }
  assert.equal(o.sticks.stick.kind, "melee");
  assert.equal(o.sticks.stick.attack, 0.5);
  assert.ok(o.sticks.stick.uses >= 5 && o.sticks.stick.uses <= 6);
  assert.equal(o.sticks.eq, "fallen_stick");
  for (let i = 0; i < o.sticks.hits.length - 1; i++) assert.equal(o.sticks.hits[i].broke, false);
  const last = o.sticks.hits[o.sticks.hits.length - 1];
  assert.equal(last.broke, true);
  assert.equal(last.copiesLeft, 0);
  assert.ok(o.sticks.modelVerts > 50, "fallen_stick 3D model");
  const wcSrc = readFileSync(root + "src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.ok(wcSrc.includes("<FallenSticks />"));
});
