// NUM-186: every way out of knee ball returns the hero to normal, on his feet.
import { test, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const { kneeLive } = E.L;
const { live } = E.W;
const store = E.ST.useGame;
const saves = await E.load("saves.ts");
const H = await E.load("world3d/kneeHeroPose.ts");
const CAM = await E.load("world3d/kneeBallCamera.ts");
const { heightAt } = await E.load("world3d/field.ts");

const down = (code, extra) => E.key("keydown", code, extra);
const up = (code) => E.key("keyup", code);
const near = (a, b, msg = "", eps = 1e-5) => assert.ok(Math.abs(a - b) <= eps, (msg || "values differ") + ": " + a + " != " + b);
const originalAddCoins = store.getState().addCoins;
let newGameCoins = 0;
let rig = null, camera, orbit, time = 0, payments = [], clockOffset = 0;
const realNow = performance.now.bind(performance);
performance.now = () => realNow() + clockOffset;

function makeBody(parent) {
  const root = new THREE.Group();
  parent.add(root);
  const refs = { root: { current: root } };
  const add = (name, p, x, y, z) => {
    const o = new THREE.Group();
    o.name = name;
    o.position.set(x, y, z);
    p.add(o);
    refs[name] = { current: o };
    return o;
  };
  const torso = add("torso", root, 0, 0.58, 0);
  add("head", torso, 0, 0.45, 0);
  for (const [side, sign] of [["l", 1], ["r", -1]]) {
    const hip = add(side + "Leg", root, sign * 0.12, 0.55, 0);
    const shin = add(side + "Shin", hip, 0, -0.25, 0);
    const boot = add(side + "Boot", shin, 0, -0.24, 0);
    const part = (p, x, y, z, oy, oz = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(x, y, z));
      mesh.position.set(0, oy, oz);
      p.add(mesh);
    };
    part(hip, 0.14, 0.25, 0.14, -0.125);
    part(shin, 0.13, 0.24, 0.13, -0.12);
    part(boot, 0.14, 0.1, 0.22, -0.03, -0.04);
    const arm = add(side + "Arm", torso, sign * 0.25, 0.3, 0);
    const fore = add(side + "Fore", arm, 0, -0.2, 0);
    add(side + "Hand", fore, 0, -0.2, 0);
  }
  return refs;
}

function kneel(j) {
  for (const side of ["l", "r"]) {
    j[side + "Leg"].current.rotation.set(0.1, 0, 0);
    j[side + "Shin"].current.rotation.set(-Math.PI / 2 - 0.1, 0, 0);
    j[side + "Boot"].current.rotation.set(-Math.PI / 2, 0, 0);
  }
  j.torso.current.rotation.set(-0.16, 0, 0);
}

function createRig(visible = false) {
  const parent = new THREE.Group();
  const scene = new THREE.Scene();
  scene.add(parent);
  const refs = makeBody(parent);
  const gear = { current: new THREE.Group() };
  refs.root.current.add(gear.current);
  let v = null;
  let offVisible = () => {};
  if (visible) {
    v = makeBody(refs.root.current);
    const empty = () => [];
    offVisible = H.registerVisibleKneeHero(refs.root.current, refs, () => ({
      root: v.root, torso: v.torso, head: v.head,
      arm: [v.lArm, v.rArm], fore: [v.lFore, v.rFore], hand: [v.lHand, v.rHand],
      leg: [v.lLeg, v.rLeg], shin: [v.lShin, v.rShin], boot: [v.lBoot, v.rBoot],
      open: empty(), fist: empty(), mudra: empty(), cap: empty(), shoulders: [], mounts: [],
    }));
  }
  const objects = [];
  refs.root.current.traverse((o) => objects.push(o));
  const snap = () => objects.map((o) => [...o.position.toArray(), ...o.quaternion.toArray()].map((n) => Math.round(n * 1e6) / 1e6));
  const standing = snap();
  const off = E.A.onKneePoseReset((immediate) => {
    if (immediate) H.resetKneeRoot(refs.root.current);
    else H.restoreKneeRoot(refs.root.current);
  });
  return {
    refs, v, gear, snap, standing,
    pose(dt = 0.05) {
      H.restoreKneeRoot(refs.root.current);
      parent.position.set(live.x, live.y, live.z);
      parent.updateMatrixWorld(true);
      time += dt;
      return H.applyHeroKnee(refs, [gear], kneel, time, dt);
    },
    dispose() {
      off();
      offVisible();
      H.restoreKneeRoot(refs.root.current, true);
    },
  };
}

