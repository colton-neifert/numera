// Run 555 (NUM-95 part 2, Kal): chicken held overhead + chicken slow-glide, village kids chasing hens, and wild
// horse taming on the open plains (sneak / spook, bucking, LB / B soothe, tame or get thrown).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as R from "../src/game/world3d/num95a2Rules.ts";
import { GLIDE_SINK, glideSink } from "../src/game/world3d/glideRules.ts";

const read = (p) => readFileSync(p, "utf8");
const canvas = read("src/game/world3d/WorldCanvas.tsx");

// henBrain imports ./animalCalm without an extension: transpile both into a temp dir (as hen-brain.test does).
const dir = mkdtempSync(join(tmpdir(), "hen555-"));
const tsOut = (f) => ts.transpileModule(read(f), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/"\.\/animalCalm"/g, '"./animalCalm.mjs"');
writeFileSync(join(dir, "animalCalm.mjs"), tsOut("src/game/world3d/animalCalm.ts"));
writeFileSync(join(dir, "henBrain.mjs"), tsOut("src/game/world3d/henBrain.ts"));
const HB = await import(pathToFileURL(join(dir, "henBrain.mjs")).href);

test("held chicken: visible over his head, flapping, squawking and shedding feathers", () => {
  const src = read("src/game/world3d/heldChicken.tsx");
  assert.match(src, /live\.carry === "cucco"/);
  assert.match(src, /spawnFeathers\(/);
  assert.match(src, /sfx\.crow\(\)/);
  assert.match(src, /live\.y \+ HELD_HEN_Y/);
  assert.ok(R.HELD_HEN_Y > 1.8 && R.HELD_HEN_Y < 2.8);
  for (let t = 0; t < 3; t += 0.07) {
    assert.ok(R.heldHenFlap(t, false) >= 0.55, "always flapping");
    assert.ok(R.heldHenFlap(t, true) >= 0.75, "frantic while gliding");
  }
  assert.ok(R.heldHenSquawkGap(true, 1) < R.heldHenSquawkGap(false, 0));
  assert.ok(R.heldHenFeatherGap(true) < R.heldHenFeatherGap(false));
  assert.match(read("src/game/world3d/meadowArt.tsx"), /<HeldChicken \/>/);
});

test("chicken slow-glide: no kite needed, sinks a bit faster and goes a bit slower than the kite, kite stays packed", () => {
  assert.ok(R.henGlideSink(GLIDE_SINK) > GLIDE_SINK && R.henGlideSink(GLIDE_SINK) < GLIDE_SINK * 1.6);
  assert.ok(R.henGlideSink(glideSink(true)) > glideSink(true));
  assert.ok(R.HEN_GLIDE_SPEED_RATIO > 0.6 && R.HEN_GLIDE_SPEED_RATIO < 1);
  assert.match(canvas, /\(useGame\.getState\(\)\.hasGlider \|\| henCarry\) &&/);
  assert.match(canvas, /live\.henGlide = henCarry;/);
  assert.match(canvas, /const sinkCap = glideSink\(live\.raining\) \* \(henCarry \? HEN_GLIDE_SINK_MUL : 1\)/);
  assert.match(canvas, /if \(!henCarry\) spendStamina/);
  assert.match(canvas, /live\.henGlide \? HEN_GLIDE_SPEED_RATIO : 1/);
  assert.match(read("src/game/world3d/kiteGlider.tsx"), /Boolean\(live\.gliding\) && !live\.henGlide/);
});

test("kids chase the yard hens and the hens run from them", () => {
  const k = R.makeKidChaser(0, 0, 7);
  const hens = [{ x: 4, z: 0 }, { x: -3, z: 2 }];
  let ran = 0;
  let caught = 0;
  for (let i = 0; i < 60 * 20; i++) {
    const st = k.st;
    R.stepKidChaser(k, 1 / 60, hens);
    if (k.st === "run") ran++;
    if (st === "run" && k.st === "pause") caught++;
    assert.ok(Math.hypot(k.x, k.z) <= R.KID_CHASE.leash + 1e-6, "stays in the yard");
  }
  assert.ok(ran > 60 && caught >= 2, `ran ${ran} caught ${caught}`);
  // A hen flees a kid running up close; a kid standing still does nothing.
  const h = HB.makeHen(0, 0, 3, 5);
  h.cool = 0;
  HB.stepHen(h, 1 / 60, null, null, [{ x: 0.2, z: 1.2, speed: 0 }]);
  assert.notEqual(h.st, "flee");
  HB.stepHen(h, 1 / 60, null, null, [{ x: 0.2, z: 1.2, speed: 3.4 }]);
  assert.equal(h.st, "flee");
  assert.ok(Array.isArray(HB.henChasers));
  assert.match(read("src/game/world3d/meadowArt.tsx"), /stepHen\(h, dt, sense, henSolid, henChasers\)/);
  assert.match(read("src/game/world3d/henKids.tsx"), /<KidRig /);
});

test("wild horses: running up spooks them, sneaking lets you climb on", () => {
  for (const h of R.WILD_HERD) {
    assert.ok(h.x > R.PLAINS_BOX.x0 && h.x < R.PLAINS_BOX.x1 && h.z > R.PLAINS_BOX.z0 && h.z < R.PLAINS_BOX.z1, "on the open plains");
  }
  assert.equal(R.wildSpooks(8, 9, false), true, "running up loudly");
  assert.equal(R.wildSpooks(8, 9, true), false, "sneaking is quiet");
  assert.equal(R.wildSpooks(8, 2, false), false, "a slow walk is quiet");
  assert.equal(R.wildSpooks(20, 9, false), false, "far away");
  assert.equal(R.wildSpooks(5, 9, false, true), false, "a tamed horse never spooks");
  assert.equal(R.wildCanMount(1.5, 1.5, true), true);
  assert.equal(R.wildCanMount(1.5, 8, false), false);
  assert.equal(R.wildCanMount(4, 1, true), false);
  const p = R.clampPlains(-1000, 500);
  assert.ok(p.x > R.PLAINS_BOX.x0 && p.z < R.PLAINS_BOX.z1);
});

test("wild horses: bucks; soothing (LB / B) builds tame progress until tamed; too slow = thrown off", () => {
  const w = R.makeWildHorse(-240, 0);
  R.wildMount(w);
  assert.equal(w.st, "buck");
  assert.ok(R.buckHop(0.24, 0) > 0.3, "bucks hard while wild");
  assert.ok(R.buckHop(0.24, 0.9) < R.buckHop(0.24, 0), "settles as it tames");
  // Soothe every 0.5 s: tamed, never thrown.
  let tamed = false;
  let soothes = 0;
  for (let i = 0; i < 60 * 20 && !tamed; i++) {
    const s = i % 30 === 0;
    const r = R.stepTame(w, 1 / 60, s);
    if (r.soothed) soothes++;
    assert.equal(r.thrown, false);
    if (r.tamed) tamed = true;
  }
  assert.ok(tamed && w.tamed && w.st === "tamed", "tamed");
  assert.ok(soothes >= 3 && soothes <= 8, `${soothes} soothes`);
  // Never soothe: thrown within a few seconds.
  const w2 = R.makeWildHorse(-240, 0);
  R.wildMount(w2);
  let thrownAt = -1;
  for (let i = 0; i < 60 * 10; i++) {
    if (R.stepTame(w2, 1 / 60, false).thrown) {
      thrownAt = i / 60;
      break;
    }
  }
  assert.ok(thrownAt > 1.5 && thrownAt < 5, `thrown at ${thrownAt}`);
  assert.equal(w2.st, "bolt");
  // Mashing doesn't help faster than the cooldown allows.
  const w3 = R.makeWildHorse(0, 0);
  R.wildMount(w3);
  let n = 0;
  for (let i = 0; i < 12; i++) if (R.stepTame(w3, 1 / 60, true).soothed) n++;
  assert.equal(n, 1);
});

test("wild horse ride wiring: hero follows the horse, LB / B soothes, Whoa + sparkles, thrown = hurt + knock back", () => {
  const src = read("src/game/world3d/wildHorse.tsx");
  assert.match(src, /live\.hint = "F \/ A: Soothe"/);
  assert.match(src, /Whoa, whoa!/);
  assert.match(src, /sparkAt\(/);
  assert.match(src, /hurtField\(WILD\.throwHurt, true\)/);
  assert.match(src, /live\.knock = \{/);
  assert.match(src, /horseBodyGeo\(\)/);
  assert.match(canvas, /if \(consumeTalkOrSpare\(\)\) live\.wildSoothe = true;/); // NUM-245: F / A soothes
  assert.match(canvas, /live\.y = heightAt\(live\.x, live\.z\) \+ live\.wildHop;/);
  assert.match(canvas, /\(live\.pigRide > 0 \|\| live\.wildRide >= 0\) && consumeJump\(\)/);
  assert.match(canvas, /mounted: live\.mounted \|\| live\.wildRide >= 0/);
  assert.match(read("src/game/world3d/actors.tsx"), /live\.mounted \|\| live\.wildRide >= 0 \|\| live\.mountT > 0 \|\| live\.dismountT > 0 \|\| live\.dragonRide \? "ride"/);
  assert.match(read("src/game/world3d/meadowArt.tsx"), /<WildHorses \/>/);
});
