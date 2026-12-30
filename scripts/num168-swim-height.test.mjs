import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import ts from "typescript";
import * as swim from "../src/game/world3d/swimPose.ts";
import { buildFor } from "../src/game/timeSkip.ts";

const source = (p) => readFileSync(new URL("../src/game/world3d/" + p, import.meta.url), "utf8");
const actors = source("actors.tsx");
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HIP = 0.84 * 0.932;
const ty = (y) => HIP + (y - 0.84) * 0.9757333333333335;
function section(from, to) {
  const a = actors.indexOf(from), b = actors.indexOf(to, a + from.length);
  assert.ok(a >= 0 && b > a, "found actors section: " + from);
  return actors.slice(a, b);
}
function compile(code, env) {
  const js = ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  return new Function(...Object.keys(env), js)(...Object.values(env));
}
const sizes = [
  ["young, short legs", buildFor("young"), 0.9],
  ["young, default legs", buildFor("young"), 1],
  ["teen, long legs", buildFor("teen"), 1.1],
];

function rig(A = buildFor("young"), legH = 1) {
  const place = new THREE.Group(), stand = new THREE.Group(), root = new THREE.Group();
  place.add(stand); stand.add(root); root.scale.setScalar(1.1);
  const n = { root };
  const add = (name, parent, pos = V()) => {
    const o = new THREE.Group(); o.name = name; o.position.copy(pos); parent.add(o); n[name] = o; return o;
  };
  const body = add("bodyLift", root, V(0, 0.04, 0));
  const wrapper = add("wrapper", body, V(0, -0.04 - 0.165 / 1.1, 0));
  const vis = add("nhRoot", add("lie", wrapper));
  vis.scale.setScalar(1.2 / 1.1 * A.tall);
  const lift = (legH - 1) * HIP, waist = V(0, HIP + 0.04, 0);
  const torso = add("nhTorso", vis, waist.clone().add(V(0, lift, 0)));
  add("shell", torso).scale.set(A.chest, 1, A.chestDepth);
  const tp = (x, y, z = 0) => V(x, ty(y), z);
  const head = add("head", torso, V(0, 1.3 + 0.84 * (0.932 - 1.013), 0).sub(waist));
  const hp = (name, y, z) => add(name, head, V(0, (y - 1.3) * 1.2 * A.head, z * 1.2 * A.head));
  hp("mouth", 1.392 - 0.6 * 0.099, -0.075);
  hp("chin", 1.303, -0.04);
  add("back", torso, tp(0, 1.08, 0.162 * 0.68 * A.chestDepth).sub(waist));
  const anchors = { root: { current: root } };
  // Hidden animation anchors drive the visible rig.
  const anchorRoot = add("anchors", root);
  for (const k of ["torso", "head", "lArm", "rArm", "lFore", "rFore", "lHand", "rHand", "lLeg", "rLeg", "lShin", "rShin", "lBoot", "rBoot"]) {
    anchors[k] = { current: add("anchor-" + k, anchorRoot) };
  }
  anchors.torso.current.position.y = 0.58;
  const pairs = [["torso", "nhTorso"], ["head", "head"]];
  for (const [i, L] of ["l", "r"].entries()) {
    const sd = i ? 1 : -1, dx = sd * 0.188 * (A.shoulder - 1);
    const sh = tp(sd * 0.188 + dx, 1.19), el = tp(sd * 0.2 + dx, 0.92, 0.004), wr = tp(sd * 0.192 + dx, 0.68, -0.004);
    const arm = add("nhArm" + i, torso, sh.clone().sub(waist));
    const fore = add("nhFore" + i, arm, el.clone().sub(sh));
    const hand = add("nhHand" + i, fore, wr.clone().sub(el));
    add(L + "Palm", hand, V(0, -0.07, 0));
    const leg = add("nhLeg" + i, vis, V(sd * 0.095, HIP + lift, 0));
    pairs.push([L + "Arm", "nhArm" + i], [L + "Fore", "nhFore" + i], [L + "Hand", "nhHand" + i]);
    leg.scale.y = legH;
  }

  const live = { swim: true, speed: 0, swimPhase: 0, swimBreath: 0, diveU: 0, pulling: false };
  const phase = { current: 0 };
  const env = {
    ...swim, ...anchors, THREE, live, hero: true, act: null, phase,
    bodyLift: { current: body }, standLift: { current: stand },
    hopY: { current: 0 }, pullZ: { current: 0 }, PULL_REACH: 0, bootTilt: { current: false },
    setArms: (lx, ly, lz, rx, ry, rz) => {
      anchors.lArm.current.rotation.set(lx, ly, lz); anchors.rArm.current.rotation.set(rx, ry, rz);
    },
  };
  const marker = actors.indexOf("// Neutral baseline every frame:");
  const start = actors.lastIndexOf("    if (hero) {", marker);
  assert.ok(marker >= 0 && start >= 0);
  const baseline = actors.slice(start, actors.indexOf("    if (hero && live.bigDaddy && !act) {", marker));
  const swimming = section("    if (hero && live.swim && !act) {", "    if (hero && live.climbing && !act) {");
  const blending = section("  const blendRef = useRef", "  /** Run 50: hand the pose code the head");
  const moving = section("  const swimMove = useRef", "  // NUM-186 KNEE BALL: last animation step");
  const hooks = { move: null };
  env.useRef = (v) => ({ current: v });
  env.useMemo = (f) => f();
  env.hooks = hooks;
  env.useFrame = (f) => { hooks.move = f; };
  const run = compile(blending + "\n" + moving + "\nreturn (dt) => {\n(() => {\n" +
    baseline + swimming + "\n})();\nblendPose(dt);\nhooks.move({}, dt);\n};", env);
  const frame = (dt = 1 / 60) => {
    run(dt);
    for (const [a, v] of pairs) n[v].quaternion.copy(anchors[a].current.quaternion);
    for (const [i, sd] of [[0, 1], [1, -1]]) {
      n["nhArm" + i].quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.21 * sd));
    }
    torso.position.y = waist.y + lift + (anchors.torso.current.position.y - 0.58) / (1.2 / 1.1);
    place.updateMatrixWorld(true);
    phase.current += dt;
  };
  const pos = (k) => n[k].getWorldPosition(V());
  return { place, root, n, live, phase, frame, pos };
}

