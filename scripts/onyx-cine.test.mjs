import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ONYX_QUEST,
  ONYX_TOWER,
  ONYX_PERCH_LOCAL_Y,
  ONYX_TIMING,
  onyxPhaseAt,
  canSkipOnyx,
  onyxRealmOk,
} from "../src/game/world3d/onyxCine.ts";

test("onyx field swoop uses a new played-once quest key", () => {
  assert.equal(ONYX_QUEST, "onyxFieldSwoop");
  assert.notEqual(ONYX_QUEST, "fieldVisit");
});

test("Onyx lands on the West-woods Far Tower crown", () => {
  assert.equal(ONYX_TOWER.x, -188);
  assert.equal(ONYX_TOWER.z, -12);
  assert.ok(ONYX_PERCH_LOCAL_Y > 40 && ONYX_PERCH_LOCAL_Y < 55, "perch should be the existing crown, got " + ONYX_PERCH_LOCAL_Y);
  const ring = Math.hypot(ONYX_TOWER.x, ONYX_TOWER.z + 8);
  assert.ok(ring < 198, "tower stays inside the Field ring");
});

test("cutscene phases follow a skippable timeline", () => {
  assert.equal(onyxPhaseAt(0), "swoop");
  assert.equal(onyxPhaseAt(ONYX_TIMING.swoop - 0.01), "swoop");
  assert.equal(onyxPhaseAt(ONYX_TIMING.swoop), "roar");
  assert.equal(onyxPhaseAt(ONYX_TIMING.roar), "fire");
  assert.equal(onyxPhaseAt(ONYX_TIMING.fire), "land");
  assert.equal(onyxPhaseAt(ONYX_TIMING.end), "done");
  assert.equal(canSkipOnyx(0), false);
  assert.equal(canSkipOnyx(0.5), true);
});

test("onyx cine text has no Nintendo names", () => {
  const files = [
    "src/game/world3d/onyxCine.ts",
    "src/game/world3d/onyxFieldCine.tsx",
    "src/game/world3d/onyxCineAudio.ts",
  ];
  const banned = /zelda|link|ganon|navi|hyrule|epona|nidoran|charizard|smaug/i;
  for (const f of files) {
    const text = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.equal(banned.test(text), false, f);
    assert.equal(/<boxGeometry|BoxGeometry/.test(text), false, f + " box");
    assert.equal(/<sphereGeometry|SphereGeometry/.test(text), false, f + " sphere");
  }
});

test("the swoop can start on the open Field, not inside other realms", () => {
  assert.equal(onyxRealmOk("surface"), true);
  assert.equal(onyxRealmOk(""), true);
  assert.equal(onyxRealmOk(null), true);
  assert.equal(onyxRealmOk("waystone"), false);
  assert.equal(onyxRealmOk("deepwood"), false);
  assert.equal(onyxRealmOk("market"), false);
});

test("Waystone stepping leaves the Onyx Field cine alone", () => {
  const text = readFileSync(new URL("../src/game/world3d/waystone.tsx", import.meta.url), "utf8");
  assert.match(text, /if \(c\?\.kind === "onyx"\) return c\.t > 0\.4;/);
  assert.match(text, /if \(live\.cine\.kind === "onyx"\) return;/);
});

test("Onyx mesh is tagged so the camera fade leaves it alone", () => {
  const text = readFileSync(new URL("../src/game/world3d/onyx.tsx", import.meta.url), "utf8");
  assert.match(text, /noCamHit:\s*true/);
  assert.match(text, /noCamFade:\s*true/);
  assert.match(text, /noCull:\s*true/);
  assert.equal(/<boxGeometry|BoxGeometry/.test(text), false, "onyx.tsx box");
  assert.equal(/<sphereGeometry|SphereGeometry/.test(text), false, "onyx.tsx sphere");
});

test("Onyx cine and geo stay free of box and sphere primitives", () => {
  for (const f of ["src/game/world3d/onyxGeo.ts", "src/game/world3d/onyx.tsx", "src/game/world3d/onyxFieldCine.tsx"]) {
    const text = readFileSync(new URL("../" + f, import.meta.url), "utf8");
    assert.equal(/<boxGeometry|BoxGeometry/.test(text), false, f + " box");
    assert.equal(/<sphereGeometry|SphereGeometry/.test(text), false, f + " sphere");
    const banned = /zelda|link|ganon|navi|hyrule|epona|nidoran|charizard|smaug/i;
    assert.equal(banned.test(text), false, f + " nintendo");
  }
});


import { clampWorldToView } from "../src/game/world3d/onyxCine.ts";
import * as THREE from "three";

