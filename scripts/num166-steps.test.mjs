// NUM-166: surface step sounds and fading hero footprints.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { register } from "node:module";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import ts from "typescript";

register("./_tsresolve.mjs", import.meta.url);
const S = await import("../src/game/world3d/stepGround.ts");
const P = await import("../src/game/world3d/heroPrintRules.ts");
const I = await import("../src/game/world3d/island/islandShape.ts");
const { footContacts } = await import("../src/game/sfxSched.ts");

const grounds = ["grass", "dirt", "sand", "rock", "stone", "wood", "snow", "water"];
const flat = () => 0;
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("NUM-166: every ground has its own step clips and each clip exists", () => {
  assert.deepEqual(Object.keys(S.STEP_CLIPS).sort(), [...grounds].sort());
  const seen = new Set();
  for (const g of grounds) {
    const clips = S.STEP_CLIPS[g];
    assert.ok(clips.length > 0, g + " has no clips");
    for (const clip of clips) {
      const file = new URL("../public/game/sfx/" + clip + ".mp3", import.meta.url);
      if (clip.startsWith("footstep-")) {
        const size = Number(execFileSync("git", ["cat-file", "-s", ":public/game/sfx/" + clip + ".mp3"], { encoding: "utf8" }));
        assert.ok(size > 0, clip + " is missing from Git");
      } else {
        assert.ok(existsSync(file), clip + " is missing");
        assert.ok(statSync(file).size > 0, clip + " is empty");
      }
      assert.ok(!seen.has(clip), clip + " is shared by more than one ground");
      seen.add(clip);
    }
  }
});

test("NUM-166: known spots report the ground under the hero", () => {
  assert.equal(I.ISLAND_ON, false);
  const spots = [
    [0, -1610, "sand", "beach"],
    [1080, -520, "sand", "desert"],
    [500, 30, "stone", "Ringhold"],
    [0, 76, "wood", "drawbridge"],
    [280, 195, "snow", "Sled Hill"],
    [120, 1060, "snow", "snowy mountain"],
    [3, -92, "dirt", "dirt path"],
    [40, -20, "grass", "grass"],
  ];
  for (const [x, z, expected, name] of spots) {
    assert.equal(S.stepGroundAt(x, z, "meadow", { island: true }), expected, name + " (" + x + ", " + z + ")");
  }
});

test("NUM-166: only sand, snow and dirt take footprints", () => {
  const s = P.createHeroPrints();
  for (const g of grounds) {
    const soft = ["sand", "snow", "dirt"].includes(g);
    assert.equal(P.printGround(g), soft, g);
    const before = s.active;
    const i = s.add(g, -1, 0, 0, 0, flat);
    if (soft) {
      assert.ok(i >= 0, g);
      assert.equal(s.prints[i].ground, g);
      assert.equal(s.prints[i].active, true);
      assert.equal(s.active, before + 1);
    } else {
      assert.equal(i, -1, g);
      assert.equal(s.active, before, g);
    }
  }
  assert.deepEqual(Object.keys(P.HERO_PRINT_STYLE).sort(), ["dirt", "sand", "snow"]);
  assert.ok(P.HERO_PRINT_STYLE.dirt.alpha < P.HERO_PRINT_STYLE.sand.alpha);
  assert.ok(P.HERO_PRINT_STYLE.dirt.alpha < P.HERO_PRINT_STYLE.snow.alpha);
});

test("NUM-166: footprints alternate left and right", () => {
  for (const initial of [-1, 1]) {
    const s = P.createHeroPrints();
    const sides = Array.from({ length: 8 }, () => {
      const side = s.step(initial);
      const i = s.add("sand", side, side * 0.14, 0, 0, flat);
      return s.prints[i].side;
    });
    assert.deepEqual(sides, Array.from({ length: 8 }, (_, n) => (n % 2 === 0 ? initial : -initial)));
    s.clear();
    assert.equal(s.step(initial), initial);
  }
  const s = P.createHeroPrints();
  assert.deepEqual([s.step(), s.step(), s.step(), s.step()], [-1, 1, -1, 1]);
  assert.deepEqual([0, 1, 2, 3].map((k) => P.phaseFoot(Math.PI / 2 + k * Math.PI)), [-1, 1, -1, 1]);
});

test("NUM-166: 60 footprints at most, reusing the oldest", () => {
  assert.equal(P.HERO_PRINT_CAP, 60);
  const s = P.createHeroPrints();
  const original = [...s.prints];
  assert.equal(original.length, 60);
  for (let n = 0; n < 60; n++) {
    assert.equal(s.add("sand", n % 2 ? 1 : -1, n, 0, 0, flat), n);
    s.advance(0.01);
  }
  assert.equal(s.active, 60);
  assert.equal(s.used, 60);

  // A hard-ground step must not evict an existing print.
  assert.equal(s.add("stone", -1, 999, 0, 0, flat), -1);
  assert.equal(s.next, 0);

  for (let n = 0; n < 65; n++) {
    const oldest = original.reduce((a, b) => (b.age > a.age ? b : a));
    const i = s.add("dirt", n % 2 ? 1 : -1, 100 + n, 0, 0, flat);
    assert.equal(i, n % 60);
    assert.equal(s.prints[i], original[i]);
    assert.equal(s.prints[i], oldest);
    assert.equal(s.prints[i].age, 0);
    assert.equal(s.prints[i].ground, "dirt");
    assert.equal(s.prints[i].life, 6);
    assert.equal(s.prints.length, 60);
    assert.equal(s.active, 60);
    assert.equal(s.used, 60);
    s.advance(0.01);
  }
});