beforeEach(() => {
  E.dispatch("blur");
  Object.assign(live, {
    passedOut: false, wakeHome: false, house: null, dungeon: false, god: false, hurtT: 0, paused: false, talking: false,
    watch: 0, balloonRide: false, zipping: false, cheatFly: false, dragonRide: false,
  });
  E.start();
  if (E.L.kneeStandingUp()) E.L.endActiveKneeBall("load");

  // A real saved game for the load and new-game paths.
  saves.startNew(0, "Saved hero", "g23", "boy");
  store.setState({ coins: 10, coinsMax: 100, hp: 3, hasShield: false });
  saves.writeActive(true);
  saves.startNew(1, "New hero", "g23", "boy");
  newGameCoins = store.getState().coins;

  Object.assign(live, { passedOut: false, wakeHome: false, house: null, dungeon: false, hurtT: 0, holding: "sword" });
  store.setState({ coins: 20, coinsMax: 100, hp: 3, screen: "overworld", hasShield: false });
  const m = E.m;
  const exit = E.A.kneeExitSpot(m.field);
  const ground = heightAt(exit.x, exit.z);
  E.A.attachKneeMatch(m, ground - 1.5);
  Object.assign(live, { x: exit.x, z: exit.z, y: ground });

  payments = [];
  const addCoins = originalAddCoins;
  store.setState({
    addCoins: (n) => {
      const got = addCoins(n);
      payments.push(got);
      return got;
    },
  });
  camera = new THREE.PerspectiveCamera(52, 16 / 9, 0.1, 1000);
  orbit = { current: 0 };
  rig = createRig(false);
});

afterEach(() => {
  if (kneeLive.playing) E.A.endKneeBall("unmount");
  if (E.L.kneeStandingUp()) E.A.endKneeBall("unmount");
  rig?.dispose();
  rig = null;
  E.dispatch("blur");
});

after(async () => {
  performance.now = realNow;
  await E.close();
});

function cameraFrame() {
  CAM.restoreKneeCameraFov();
  E.A.kneeCameraJump(camera);
  if (kneeLive.playing && kneeLive.match) CAM.updateKneeCamera(camera, orbit, 0.05, heightAt);
}

function play() {
  const holding = live.holding;
  E.join();
  for (let i = 0; i < 10; i++) rig.pose();
  for (let i = 0; i < 10; i++) cameraFrame();
  assert.equal(kneeLive.playing, true);
  assert.equal(H.heroKneeTransition(rig.refs.root.current), true);
  assert.notDeepEqual(rig.snap(), rig.standing, "hero kneels during the match");
  assert.equal(rig.gear.current.visible, false);
  assert.ok(camera.fov > 52, "knee ball changes the camera lens");
  return holding;
}

function endClock() {
  const m = E.m;
  m.score = [3, 0];
  m.clock = 0.001;
  m.pause = 0;
  m.kickNext = false;
  E.A.tickKneeBall(m, 0.05);
  assert.equal(m.phase, "over");
}

function finish() {
  if (E.m.phase !== "over") endClock();
  for (let i = 0; i < 100 && kneeLive.playing; i++) E.A.tickKneeBall(E.m, 0.05);
  assert.equal(kneeLive.playing, false, "finished match ends");
}

function quit(which) {
  if (which === "B") {
    E.controller.connected = true;
    E.tick();
    if (kneeLive.playing && kneeLive.aim) {
      // The first press cancels aiming; the next one leaves.
      E.pad("B", true);
      E.tick();
      E.A.tickKneeBall(E.m, 0);
      assert.equal(kneeLive.aim, null);
      assert.equal(kneeLive.playing, true);
      E.pad("B", false);
      E.tick();
    }
    E.pad("B", true);
    E.tick();
  } else {
    if (kneeLive.playing && kneeLive.aim) {
      down("KeyR");
      E.tick();
      E.A.tickKneeBall(E.m, 0);
      assert.equal(kneeLive.aim, null);
      assert.equal(kneeLive.playing, true);
      up("KeyR");
    }
    down("KeyR");
  }
  E.A.tickKneeBall(E.m, 0);
}

