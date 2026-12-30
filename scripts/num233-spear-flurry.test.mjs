import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import ts from "typescript";
import * as THREE from "three";

const root = fileURLToPath(new URL("../", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "num233-flurry-"));
after(() => rmSync(dir, { recursive: true, force: true }));
const built = new Set();
function build(file) {
  file = resolve(file);
  if (!existsSync(file)) file += ".ts";
  const name = basename(file, ".ts") + ".mjs";
  if (built.has(name)) return "./" + name;
  built.add(name);
  let js = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  js = js.replace(/from\s+["']([^"']+)["']/g, (whole, spec) => {
    if (spec === "three") return 'from "' + pathToFileURL(join(root, "node_modules/three/build/three.module.js")).href + '"';
    if (spec.startsWith("three/")) return 'from "' + pathToFileURL(join(root, "node_modules", spec)).href + '"';
    if (spec.startsWith(".")) return 'from "' + build(resolve(dirname(file), spec)) + '"';
    return whole;
  });
  writeFileSync(join(dir, name), js);
  return "./" + name;
}
const load = (name) => import(pathToFileURL(join(dir, build(join(root, "src/game", name)))).href);
const F = await load("world3d/spearFlurry.ts");
const M = await load("world3d/meleeFeel.ts");
const H = await load("world3d/heavySword.ts");
const S = await load("world3d/spearPose.ts");
const spin = await load("hurricaneSpin.ts");
const bow = await load("bowAim.ts");
const source = (name) => readFileSync(join(root, name), "utf8");
const wc = source("src/game/world3d/WorldCanvas.tsx");

function between(text, start, end) {
  const a = text.indexOf(start);
  assert.ok(a >= 0, "missing start: " + start);
  const b = text.indexOf(end, a + start.length);
  assert.ok(b > a, "missing end: " + end);
  return text.slice(a, b);
}