test("NUM-166: sand and snow prints fade in 12 seconds, dirt in 6", () => {
  for (const [g, life] of [["sand", 12], ["snow", 12], ["dirt", 6]]) {
    const s = P.createHeroPrints();
    assert.equal(P.HERO_PRINT_STYLE[g].life, life);
    const p = s.prints[s.add(g, -1, 0, 0, 0, flat)];
    const alpha = () => P.printAlpha(p.age, p.life, p.strength);
    assert.equal(p.life, life);
    assert.equal(alpha(), p.strength);
    let previous = alpha();
    for (let t = 0; t < life - 0.5; t += 0.5) {
      s.advance(0.5);
      assert.equal(p.active, true, g + " still visible at " + p.age);
      assert.ok(alpha() > 0, g + " alpha at " + p.age);
      assert.ok(alpha() <= previous, g + " fade is monotonic");
      if (p.age >= life / 2) assert.ok(alpha() < previous, g + " fades during the second half");
      previous = alpha();
    }
    s.advance(0.5);
    assert.equal(p.age, life);
    assert.equal(alpha(), 0);
    assert.equal(p.active, false);
    assert.equal(s.active, 0);

    const reused = s.add("snow", 1, 1, 1, 0, flat);
    assert.equal(reused, 1);
    s.clear();
    assert.equal(s.active, 0);
    assert.equal(s.used, 0);
    assert.equal(s.next, 0);
    assert.ok(s.prints.every((q) => !q.active));
  }
});