describe("NUM-168 swimming height and transitions", () => {
  it("keeps the right swimming heights for all three hero sizes", () => {
    for (const [name, A, legH] of sizes) {
      const within = (r, k, lo, hi) => {
        const v = r.pos(k).y - r.place.position.y - 1;
        assert.ok(v >= lo && v <= hi, name + ": " + k + " " + v.toFixed(3) + " m, expected " + lo + ".." + hi);
      };
      const r = rig(A, legH);
      for (let i = 0; i < 120; i++) {
        r.frame();
        for (const shoulder of ["nhArm0", "nhArm1"]) within(r, shoulder, 0.03, 0.07);
        within(r, "chin", 0.15, 0.21);
        within(r, "mouth", 0.19, 0.25);
        within(r, "nhTorso", -0.4, -0.25);
        for (const hand of ["lPalm", "rPalm"]) within(r, hand, -0.05, 0.002);
      }
      const c = rig(A, legH);
      c.live.speed = 4;
      let breaths = 0;
      for (let i = 0; i < 48; i++) {
        const f = i / 48;
        c.live.swimPhase = f * Math.PI * 4 - (1 / 60) * (1.1 + 3.1 * (4 / 6));
        c.frame();
        within(c, "back", -0.05, 0.05);
        within(c, "nhTorso", -0.3, -0.1);
        if (f > 0.66 && f < 0.74) {
          breaths++;
          within(c, "mouth", 0.05, 0.09);
        }
      }
      assert.ok(breaths > 0, name + ": breathing sampled");
    }
  });

  it("drives the hero from the size-aware swimming pose in actors.tsx", () => {
    assert.match(actors, /import \{[^}]*\bsurfaceSwimPose\b[^}]*\} from "\.\/swimPose"/);
    const heights = [];
    for (const [name, A, legH] of sizes) {
      const r = rig(A, legH);
      for (const speed of [0, 0.75, 1.56, 4]) {
        r.live.speed = speed;
        for (let i = 0; i < 40; i++) r.frame();
        const phase = r.live.swimPhase, now = r.phase.current, dt = 1 / 60;
        r.frame(dt);
        const next = phase + dt * (1.1 + 3.1 * Math.min(1, speed / 6));
        const body = swim.swimBodyFor(A.tall, legH, A.chestDepth);
        const expected = swim.surfaceSwimPose(swim.swimBlend(speed), next, now, body);
        assert.equal(r.live.swimPhase, next, name + ": stroke timing");
        assert.ok(Math.abs(r.root.position.y - expected.rootY) < 1e-6, name + ": root uses swimming height");
        assert.ok(Math.abs(r.root.position.z - expected.rootZ) < 1e-6, name + ": root uses swimming offset");
        assert.ok(Math.abs(r.root.rotation.x - expected.rootX) < 1e-6, name + ": root uses swimming pitch");
        for (const key of ["torso", "head", "lArm", "rArm", "lFore", "rFore"]) {
          const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...expected[key]));
          assert.ok(r.root.getObjectByName("anchor-" + key).quaternion.angleTo(q) < 1e-5, name + ": " + key + " follows swimming pose");
        }
      }
      r.live.speed = 0;
      for (let i = 0; i < 3; i++) r.frame();
      heights.push(r.root.position.y);
    }
    assert.ok(Math.abs(heights[0] - heights[2]) > 0.1, "different hero sizes use different treading root heights");
  });

  it("eases into and out of the water without a jump", () => {
    for (const [name, A, legH] of sizes) {
      for (const speed of [0, 4]) {
        const r = rig(A, legH);
        const water = 2;
        r.live.swim = false;
        r.live.speed = speed;
        r.place.position.y = water - 0.25;
        for (let i = 0; i < 5; i++) r.frame();
        for (const entering of [true, false]) {
          const start = ["nhTorso", "head"].map((k) => r.pos(k));
          let previous = start;
          const largest = [0, 0];
          r.live.swim = entering;
          // The controller drops or raises the hero at the boundary.
          r.place.position.y = entering ? water - 1 : water - 0.25;
          for (let i = 0; i < 90; i++) {
            r.frame();
            const current = ["nhTorso", "head"].map((k) => r.pos(k));
            for (let j = 0; j < current.length; j++) largest[j] = Math.max(largest[j], current[j].distanceTo(previous[j]));
            previous = current;
          }
          for (let j = 0; j < start.length; j++) {
            const total = start[j].distanceTo(previous[j]);
            const label = name + ": " + (entering ? "entry" : "exit") + " " + ["torso", "head"][j];
            // An unblended switch covers the whole distance in one frame; easing spreads it over many.
            assert.ok(total > 0.3, label + ": completes the change in posture");
            assert.ok(largest[j] < total * 0.3, label + " eases gradually: " + largest[j].toFixed(3) + " / " + total.toFixed(3));
          }
          if (entering) {
            const body = swim.swimBodyFor(A.tall, legH, A.chestDepth);
            const target = swim.surfaceSwimPose(swim.swimBlend(speed), r.live.swimPhase, r.phase.current - 1 / 60, body);
            assert.ok(Math.abs(r.root.position.y - target.rootY) < 0.002, name + ": reaches the swimming height");
            const height = r.pos(speed ? "back" : "nhArm0").y - water;
            assert.ok(Math.abs(height) < 0.08, name + ": displayed body settles at the water surface: " + height.toFixed(3));
          } else {
            assert.ok(Math.abs(r.root.position.y) < 1e-3, name + ": returns to land height");
            assert.ok(Math.abs(r.root.position.z) < 1e-3 && Math.abs(r.root.rotation.x) < 1e-3, name + ": returns to standing");
          }
        }
      }
    }
  });
});
