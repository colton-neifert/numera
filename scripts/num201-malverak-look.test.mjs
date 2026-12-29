// NUM-201: King Malverak's new shared look (Kal's second reference: purple Hulk king).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { malverakGeos, triangleCount } from "../src/game/world3d/malverakLook.ts";

const rd = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const box = (g) => { g.computeBoundingBox(); return g.boundingBox; };

test("one shared model: fight, vault ambush and mold cutscene all draw MalverakBoss", () => {
  assert.match(rd("src/game/world3d/templeBoss.tsx"), /worldId === "keep"\) return <MalverakBoss/);
  assert.match(rd("src/game/world3d/MoldCine.tsx"), /<MalverakBoss/);
  const boss = rd("src/game/world3d/malverakBoss.tsx");
  assert.match(boss, /malverakGeos\(\)/);
  assert.match(boss, /name="malverakShared"/);
  // no boxes left in the body
  // the greatsword (kept: the fight is a sword bout) still uses its own boxes; the body must not
  const body = boss.slice(boss.indexOf("NUM-201: Kal"), boss.indexOf("rotation={[-1.25"));
  assert.ok(body.length > 1000);
  assert.doesNotMatch(body, /boxGeometry/);
});

test("joined parts: arms reach into the shoulders, legs into the hips, neck into the head", () => {
  const G = malverakGeos();
  // arm root (arm space) goes above the shoulder and inward toward the chest
  for (const a of G.arm) assert.ok(box(a).max.y > 0.15, "arm root rises into the shoulder");
  // torso deltoids reach out to the arm roots at x +-0.52
  const t = box(G.torsoSkin);
  assert.ok(t.max.x >= 0.7 && t.min.x <= -0.7, "huge shoulders");
  // neck top reaches the head: torso y 1.25 + neck > head pivot 2.2 - 0.3
  assert.ok(1.25 + t.max.y > 2.2 - 0.3, "neck meets the head");
  // legs rise above the hip into the pelvis
  assert.ok(box(G.leg).max.y > 0.15, "leg top inside the pelvis");
  // fists overlap the wrist end of the forearm
  for (const f of G.fist) assert.ok(box(f).max.y > 0.1, "fist reaches up over the wrist");
});

test("fight pose contract unchanged: same refs, joints and pose math", () => {
  const boss = rd("src/game/world3d/malverakBoss.tsx");
  for (const s of [
    "<group ref={armR} position={[0.52, 0.55, 0]} rotation={[0, 0, -0.15]}>",
    "<group ref={armL} position={[-0.52, 0.55, 0]} rotation={[0, 0, 0.15]}>",
    "<group ref={torso} position={[0, 1.25, 0]}>",
    "<group ref={head} position={[0, 2.2, 0.02]}>",
    "armR.current.rotation.x = (-0.2 - f.up * 2.8 - f.chop * 1.0 - f.guard * 1.3",
    "armL.current.rotation.x = (-0.15 - f.up * 2.2 - f.chop * 0.9 - f.guard * 1.3",
    "head.current.position.y = 2.2 - f.puff * 0.36;",
    "<group position={[0, -0.55, 0]} rotation={[-1.25, 0, 0]}>",
  ]) assert.ok(boss.includes(s), s);
  assert.match(boss, /export const MALVERAK_TIP/);
});

test("triangle budget stays sensible for iPad", () => {
  const n = triangleCount();
  assert.ok(n > 3000 && n < 40000, `tris ${n}`);
});

test("cached: the same geometry objects are reused", () => {
  assert.equal(malverakGeos(), malverakGeos());
  assert.ok(malverakGeos().torsoSkin instanceof THREE.BufferGeometry);
});