const interrupted = new Set(["load", "new game", "death"]);
const exits = ["finish", "quit B", "quit R", "load", "new game", "death"];

function trigger(exit, duringStandUp = false) {
  switch (exit) {
    case "finish":
      if (duringStandUp) E.A.endKneeBall("end");
      else finish();
      break;
    case "quit B": quit("B"); break;
    case "quit R": quit("R"); break;
    case "load": saves.loadSlot(0); break;
    case "new game": saves.startNew(1, "Another hero", "g23", "girl"); break;
    case "death":
      store.getState().hurtField(99, true);
      assert.equal(store.getState().hp, 0);
      break;
    default: throw new Error(exit);
  }
}

function assertStanding() {
  assert.equal(H.heroKneeTransition(rig.refs.root.current), false, "no kneeling transition remains");
  assert.deepEqual(rig.snap(), rig.standing, "all hero joints are standing");
  assert.equal(rig.gear.current.visible, true, "hero gear is visible again");
  assert.equal(H.heroBallPoint(new THREE.Vector3()), null);
}

function assertCleanMatch() {
  const m = E.m;
  assert.equal(kneeLive.playing, false);
  assert.equal(E.A.kneePlay.stage, "off");
  assert.equal(E.A.kneePlay.kneeling, false);
  assert.equal(m.heroIn, false);
  assert.equal(m.phase, "ambient");
  assert.deepEqual(m.score, [0, 0]);
  assert.equal(E.S.activePlayers(m).some((p) => p.hero), false);
  for (const p of m.players) {
    const home = E.R.toWorld(m.field, p.home.u, p.home.v);
    near(p.x, home.x, "player returns home");
    near(p.z, home.z, "player returns home");
    assert.equal(p.speed, 0);
    assert.equal(p.stun, 0);
  }
  assert.equal(m.ball.mode, "loose");
  assert.equal(m.ball.holder, null);
  assert.equal(m.ball.thrownBy, null);
  near(m.ball.x, m.field.x);
  near(m.ball.z, m.field.z);
  near(m.ball.y, E.R.BALL_R);
  assert.deepEqual([m.ball.vx, m.ball.vy, m.ball.vz], [0, 0, 0]);
  assert.deepEqual(m.events, []);
}

function assertInputCleared() {
  assert.deepEqual(kneeLive.move, { dx: 0, dz: 0 });
  assert.equal(kneeLive.aim, null);
  assert.equal(kneeLive.passRequest, null);
  assert.equal(kneeLive.tackleRequest, false);
  assert.equal(kneeLive.quitRequest, false);
  assert.equal(kneeLive.message, "");
  assert.equal(E.L.aimArc(), null);
  assert.equal(E.C.kneeKeys.size, 0);
  for (const k of ["touch", "key", "mouse", "pressed", "released", "cancel", "viewSet"]) {
    assert.equal(E.C.kneeDevices[k], false, "knee device " + k);
  }
  assert.equal(E.T.kneeGesture.id, -1);
}

const actionKeys = ["Space", "KeyV", "KeyQ", "KeyE"];

function holdControls() {
  E.ball(true);
  down("KeyW");
  down("Space");
  down("KeyE");
  down("KeyV");
  E.tick();
  assert.ok(kneeLive.aim, "aiming before leaving");
  down("KeyQ");
  assert.equal(E.T.touchAimStart(7, 20, 20), true);
  E.tick();
}

function releaseAll() {
  for (const code of [...actionKeys, "KeyW", "KeyR", "KeyT"]) up(code);
  E.T.touchAimEnd(7);
  E.pad("B", false);
  E.pad("X", false);
  E.controller.pad.axes.fill(0);
  E.tick();
}

function assertNoStuckKeys() {
  for (const code of [...actionKeys, "KeyR"]) {
    assert.equal(E.I.heldKeys.has(code), false, code + " did not carry out of the match");
    assert.equal(E.I.isHeld(code), false, code);
  }
  assert.equal(E.I.isSwingHeld(), false);
  assert.equal(E.I.isJumpHeld(), false);
}

