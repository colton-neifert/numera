// Run 60: turn/stop accents — a sharp turn at speed plants, a gentle one doesn't; a stop from a run settles once.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "turnstop-"));
writeFileSync(join(dir, "t.mjs"), ts.transpileModule(readFileSync("src/game/world3d/turnStop.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const { stepTurnStop, turnStopInit } = await import(pathToFileURL(join(dir, "t.mjs")).href);
const run = (st, n, spd, yr) => { let o; for (let i = 0; i < n; i++) o = stepTurnStop(st, 1 / 60, spd, yr); return o; };

test("sharp turn plants fast, gentle turn and standing turn don't", () => {
  const a = turnStopInit();
  const o = run(a, 4, 7, 8); // 4 frames into a hard left
  assert.ok(o.dip > 0.015 && o.twist > 0.05 && o.bank > 0, JSON.stringify(o));
  const back = run(a, 40, 7, 0);
  assert.ok(back.dip < 0.002 && Math.abs(back.twist) < 0.005, "releases");
  assert.equal(run(turnStopInit(), 30, 7, 2).dip, 0, "gentle turn");
  assert.equal(run(turnStopInit(), 30, 0.5, 8).dip, 0, "turning on the spot");
  assert.ok(run(turnStopInit(), 6, 7, -8).twist < 0, "right turn twists right");
});

test("stop from a run rocks back then settles; a walk stop does nothing", () => {
  const st = turnStopInit();
  run(st, 30, 7, 0);
  let peak = 0, under = 0, o;
  for (let i = 0; i < 60; i++) { o = stepTurnStop(st, 1 / 60, 0, 0); peak = Math.max(peak, o.pitch); under = Math.min(under, o.pitch); }
  assert.ok(peak > 0.06 && peak <= 0.14, "rocks back " + peak);
  assert.ok(under < 0 && under > -peak, "smaller overshoot forward " + under);
  assert.ok(Math.abs(o.pitch) < 0.01, "settled within 1 s");
  const w = turnStopInit();
  run(w, 30, 3, 0);
  let m = 0;
  for (let i = 0; i < 60; i++) m = Math.max(m, Math.abs(stepTurnStop(w, 1 / 60, 0, 0).pitch));
  assert.equal(m, 0);
  // fires once: standing on afterwards stays still
  for (let i = 0; i < 120; i++) o = stepTurnStop(st, 1 / 60, 0, 0);
  assert.equal(o.pitch, 0);
});

test("huge dt stays bounded", () => {
  const st = turnStopInit();
  run(st, 10, 7, 0);
  for (let i = 0; i < 20; i++) { const o = stepTurnStop(st, 0.05, 0, 0); assert.ok(Number.isFinite(o.pitch) && Math.abs(o.pitch) <= 0.14); }
});