// Run the actual Player controller sections, with only the surrounding world stubbed out.
const controller = [
  between(wc, "    // NUM-233: drop the spear special", "      let wantBomb = consumeBomb();"),
  between(wc, "      let wantBomb = consumeBomb();", "      if (!live.heldRock && !live.heldWood && !live.carry) ({ wantSwing"),
  between(wc, "      if (!live.heldRock && !live.heldWood && !live.carry) ({ wantSwing", "      {\n        // Brief 8: an item that can't work here"),
  between(wc, "      // Run 513 BOMB_BALL", "      if (live.holding === \"boom\" && g.hasBoom"),
  between(wc, "      if (live.holding === \"boom\" && g.hasBoom", "        const h = handPos();\n        const fx = -Math.sin(live.yaw);") + "      }\n",
  between(wc, '      if ((live.holding === "bow" &&', "        live.bowNock = bo.nocked;"),
  between(wc, "      // NUM-233: hold with a spear", "      // Run 430 JUMP_DOUBLE"),
  between(wc, "      if (live.swinging && live.holding === \"sword\" && (g.hasSword || meleeGear()) && !live.spinning) {\n        const t = live.swingU;", "          const fx = -Math.sin(live.yaw);"),
  "          hits.add(M.currentMeleeId());\n        }\n      }\n    }\n",
].join("\n");
// The bow section above only evaluates the bow button; close that extracted conditional.
const balanced = controller.replace(
  between(wc, '      if ((live.holding === "bow" &&', "        live.bowNock = bo.nocked;"),
  between(wc, '      if ((live.holding === "bow" &&', "        live.bowNock = bo.nocked;") +
    "        if (bo.draw) bowActions++;\n        if (bo.fire) bowActions++;\n      }\n",
);
const compiled = new vm.Script(ts.transpileModule("(function(){\n" + balanced + "\n})()", {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText);

const stickBlock = source("src/game/heroGear.ts").match(/id: "fallen_stick",[\s\S]*?model: "fallen_stick"/);
const stickType = stickBlock?.[0].match(/type: "([^"]+)"/)?.[1];

function harness(gear = "spear", fps = 60) {
  F.resetSpearFlurry(F.spearFlurry);
  F.resetSpearFlurry(F.spearFlurryP2);
  M.melee.active = false;
  const dt = 1 / fps;
  const live = {
    holding: "sword", blade: "steel", grounded: true, raft: -1, wildRide: -1,
    swingU: 0, combo: 0, swingKind: 0, playT: 1, swingEndAt: -10,
    x: 0, y: 0, z: 0, yaw: 0, speed: 0, timeScale: 1,
    chargeHold: 0, chargeU: 0, chargeLvl: 0, dizzyT: 0, arrows: [], booms: [],
  };
  const g = { hasSword: true, hasBombs: true, hasBow: true, hasBoom: true };
  const input = { held: false, queued: false, bomb: false, throw: false };
  const events = { starts: [], sounds: [], bombs: [], boomerangs: 0 };
  const hits = new Set();
  const state = { gear, fps, dt, time: 0, live, input, events, hits, g };
  const noop = () => {};
  const sfx = new Proxy({}, { get: () => noop });
  const consume = (key) => { const v = input[key]; input[key] = false; return v; };
  const env = {
    ...F, ...M, ...H, ...bow,
    M, live, g, dt, hits, worldId: "meadow", rt: {}, freeze: false,
    GEAR: { spear: { type: "spear" }, sword: { type: "sword" }, fallen_stick: { type: stickType } },
    meleeGear: () => state.gear,
    bowGear: () => null,
    isSwingHeld: () => input.held,
    consumeSwing: () => consume("queued"),
    consumeBomb: () => consume("bomb"),
    consumeThrow: () => consume("throw"),
    consumeBombThrow: () => false,
    consumeBombDrop: () => false,
    gateItems: (_dt, a, b, c) => ({ wantSwing: a, wantBomb: b, wantThrow: c }),
    bombBall: { phase: "idle" },
    applyBombCmd: (_b, cmd) => { events.bombs.push(cmd); return { event: "spawn" }; },
    cancelHeld: noop,
    bowBtn: { mode: "idle", t: 0 },
    bowActions: 0,
    bounce: { on: false },
    bouncePlan: noop, bounceStep: noop, bounceReset: noop,
    collideWorld: (x, z) => ({ x, z }),
    hardAt: noop, heightAt: () => 0,
    heavySword: () => live.holding === "sword" && live.blade !== "knife",
    swingRate: () => 1,
    sneakSwingStep: (u, d) => u + d,
    swordLocked: () => false,
    sneakTarget: () => null,
    updateSneakPrompt: noop,
    consumeSneakStrikeTap: () => Boolean(consume("sneak")),
    stepHurricaneSpin: spin.stepHurricaneSpin,
    hasLearnedSpin: () => true,
    sfx, heroVoice: noop,
    playSlot: (name) => events.sounds.push(name),
    cutCue: { current: 0 }, slamCue: { current: 0 }, slamAirT: { current: 0 },
    swingTap: { current: false }, vy: { current: 0 },
    swingStruck: false,
    beginMelee: (spear) => {
      M.beginMelee(spear);
      events.starts.push({ time: state.time, id: M.currentMeleeId(), phase: F.spearFlurry.phase, spear });
    },
    Math: Object.create(Math),
    worldMeleeBlocked: M.worldMeleeBlocked,
  };
  env.Math.random = () => 1;
  vm.createContext(env);
  state.env = env;
  state.step = () => {
    state.time += dt;
    live.playT += dt;
    compiled.runInContext(env);
  };
  state.run = (seconds, each) => {
    const n = Math.round(seconds * fps);
    for (let i = 0; i < n; i++) { state.step(); each?.(state); }
  };
  state.press = () => { input.held = true; input.queued = true; };
  state.release = () => { input.held = false; };
  state.tap = () => { state.press(); state.step(); state.release(); };
  state.charge = () => {
    state.press();
    state.run(0.5);
    assert.equal(F.spearFlurry.phase, "charge");
    state.release();
  };
  return state;
}

const near = (a, b, tolerance, message) =>
  assert.ok(Math.abs(a - b) <= tolerance + 1e-8, (message ?? "") + ": " + a + " vs " + b);

for (const fps of [20, 30, 40, 50, 60, 120, 144]) {
  test("hold and release: 25 separate stabs in 2.5 s, then 1.5 s recovery at " + fps + " fps", () => {
    const h = harness("spear", fps);
    h.charge();
    assert.equal(h.events.starts.length, 1, "holding starts with the initial single stab only");
    assert.equal(h.live.charging, true, "the spear stays drawn back while held");
    h.step();
    const releasedAt = h.time;
    assert.equal(F.spearFlurry.phase, "flurry");
    assert.equal(h.live.charging, false);
    let recoveredAt = null, endedAt = null;
    while (h.time < releasedAt + 5) {
      h.step();
      if (recoveredAt === null && F.spearFlurry.phase === "breath") recoveredAt = h.time;
      if (recoveredAt !== null && F.spearFlurry.phase === "idle") { endedAt = h.time; break; }
    }
    const stabs = h.events.starts.filter((e) => e.phase === "flurry");
    assert.equal(stabs.length, 25);
    assert.equal(h.events.starts.length, 26);
    assert.equal(new Set(stabs.map((e) => e.id)).size, 25);
    for (const s of stabs) assert.ok(h.hits.has(s.id), "flurry stab has an active hit frame");
    assert.ok(recoveredAt !== null && endedAt !== null);
    near(recoveredAt - releasedAt, 2.5, h.dt, "flurry duration");
    near(endedAt - recoveredAt, 1.5, h.dt, "recovery duration");
    near(endedAt - releasedAt, 4, h.dt, "total duration");
    assert.deepEqual(h.events.sounds.filter((s) => s === "hero-catch-breath"), ["hero-catch-breath"]);
  });
}

test("a tap is one normal 0.125 s stab and never starts a flurry", () => {
  for (const frames of [1, 2, 12]) {
    const h = harness();
    h.press();
    let ended = null;
    let endedTime = 0;
    for (let i = 0; i < 90; i++) {
      if (i === frames) h.release();
      const was = h.live.swinging;
      h.step();
      if (was && !h.live.swinging) { ended = h.time; endedTime = h.time; }
      assert.equal(F.spearFlurry.phase, "idle");
    }
    assert.ok(ended !== null);
    near(endedTime - h.events.starts[0].time, 0.125, h.dt, "single stab duration");
    assert.equal(h.events.starts.length, 1);
    assert.equal(h.events.starts[0].spear, true);
    assert.equal(h.events.sounds.length, 0);
  }
});

test("attacks during the flurry and recovery are discarded; a new tap works afterward", () => {
  const h = harness();
  h.charge();
  h.step();
  let recoveryFrames = 0;
  for (let i = 0; i < 300; i++) {
    const phase = F.spearFlurry.phase;
    if (phase === "idle") break;
    h.press();
    h.input.bomb = true;
    h.input.throw = true;
    h.input.sneak = true;
    h.step();
    if (F.spearFlurry.phase === "breath") {
      recoveryFrames++;
      assert.equal(h.live.swinging, false);
      assert.equal(h.live.swingBuf, false);
      for (const holding of ["bow", "boom", "none"]) {
        h.live.holding = holding;
        h.step();
        if (F.spearFlurry.phase !== "breath") break;
        assert.equal(h.live.swinging, false);
      }
      h.live.holding = "sword";
    }
  }
  assert.ok(recoveryFrames > 0);
  assert.equal(h.events.starts.filter((e) => e.phase === "flurry").length, 25);
  assert.equal(h.events.starts.length, 26);
  assert.equal(h.events.bombs.length, 0);
  assert.equal(h.env.bowActions, 0);
  assert.equal(F.spearFlurry.phase, "idle");

  // Continuing to hold after recovery must not start another charge.
  h.run(0.5);
  assert.equal(F.spearFlurry.phase, "idle");
  h.release();
  h.step();
  h.tap();
  h.run(0.5);
  assert.equal(h.events.starts.length, 27);
  assert.equal(h.events.starts.at(-1).phase, "idle");
});

for (const phase of ["charge", "flurry", "breath"]) {
  test("Player 2 keeps separate state and cannot change Player 1 during " + phase, () => {
    const h = harness();
    h.press();
    h.run(0.5);
    if (phase !== "charge") {
      h.release();
      h.step();
      h.run(phase === "breath" ? 2.6 : 0.5);
    }
    assert.equal(F.spearFlurry.phase, phase);
    const p1 = { ...F.spearFlurry };
    F.resetSpearFlurry(F.spearFlurryP2);
    assert.notEqual(F.spearFlurryP2, F.spearFlurry);
    assert.deepEqual({ ...F.spearFlurry }, p1);

    const actors = source("src/game/world3d/actors.tsx");
    const selections = [...actors.matchAll(/const myFlurry = ([^;]+);/g)];
    assert.equal(selections.length, 2);
    for (const m of selections) {
      const select = new Function("kneeCtx", "spearFlurry", "spearFlurryP2", "return " + m[1]);
      assert.equal(select({ playerId: "p2" }, F.spearFlurry, F.spearFlurryP2), F.spearFlurryP2);
      assert.equal(select({ playerId: "p1" }, F.spearFlurry, F.spearFlurryP2), F.spearFlurry);
    }
    assert.doesNotMatch(source("src/game/world3d/coopBuddy.tsx") + source("src/game/world3d/splitCoopRules.ts"), /spearFlurry/);
  });
}

test("interrupting the flurry cancels it, and swords keep their normal spin control", () => {
  const h = harness();
  h.charge();
  h.step();
  h.live.knock = { t: 0.1 };
  h.step();
  assert.equal(F.spearFlurry.phase, "idle");
  assert.equal(h.live.swinging, false);

  const sword = harness("sword");
  sword.press();
  sword.run(0.8);
  assert.equal(F.spearFlurry.phase, "idle");
  assert.equal(sword.events.starts.every((e) => !e.spear), true);
});

test("tired pose places both hands on the knees", () => {
  const actors = source("src/game/world3d/actors.tsx");
  const poseCode = between(actors, "        const t = myFlurry.t;", "        return;");
  const js = ts.transpileModule(poseCode, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const applyBody = new Function("myFlurry", "BREATH_S", "torso", "head", "root", "hopY", "lLeg", "rLeg", "lShin", "rShin", js);
  const add = (p, x, y, z = 0) => {
    const o = new THREE.Group();
    o.position.set(x, y, z);
    p.add(o);
    return o;
  };
  for (const kind of ["legacy", "default"]) {
    for (const t of [0.3, 0.375, 0.75, 1.125]) {
      const facing = new THREE.Group();
      const torso = add(facing, 0, 0.58, 0);
      const head = add(torso, 0, 0.6, 0);
      let arms, legs, knees;
      if (kind === "legacy") {
        arms = [-1, 1].map((side) => {
          const arm = add(torso, side * 0.228, 0.415, 0.01);
          const fore = add(arm, 0, -0.295, 0.01);
          const hand = add(fore, 0, -0.262, 0.025);
          return { arm, fore, hand, grip: hand, center: new THREE.Vector3() };
        });
        legs = [-1, 1].map((side) => add(facing, side * 0.16, 0.52, 0));
        knees = legs.map((leg) => add(leg, 0, -0.32, 0));
      } else {
        torso.position.y = 0.84 * 0.932 + 0.04;
        arms = [-1, 1].map((side) => {
          const arm = add(torso, side * 0.188, 0.301, 0);
          const fore = add(arm, side * 0.012, -0.263, 0.004);
          const hand = add(fore, -side * 0.008, -0.234, -0.008);
          const fist = add(hand, 0, 0, 0);
          return { arm, fore, hand, grip: fist, center: new THREE.Vector3(0, -0.065, -0.018) };
        });
        legs = [-1, 1].map((side) => add(facing, side * 0.095, 0.84 * 0.932, 0));
        knees = legs.map((leg, i) => add(leg, (i === 0 ? 1 : -1) * 0.003, (0.45 - 0.84) * 0.932, -0.012));
      }
      const blade = add(arms[1].hand, 0, kind === "default" ? -0.065 : 0, kind === "default" ? -0.018 : 0);
      const scratch = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
      applyBody(
        { t }, F.BREATH_S, { current: scratch[0] }, { current: head }, { current: facing }, { current: 0 },
        { current: legs[0] }, { current: legs[1] }, { current: knees[0] }, { current: knees[1] },
      );
      torso.quaternion.copy(scratch[0].quaternion);
      if (kind === "default") {
        // The visible default hero copies rotations but keeps its own leg positions.
        legs.forEach((leg, i) => leg.position.set((i === 0 ? -1 : 1) * 0.095, 0.84 * 0.932, 0));
      }
      assert.ok(torso.rotation.x < -1.2, "bends well forward at the hips");
      S.applyTiredPose({ facing, torso, left: arms[0], right: arms[1], blade }, knees[0], knees[1]);
      facing.updateMatrixWorld(true);
      for (let i = 0; i < 2; i++) {
        const a = i === 0 ? arms[0] : { grip: blade, center: new THREE.Vector3() };
        const hand = a.grip.localToWorld(a.center.clone());
        const knee = knees[i].getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.045, 0));
        assert.ok(hand.distanceTo(knee) < 0.02, kind + " hand to knee distance " + hand.distanceTo(knee));
      }
    }
  }
});