function assertControlsBack() {
  // After a loading screen or death the player resumes the world.
  live.paused = false;
  live.talking = false;
  live.passedOut = false;
  store.setState({ hp: Math.max(1, store.getState().hp), screen: "overworld" });
  live.hurtT = 0;
  clockOffset += 1000;

  releaseAll();
  assert.deepEqual([...E.I.heldKeys], [], "released keys are all clear");
  assert.deepEqual(E.I.moveAxes(), { steer: 0, throttle: 0 });
  assert.equal(E.I.consumeJump(), false, "no leftover jump");
  assert.equal(E.I.consumeTalk(), false, "no leftover talk");
  assert.equal(E.I.consumeSwing(), false, "no leftover swing");

  down("KeyW");
  assert.equal(E.I.moveAxes().throttle, 1, "normal movement works");
  up("KeyW");
  down("KeyD");
  assert.notEqual(E.I.moveAxes().steer, 0);
  up("KeyD");

  down("Space");
  assert.equal(E.I.consumeJump(), true, "Space jumps again");
  up("Space");
  down("KeyE");
  assert.equal(E.I.consumeTalk(), true, "E talks again");
  up("KeyE");
  down("KeyV");
  assert.equal(E.I.consumeSwing(), true, "V attacks again");
  up("KeyV");

  E.controller.connected = true;
  clockOffset += 100;
  const now = performance.now() + 1000000 + clockOffset;
  E.pad("A", false);
  E.P.tickPad("field", now);
  E.pad("A", true);
  const padTick = E.P.tickPad("field", now + 20);
  assert.ok(padTick.actions.length > 0, "controller actions work again");
  E.pad("A", false);
  E.P.tickPad("field", now + 40);
  E.controller.connected = false;

  for (const k of ["crouch", "sit", "swinging", "drawing", "shieldUp"]) assert.equal(live[k], false, k);
}

function assertCameraBack() {
  cameraFrame();
  near(camera.fov, 52, "normal camera lens restored");
  assert.equal(E.A.kneePlay.cameraJump, null, "camera jump consumed");
  const before = camera.position.clone();
  cameraFrame();
  assert.deepEqual(camera.position.toArray(), before.toArray(), "camera no longer shifts");
}

function dirtyTeam() {
  for (const p of E.m.players.filter((p) => !p.hero)) {
    p.x += 1;
    p.speed = 1;
    p.stun = 1;
  }
  E.m.events.push("catch");
}

for (const exit of exits) {
  test(exit + " during a match restores the hero", () => {
    const holding = play();
    holdControls();
    const before = { x: live.x, z: live.z };
    if (exit === "finish") endClock();
    dirtyTeam();
    if (exit === "finish") {
      // Completion happens over several frames; check cleanup by recording the last active frame.
      for (let i = 0; i < 100 && kneeLive.playing; i++) {
        dirtyTeam();
        E.A.tickKneeBall(E.m, 0.05);
      }
      assert.equal(kneeLive.playing, false);
    } else {
      trigger(exit);
    }
    assert.equal(kneeLive.playing, false);
    assertCleanMatch();
    assertInputCleared();
    assertNoStuckKeys();

    if (!interrupted.has(exit)) {
      const spot = E.A.kneeExitSpot(E.m.field);
      near(live.x, spot.x);
      near(live.z, spot.z);
      near(live.y, heightAt(spot.x, spot.z));
      assert.equal(live.grounded, true);
      assert.equal(live.holding, holding);
    } else if (exit === "new game") {
      near(live.y, heightAt(live.x, live.z), "new game starts on the ground", 0.5);
    } else {
      near(live.x, before.x, "interruption does not move hero to the flag man");
      near(live.z, before.z);
    }

    if (interrupted.has(exit)) assertStanding();
    assertCameraBack();

    const expected = exit === "finish" ? [E.R.WIN_PRIZE] : [];
    assert.deepEqual(payments, expected);

    const position = [live.x, live.y, live.z];
    for (let i = 0; i < 10; i++) {
      E.A.tickKneeBall(E.m, 0.05);
      rig.pose();
    }
    assertStanding();
    assert.equal(E.A.kneePlay.fade, 0);
    assert.deepEqual([live.x, live.y, live.z], position, "later frames do not move the hero");
    assert.deepEqual(payments, expected);
    if (exit === "finish") assert.equal(store.getState().coins, 20 + E.R.WIN_PRIZE);
    if (exit === "load") {
      assert.equal(store.getState().heroName, "Saved hero");
      assert.equal(store.getState().coins, 10);
    }
    if (exit === "new game") {
      assert.equal(store.getState().heroName, "Another hero");
      assert.equal(store.getState().coins, newGameCoins);
    }
    assertControlsBack();
    assert.deepEqual(payments, expected);
    assert.equal(kneeLive.playing, false);
  });
}