test("NUM-166: walking, running and sprinting trigger both the step sound and the footprint", () => {
  const src = read("src/game/world3d/WorldCanvas.tsx");
  const start = src.indexOf("if (!freeze && live.grounded && !live.climbing && !live.zipping && !live.mounted && !live.bigDaddy && live.groundSpeed > 0.7");
  assert.ok(start >= 0, "step event exists");
  const stop = src.indexOf("if (consumeCamAlign())", start);
  assert.ok(stop > start);
  const js = ts.transpileModule(src.slice(start, stop), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;

  for (const [gait, speed] of [["walking", 3], ["running", 9], ["sprinting", 13]]) {
    for (const [x, z, expected] of [[0, -1610, "sand"], [280, 195, "snow"], [3, -92, "dirt"], [40, -20, "grass"]]) {
      const prints = P.createHeroPrints();
      const sounds = [];
      const ctx = {
        freeze: false, dt: 1 / 30, worldId: "meadow", group: {}, Math,
        live: { x, z, y: 0, grounded: true, groundSpeed: speed, speed, strafe: 0, footPhase: 0, house: null, realm: "surface", dungeon: false },
        moveT: { current: 0 }, stepAcc: { current: 0 }, footContacts,
        stepGroundAt: (a, b, w, o) => S.stepGroundAt(a, b, w, { ...o, island: true }),
        isDungeon: () => false, puffAt() {},
        sfx: { step: (kind) => sounds.push(kind), rustle() {}, splash() {} },
        heroFootstep: (_hero, _world, contacts) => {
          for (let n = 0; n < contacts; n++) prints.add(expected, prints.step(), x, z, 0, flat);
        },
      };
      const run = new vm.Script(js);
      vm.createContext(ctx);
      for (let frame = 0; frame < 60; frame++) {
        ctx.live.footPhase += ctx.dt * Math.max(4.2, 3 + speed * 1.45);
        run.runInContext(ctx);
      }
      assert.ok(sounds.length >= 2, gait + " makes step sounds on " + expected);
      assert.ok(sounds.every((k) => k === expected), gait + " sounds match " + expected);
      assert.equal(prints.active, P.printGround(expected) ? sounds.length : 0, gait + " footprints on " + expected);
    }
  }
});

test("NUM-166: toes follow the hero's travel direction and left and right prints stay on their own sides", async () => {
  const THREE = await import("three");
  const src = read("src/game/world3d/HeroFootprints.tsx");
  assert.match(src, /heroPrintPose\(side, live, have \? \(side === -1 \? a : b\) : null\)/);
  assert.match(src, /state\.add\(kind, side, x, z, pose\.yaw, height, scale\)/);

  // Use the renderer's actual matrix writer to check the direction of the drawn toes.
  const start = src.indexOf("function writePrint(");
  const end = src.indexOf("function findBoots(", start);
  assert.ok(start >= 0 && end > start);
  const s = P.createHeroPrints();
  const matrix = new THREE.Matrix4();
  const ctx = {
    state: s, matrix, normal: new THREE.Vector3(), forward: new THREE.Vector3(), right: new THREE.Vector3(),
    Math, colors: { sand: new THREE.Color(), snow: new THREE.Color(), dirt: new THREE.Color() },
  };
  vm.createContext(ctx);
  vm.runInContext(ts.transpileModule(src.slice(start, end), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, ctx);
  const mesh = { setMatrixAt() {}, setColorAt() {} };

  for (const yaw of [0, Math.PI / 4, Math.PI / 2, 2.4, Math.PI, -Math.PI / 2, -0.7]) {
    const heroRoot = new THREE.Group();
    heroRoot.position.set(12, 0, -8);
    heroRoot.rotation.y = yaw;
    heroRoot.updateMatrixWorld(true);
    const origin = heroRoot.localToWorld(new THREE.Vector3(0, 0, 0));
    const ahead = heroRoot.localToWorld(new THREE.Vector3(0, 0, -1)).sub(origin);
    const travel = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    assert.ok(ahead.distanceTo(travel) < 1e-9, "hero model forward at yaw " + yaw);
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

    for (const useBoots of [true, false]) {
      for (const side of [-1, 1]) {
        // The hero's left boot is on local -x and the right boot on local +x.
        const boot = useBoots ? heroRoot.localToWorld(new THREE.Vector3(side * 0.16, 0.12, 0)) : null;
        const pose = P.heroPrintPose(side, { x: origin.x, z: origin.z, yaw }, boot);
        const i = s.add("sand", side, pose.x, pose.z, pose.yaw, flat);
        assert.ok(i >= 0);
        ctx.writePrint(mesh, i);
        const heel = new THREE.Vector3(0, 0, -0.108).applyMatrix4(matrix);
        const toe = new THREE.Vector3(0, 0, 0.065).applyMatrix4(matrix);
        const direction = toe.sub(heel).normalize();
        const label = (useBoots ? "boots" : "fallback") + ", side " + side + ", yaw " + yaw;
        assert.ok(direction.dot(travel) > 0.99, label + ": toes point " + direction.toArray());
        const lateral = (s.prints[i].x - origin.x) * right.x + (s.prints[i].z - origin.z) * right.z;
        assert.ok(lateral * side > 0.1, label + ": lateral offset " + lateral);
      }
    }
  }
});

test("NUM-166: dirt prints are clearly stronger than before but still lighter than sand", () => {
  const s = P.createHeroPrints();
  const dirt = s.prints[s.add("dirt", -1, 0, 0, 0, flat)];
  assert.ok(dirt.strength >= 0.4, "dirt starting opacity " + dirt.strength);
  assert.ok(dirt.strength < P.HERO_PRINT_STYLE.sand.alpha);
  assert.equal(P.printAlpha(0, dirt.life, dirt.strength), dirt.strength);
  assert.equal(dirt.life, 6);
});

test("NUM-166: consecutive prints alternate when skipped frames detect the same foot twice", () => {
  const src = read("src/game/world3d/HeroFootprints.tsx");
  assert.match(src, /side = state\.chooseSide\(side, live\.playT\)/);
  assert.match(src, /state\.rememberPrint\(side, live\.playT\)/);

  const s = P.createHeroPrints();
  const place = (detected, time, ground = "sand") => {
    const side = s.chooseSide(detected, time);
    s.lastSide = side;
    const i = s.add(ground, side, 0, time, 0, flat);
    if (i >= 0) s.rememberPrint(side, time);
    return i >= 0 ? s.prints[i].side : null;
  };
  const detected = [-1, -1, 1, 1, -1, 1, -1, -1];
  assert.deepEqual(detected.map((d, n) => place(d, 10 + n * 0.1)), [-1, 1, -1, 1, -1, 1, -1, 1]);

  // Crossing hard ground and returning during the same walk still alternates with the last print.
  assert.equal(place(1, 10.8, "grass"), null);
  assert.equal(place(1, 10.9), -1);

  // A new walk after a pause starts with the detected foot.
  assert.equal(place(-1, 10.9 + P.HERO_PRINT_WALK_GAP + 0.1), -1);
  s.clear();
  assert.equal(place(1, 20), 1);
  assert.equal(place(1, 20.1), -1);
});

test("NUM-237: hero footsteps use three variants per surface at a modest volume and follow foot contacts", () => {
  for (const g of ["grass", "dirt", "wood", "stone", "snow"]) {
    assert.deepEqual(S.STEP_CLIPS[g], [1, 2, 3].map((n) => "footstep-" + g + "-" + n));
  }
  const audio = read("src/game/audio.ts");
  assert.match(audio, /playClip\(stepClip, heavy \? 0\.4 : 0\.3/);
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /footContacts\(stepAcc\.current, live\.footPhase, live\.groundSpeed\)/);
  assert.match(audio, /SHIELD_METAL = \["shield-block-metal"\]/);
  assert.match(audio, /SHIELD_WOOD = \["shield-block-wood"\]/);
  for (const n of ["shield-raise", "shield-block-metal", "shield-block-wood", "shield-sled-slide-loop", "shield-sled-hop"]) {
    assert.equal(execFileSync("git", ["ls-files", "public/game/sfx/" + n + ".mp3"], { encoding: "utf8" }).trim(), "public/game/sfx/" + n + ".mp3");
  }
});