test("Fallen Stick is a wooden spear for taps and flurries and keeps its weak damage and durability", async () => {
  assert.equal(stickType, "spear");
  assert.equal(M.isSpearGear({ type: stickType }), true);
  assert.match(stickBlock[0], /attack: 0.5/);
  assert.match(stickBlock[0], /uses: 6/);

  const tap = harness("fallen_stick");
  tap.tap();
  tap.run(0.5);
  assert.equal(tap.events.starts.length, 1);
  assert.equal(tap.events.starts[0].spear, true);

  const h = harness("fallen_stick");
  h.charge();
  h.step();
  h.run(2.6);
  assert.equal(h.events.starts.filter((e) => e.phase === "flurry").length, 25);

  const { weaponModel } = await load("world3d/soldiers/soldierWeaponModels.ts");
  const model = weaponModel("fallen_stick");
  model.geo.computeBoundingBox();
  const pos = model.geo.attributes.position;
  const colors = model.geo.attributes.color;
  assert.ok(Math.abs(model.geo.boundingBox.max.y - model.len) < 0.01, "trail ends at the sharpened tip");
  const pale = new THREE.Color("#e8cfa0");
  let paleVertices = 0, tipVertices = 0;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 1.095) tipVertices++;
    if (pos.getY(i) > 0.82 && pos.getY(i) < 0.84) {
      const c = new THREE.Color(colors.getX(i), colors.getY(i), colors.getZ(i));
      if (Math.abs(c.r - pale.r) + Math.abs(c.g - pale.g) + Math.abs(c.b - pale.b) < 0.2) paleVertices++;
    }
  }
  assert.ok(tipVertices > 0);
  assert.ok(paleVertices > 0, "sharpened point is pale carved wood");

  const blade = new THREE.Group(), gear = new THREE.Group(), weapon = new THREE.Group();
  gear.name = "gear";
  weapon.userData.heldWeapon = { id: "fallen_stick", type: stickType, tip: model.len };
  blade.add(gear);
  gear.add(weapon);
  assert.equal(S.isHeldSpear(blade), true);
});
