// Run 503 WIND_PIANO: pure scheduler for wind swells and piano moments (src/game/ambienceSched.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "ambsched-"));
writeFileSync(join(dir, "s.mjs"), ts.transpileModule(readFileSync("src/game/ambienceSched.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const s = await import(pathToFileURL(join(dir, "s.mjs")).href);

function lcg(seed) {
  let x = seed >>> 0;
  return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
}

test("wind swells stay within 0.3..1 of normal, quiet stretches are rare and never twice in a row, changes every 10-30 s", () => {
  const r = lcg(7);
  let prevQuiet = false, quiet = 0, n = 2000;
  for (let i = 0; i < n; i++) {
    const g = s.nextGust(r, prevQuiet);
    assert.ok(g.nextIn >= 10 && g.nextIn <= 30, "nextIn " + g.nextIn);
    if (g.quiet) {
      assert.ok(!prevQuiet, "two quiet stretches in a row");
      assert.ok(g.target >= 0.12 && g.target <= 0.22);
      quiet++;
    } else assert.ok(g.target >= 0.3 && g.target <= 1.0);
    prevQuiet = g.quiet;
  }
  assert.ok(quiet > n * 0.08 && quiet < n * 0.25, "quiet share " + quiet / n);
});

test("piano moments come every 1.5-4 minutes (first one 45-120 s)", () => {
  const r = lcg(3);
  for (let i = 0; i < 1000; i++) {
    const d = s.nextPianoDelay(r, false);
    assert.ok(d >= 90 && d <= 240, "delay " + d);
    const f = s.nextPianoDelay(r, true);
    assert.ok(f >= 45 && f <= 120, "first " + f);
  }
});

test("piano pick is 1..3 and never repeats the last moment", () => {
  const r = lcg(11);
  let last = 0;
  const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const p = s.pickPiano(r, last);
    assert.ok(p >= 1 && p <= 3);
    assert.notEqual(p, last);
    seen.add(p);
    last = p;
  }
  assert.equal(seen.size, 3);
});

test("piano only outdoors with no battle/boss/shop music, no title song, sound on", () => {
  const base = { outdoor: 1, music: false, title: false, muted: false };
  assert.equal(s.pianoAllowed(base), true);
  assert.equal(s.pianoAllowed({ ...base, outdoor: 0 }), false);
  assert.equal(s.pianoAllowed({ ...base, music: true }), false);
  assert.equal(s.pianoAllowed({ ...base, title: true }), false);
  assert.equal(s.pianoAllowed({ ...base, muted: true }), false);
});

test("wind ducks a little under the piano and fades right down under music", () => {
  const base = { outdoor: 1, music: false, title: false, muted: false };
  assert.equal(s.windFactor(base, 0.8, false), 0.8);
  const ducked = s.windFactor(base, 0.8, true);
  assert.ok(ducked < 0.8 && ducked > 0.4, "duck " + ducked);
  assert.ok(s.windFactor({ ...base, music: true }, 0.8, false) <= 0.8 * 0.15);
  assert.ok(s.windFactor({ ...base, title: true }, 0.8, false) <= 0.8 * 0.15);
  assert.equal(s.windFactor({ ...base, muted: true }, 0.8, false), 0);
});