for (const first of ["finish", "quit B", "quit R"]) {
  for (const second of exits) {
    test(second + " while standing up after " + first, () => {
      play();
      holdControls();
      trigger(first);
      assert.equal(kneeLive.playing, false);
      assertCleanMatch();
      rig.pose(0.1);
      assert.equal(H.heroKneeTransition(rig.refs.root.current), true, "midway through standing up");
      assert.notDeepEqual(rig.snap(), rig.standing);

      const expected = first === "finish" ? [E.R.WIN_PRIZE] : [];
      assert.deepEqual(payments, expected);
      const before = { x: live.x, y: live.y, z: live.z };

      // Release the first quit button so a second press is a new press.
      if (second === "quit B") { E.pad("B", false); E.tick(); }
      if (second === "quit R") up("KeyR");
      trigger(second, true);

      assert.equal(kneeLive.playing, false);
      assertCleanMatch();
      if (interrupted.has(second)) {
        // No animation frame is needed: the pose resets synchronously.
        assertStanding();
        assert.equal(E.A.kneePlay.fade, 0);
        if (second !== "new game") assert.deepEqual({ x: live.x, y: live.y, z: live.z }, before);
      }
      const afterPosition = [live.x, live.y, live.z];
      if (second === "quit R") {
        up("KeyR");
        assert.equal(E.I.isHeld("KeyR"), false);
        assert.equal(E.I.isShieldHeld(), false);
      }
      assertNoStuckKeys();
      assertInputCleared();
      assertCameraBack();

      for (let i = 0; i < 10; i++) {
        E.A.tickKneeBall(E.m, 0.05);
        rig.pose();
      }
      assertStanding();
      assert.equal(E.A.kneePlay.fade, 0);
      assert.deepEqual([live.x, live.y, live.z], afterPosition);
      assert.deepEqual(payments, expected);
      if (second === "load") {
        assert.equal(store.getState().heroName, "Saved hero");
        assert.equal(store.getState().coins, 10);
      } else if (second === "new game") {
        assert.equal(store.getState().heroName, "Another hero");
      } else {
        assert.equal(store.getState().coins, 20 + expected.reduce((a, b) => a + b, 0));
      }
      assertControlsBack();
      assert.deepEqual(payments, expected);
    });
  }
}

function lowestKnee(refs) {
  let lowest = Infinity;
  for (const side of ["l", "r"]) {
    const shin = refs[side + "Shin"].current;
    shin.updateWorldMatrix(true, true);
    for (const mesh of shin.children) {
      if (!mesh.isMesh) continue;
      const box = new THREE.Box3().setFromObject(mesh);
      lowest = Math.min(lowest, box.min.y);
    }
  }
  return lowest;
}