test("Onyx dark fire uses soft billboard planes, not icosahedrons", () => {
  const text = readFileSync(new URL("../src/game/world3d/onyxFieldCine.tsx", import.meta.url), "utf8");
  assert.equal(/IcosahedronGeometry|<icosahedronGeometry/.test(text), false, "fire should not use icosahedrons");
  assert.match(text, /planeGeometry/);
  assert.match(text, /fireTex/);
  assert.match(text, /AdditiveBlending/);
});

test("Onyx wing outline is scalloped between finger tips", () => {
  const text = readFileSync(new URL("../src/game/world3d/onyxGeo.ts", import.meta.url), "utf8");
  assert.match(text, /scallopBay/);
  assert.match(text, /5 finger tips/);
});

test("Onyx wings have five finger bones and a half-head tail spade", async () => {
  const { ONYX_WING_BONES, onyxWingOutline } = await import("../src/game/world3d/onyxGeo.ts");
  assert.equal(ONYX_WING_BONES.length, 6, "arm plus five fingers");
  const outline = onyxWingOutline(1);
  // shoulder, wrist, first tip, then 4*8 + 6 scallop samples
  assert.ok(outline.length >= 3 + 8 * 4 + 6);
  const tsx = readFileSync(new URL("../src/game/world3d/onyx.tsx", import.meta.url), "utf8");
  // NUM-87 SCULPT: the spade is merged into the tail piece at its tip (one draw call), same size.
  const geo = readFileSync(new URL("../src/game/world3d/onyxGeo.ts", import.meta.url), "utf8");
  assert.match(geo, /spade\.translate\(-0\.0175, last\.y, last\.z \+ 0\.04\)/);
  assert.match(geo, /quadraticCurveTo\(-0\.08, 0\.17, 0, 0\.24\)/);
});

test("dark fire starts in the open jaw and arcs forward then up", () => {
  const tsx = readFileSync(new URL("../src/game/world3d/onyx.tsx", import.meta.url), "utf8");
  assert.match(tsx, /mouthRef\} position=\{\[0, 0\.06, 0\.82\]\}/); // NUM-87: the longer sculpted jaw
  const fire = readFileSync(new URL("../src/game/world3d/onyxFieldCine.tsx", import.meta.url), "utf8");
  assert.match(fire, /0, 0\.12 \+ u \* 0\.85, 1/);
  assert.match(fire, /firePoint/);
  assert.match(fire, /#4a1880/);
  assert.match(fire, /fireTex\("core"\)/);
});

test("speech bubbles stay inside the camera safe area on wide and iPad aspects", () => {
  const run = (aspect, label) => {
    const cam = new THREE.PerspectiveCamera(50, aspect, 0.1, 400);
    cam.position.set(0, 0, 8);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    const preferred = new THREE.Vector3(0, 12, 0); // way above the frame
    const out = clampWorldToView(preferred, cam, 8.5, 2.65);
    const ndc = out.clone().project(cam);
    const dist = Math.abs(out.clone().applyMatrix4(cam.matrixWorldInverse).z);
    const halfH = Math.tan((50 * Math.PI) / 360) * dist;
    const top = ndc.y + (2.65 * 0.5) / halfH;
    assert.ok(top <= 0.95, label + " bubble top off screen: " + top);
    assert.ok(ndc.y <= 1, label + " ndc y " + ndc.y);
  };
  run(1100 / 640, "wide 16:9");
  run(1024 / 768, "iPad 4:3");
  // same-vector: out === preferred must not project before measuring distance
  const cam = new THREE.PerspectiveCamera(50, 1100 / 640, 0.1, 400);
  cam.position.set(0, 0, 8);
  cam.lookAt(0, 0, 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  const same = new THREE.Vector3(0, 12, 0);
  clampWorldToView(same, cam, 8.5, 2.65, same);
  const ndc = same.clone().project(cam);
  const dist = Math.abs(same.clone().applyMatrix4(cam.matrixWorldInverse).z);
  const halfH = Math.tan((50 * Math.PI) / 360) * dist;
  const top = ndc.y + (2.65 * 0.5) / halfH;
  assert.ok(top <= 0.95, "same-vector bubble top off screen: " + top);
});

test("dark fire is a dense stretched stream, not a few separate balls", () => {
  const fire = readFileSync(new URL("../src/game/world3d/onyxFieldCine.tsx", import.meta.url), "utf8");
  const n = Number(/const nCore = (\d+)/.exec(fire)?.[1] ?? 0);
  assert.ok(n >= 80, "many overlapping core sprites, got " + n);
  assert.match(fire, /stretch/);
  assert.match(fire, /flick/);
  assert.match(fire, /fireTex\("glow"\)/);
});
