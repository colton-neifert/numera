// Score: area->theme mapping, crossfade law, and sanity of every generated theme (pure module, no Web Audio).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "score-"));
writeFileSync(join(dir, "score.mjs"), ts.transpileModule(readFileSync("src/game/score/score.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const s = await import(pathToFileURL(join(dir, "score.mjs")).href);

test("area beds map to their themes", () => {
  const cases = [
    ["town", null, "oakstead"], ["shop", null, "oakstead"], ["cook", null, "oakstead"],
    ["field", "meadow", "field"], ["ride", "meadow", "field"], ["night", "meadow", "night"],
    ["forest", "grove", "forest"], ["forest", "hollow", "forest_root"], ["forest", "meadow", "forest"], ["chamber", "meadow", "clearing"], ["keep", "keep", "castle"],
    ["snow", "meadow", "snow"], ["battle", "meadow", "combat"], ["boss", "arena", "boss"], ["title", null, "title"],
    ["dungeon", "lake", "water"], ["dungeon", "marsh", "water_reed"], ["dungeon", "crater", "fire"], ["dungeon", "waste", "fire_sand"],
    ["dungeon", "grave", "dark_grave"], ["dungeon", "vault", "dark_vault"], ["dungeon", "echo", "dark_echo"], ["dungeon", "cavern", "dark"], ["none", null, null],
  ];
  for (const [bed, world, want] of cases) assert.equal(s.themeForBed(bed, world), want, `${bed}/${world}`);
});

test("Run 134: every temple in a shared group has its own theme", () => {
  const temples = ["cavern", "marsh", "grove", "crater", "lake", "grave", "waste", "echo", "ridge", "spire", "fen", "hollow", "vault"];
  const ids = temples.map((w) => s.themeForBed(w === "grove" || w === "hollow" ? "forest" : "dungeon", w));
  assert.equal(new Set(ids).size, temples.length, ids.join(","));
  for (const id of ids) assert.ok(s.THEME_IDS.includes(id), id);
});

test("beds that share a theme never restart it (mount/dismount, stalls, dusk)", () => {
  assert.equal(s.themeForBed("ride", "meadow"), s.themeForBed("field", "meadow"));
  assert.equal(s.themeForBed("shop"), s.themeForBed("town"));
  // Night has its own theme (Run 21); dusk crossfades gently instead of sharing the field song.
  assert.equal(s.themeForBed("night"), "night");
  assert.ok(s.fadeSeconds("field", "night") >= 2.5);
});

test("equal-power crossfade: never two full-volume tracks, constant power", () => {
  for (let i = 0; i <= 20; i++) {
    const { out, in: inn } = s.xfade(i / 20);
    assert.ok(out <= 1 && inn <= 1);
    assert.ok(Math.abs(out * out + inn * inn - 1) < 1e-9);
    if (i > 0 && i < 20) assert.ok(out < 0.999 && inn < 0.999, "both at full volume mid-fade");
  }
  assert.deepEqual(s.xfade(0), { out: 1, in: 0 });
  const up = s.curve(0.0001, 1, 24, true), down = s.curve(1, 0.0001, 24, false);
  assert.ok(up[0] < 0.01 && Math.abs(up[23] - 1) < 1e-6 && down[0] > 0.99 && down[23] < 0.01);
  for (let i = 1; i < 24; i++) assert.ok(up[i] >= up[i - 1] && down[i] <= down[i - 1]);
});

test("fade times: danger in fast, leaving a fight gently", () => {
  assert.ok(s.fadeSeconds("field", "combat") < 1);
  assert.ok(s.fadeSeconds("combat", "field") >= 2.5);
  assert.ok(s.fadeSeconds("field", "oakstead") >= 2);
});

test("every theme is well-formed, sorted, in range and derived from the motif", () => {
  for (const id of s.THEME_IDS) {
    const th = s.theme(id);
    assert.ok(th.events.length > 8, id);
    assert.ok(th.bpm >= 50 && th.bpm <= 150, id);
    for (let i = 0; i < th.events.length; i++) {
      const e = th.events[i];
      assert.ok(e.t >= 0 && e.t < th.beats, `${id} event at ${e.t}`);
      assert.ok(e.d > 0 && e.v > 0 && e.v <= 1, id);
      if (e.midi) assert.ok(e.midi >= 24 && e.midi <= 96, `${id} midi ${e.midi}`);
      if (i) assert.ok(e.t >= th.events[i - 1].t, `${id} unsorted`);
    }
  }
  // Remode keeps the motif's contour: lydian raises only degree 4, aeolian lowers 3/6/7.
  assert.equal(s.remode(5, s.MODES.lydian), 6);
  assert.equal(s.remode(4, s.MODES.aeolian), 3);
  assert.equal(s.remode(7, s.MODES.aeolian), 7);
  assert.equal(s.remode(6, s.MODES.major), 6);
});