for (const visible of [false, true]) {
  for (const exit of ["finish", "quit R"]) {
    for (const difference of [-1.5, 1.5]) {
      test((visible ? "visible" : "source") + " hero stands up on local ground after " + exit + " (pitch offset " + difference + ")", () => {
        if (visible) {
          rig.dispose();
          rig = createRig(true);
        }
        const spot = E.A.kneeExitSpot(E.m.field);
        const ground = heightAt(spot.x, spot.z);
        kneeLive.level = ground + difference;
        play();
        const body = visible ? rig.v : rig.refs;
        near(lowestKnee(body), kneeLive.level, "kneeling on the pitch", 0.16);
        const pitchRoot = rig.refs.root.current.position.y;

        trigger(exit);
        near(live.y, ground);
        // A tiny step leaves him almost fully kneeling, now at the exit.
        rig.pose(0.001);
        near(lowestKnee(body), ground, "standing-up transition uses the ground at the flag man", 0.16);
        near(rig.refs.root.current.getWorldPosition(new THREE.Vector3()).y - live.y, pitchRoot,
          "body stays relative to the ground under the hero", 0.25);

        // Normal walking is already allowed: follow the ground wherever he walks.
        let walked = null;
        for (let d = 1; d <= 12 && !walked; d++) {
          const x = spot.x + d, z = spot.z + d * 0.5;
          if (Math.abs(heightAt(x, z) - ground) > 0.05) walked = { x, z };
        }
        if (walked) {
          live.x = walked.x;
          live.z = walked.z;
          live.y = heightAt(walked.x, walked.z);
          rig.pose(0.001);
          near(lowestKnee(body), live.y, "transition follows changing ground", 0.2);
        }
        rig.pose(0.1);
        rig.pose(0.1);
        rig.pose(0.1);
        rig.pose(0.1);
        assertStanding();
        assert.equal(E.L.kneeStandingUp(), false);
      });
    }
  }
}

test("continuing a saved game resets an interrupted stand-up, even before its first animation frame", () => {
  play();
  trigger("quit R");
  saves.setActiveSlot(0);
  saves.continueSlot();
  assertStanding();
  assert.equal(E.L.kneeStandingUp(), false);
  assert.equal(store.getState().heroName, "Saved hero");

  E.start();
  play();
  trigger("finish");
  saves.loadSlot(0);
  assertStanding();
});

test("death and loading outside the saved-game path reset the stand-up without giving coins twice", () => {
  play();
  endClock();
  assert.deepEqual(payments, [E.R.WIN_PRIZE]);
  quit("R");
  assert.equal(kneeLive.playing, false);
  rig.pose(0.1);
  live.passedOut = true;
  E.A.tickKneeBall(E.m, 0.05);
  assertStanding();
  for (let i = 0; i < 5; i++) {
    E.A.endKneeBall("end");
    E.A.tickKneeBall(E.m, 0.05);
  }
  assert.deepEqual(payments, [E.R.WIN_PRIZE]);
});

for (const exit of ["load", "new game", "death"]) {
  test(exit + " after the final whistle but before leaving pays only the already shown prize", () => {
    play();
    endClock();
    assert.deepEqual(payments, [E.R.WIN_PRIZE]);
    trigger(exit);
    assertStanding();
    assertCleanMatch();
    for (let i = 0; i < 5; i++) E.A.tickKneeBall(E.m, 0.05);
    E.A.endKneeBall("end");
    assert.deepEqual(payments, [E.R.WIN_PRIZE]);
  });
}

test("throwing ball is cleared and losing focus releases movement keys", () => {
  play();
  E.ball(true);
  E.S.throwBall(E.m, E.h, 0, 5);
  assert.equal(E.m.ball.mode, "flight");
  down("KeyW");
  quit("R");
  assertCleanMatch();
  assert.equal(E.I.moveAxes().throttle, 1, "held walking continues");
  E.dispatch("blur");
  assert.deepEqual([...E.I.heldKeys], []);
  assert.deepEqual(E.I.moveAxes(), { steer: 0, throttle: 0 });
  assert.equal(E.C.kneeKeys.size, 0);
});

test("repeated matches award each finished win once", () => {
  for (let i = 1; i <= 2; i++) {
    play();
    finish();
    E.A.endKneeBall("end");
    for (let j = 0; j < 9; j++) rig.pose();
    assertStanding();
    assert.equal(store.getState().coins, 20 + i * E.R.WIN_PRIZE);
    assert.deepEqual(payments, Array(i).fill(E.R.WIN_PRIZE));
  }
});

test("leaving during the entry fade restores standing controls too", () => {
  localStorage.setItem("numera.kit", "1");
  assert.equal(E.A.joinKneeBall(), true);
  saves.loadSlot(0);
  assertStanding();
  assert.equal(kneeLive.playing, false);
  assertCleanMatch();
  assert.deepEqual(payments, []);
});


