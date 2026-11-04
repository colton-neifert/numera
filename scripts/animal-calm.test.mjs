// Run 177 ANIMAL_CALM (pure): animals only take fright at an unbroken run begun from afar; the hen swarm needs many hits.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "calm-"));
writeFileSync(join(dir, "c.mjs"), ts.transpileModule(readFileSync("src/game/world3d/animalCalm.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const { makeChase, chaseStep, CALM, henStrike, HEN_RAGE } = await import(pathToFileURL(join(dir, "c.mjs")).href);
const dt = 1 / 30;
function approach(d0, speed, secs, stopAt = 0.8) {
  const c = makeChase(); let d = d0, fired = -1;
  for (let t = 0; t < secs; t += dt) { d = Math.max(stopAt, d - speed * dt); if (chaseStep(c, dt, d, speed) && fired < 0) fired = t; }
  return { fired, d };
}

test("walking up from any distance never alarms", () => {
  assert.equal(approach(40, 4.2, 15).fired, -1);
});
test("a sprint started close (inside medium range) never alarms", () => {
  assert.equal(approach(CALM.startD - 1, 11, 3).fired, -1);
});
test("an unbroken run from far alarms after ~1.5 s", () => {
  const r = approach(30, 11, 4);
  assert.ok(r.fired >= CALM.needT - 0.05 && r.fired < CALM.needT + 0.2, `fired at ${r.fired}`);
});
test("running past (not toward) does not count", () => {
  const c = makeChase(); let hit = false;
  for (let t = 0; t < 4; t += dt) { const x = -20 + 11 * t; hit ||= chaseStep(c, dt, Math.hypot(x, 12), 11); }
  assert.equal(hit, false);
});
test("a break in the run resets it", () => {
  const c = makeChase(); let d = 30, hit = false;
  for (let t = 0; t < 1.2; t += dt) { d -= 11 * dt; hit ||= chaseStep(c, dt, d, 11); }
  for (let t = 0; t < 0.4; t += dt) { d -= 3 * dt; hit ||= chaseStep(c, dt, d, 3); }
  for (let t = 0; t < 0.6; t += dt) { d -= 11 * dt; hit ||= chaseStep(c, dt, d, 11); }
  assert.equal(hit, false);
});
test("brief weave during a long run still alarms", () => {
  // Camera-relative stick often closes at ~0.35 of groundSpeed for a frame or two; that must not wipe the chase.
  const c = makeChase(); let d = 30, hit = false, tHit = -1;
  for (let t = 0; t < 4; t += dt) {
    const weave = Math.floor(t / dt) % 9 === 0;
    const close = weave ? 11 * 0.34 : 11; // one soft frame every ~0.3 s
    d = Math.max(0.8, d - close * dt);
    if (chaseStep(c, dt, d, 11) && tHit < 0) tHit = t;
  }
  assert.ok(tHit >= CALM.needT - 0.05, `fired at ${tHit}`);
});
test("the hen swarm needs many slashes", () => {
  let t = 1000, fired = 0;
  for (let i = 1; i < HEN_RAGE.hitsNeeded; i++) { if (henStrike(t)) fired++; t += 1; }
  assert.equal(fired, 0);
  assert.equal(henStrike(t), true);
});
