// npcBody: stable per-id body/pace, explicit looks win, the cast isn't one body.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "npcbody-"));
writeFileSync(join(dir, "b.mjs"), ts.transpileModule(readFileSync("src/game/world3d/npcBody.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const b = await import(pathToFileURL(join(dir, "b.mjs")).href);

test("deterministic, explicit build kept, varied cast", () => {
  assert.deepEqual(b.npcBody("oak3", {}), b.npcBody("oak3", {}));
  assert.equal(b.npcBody("oak3", { build: "tall" }).build, "tall");
  assert.equal(b.npcBody("oak3", { stoop: 0.2 }).stoop, 0.2);
  const ids = ["pax", "ash", "holt", "cobb", "finn", "fern", "tallow", "oak0", "oak1", "oak2", "oak3", "oak4", "oak5", "oak6", "dusk", "rook", "tuck", "pell", "hal", "vetch"];
  const builds = new Set(ids.map((i) => String(b.npcBody(i, {}).build)));
  const paces = ids.map((i) => b.npcBody(i, {}).pace);
  assert.ok(builds.size >= 4, [...builds].join());
  assert.ok(Math.max(...paces) - Math.min(...paces) > 0.15);
  for (const p of paces) assert.ok(p > 0.75 && p < 1.25);
});

test("npcFace: stable, explicit nose kept, varied noses and head shapes", () => {
  assert.deepEqual(b.npcFace("oak3"), b.npcFace("oak3"));
  assert.equal(b.npcFace("oak3", "line").nose, "line");
  assert.deepEqual(b.npcFace("oak3", "hook", "fine").head, [0.88, 1.04, 0.94]);
  assert.equal(b.npcFace("oak3", "hook", "fine").nose, "hook");
  const ids = Array.from({ length: 20 }, (_, i) => "v" + i);
  assert.ok(new Set(ids.map((i) => b.npcFace(i).nose)).size >= 3);
  assert.ok(new Set(ids.map((i) => b.npcFace(i).head.join())).size >= 4);
});

test("npcBody: stable figure with varied leg lengths and skinny vs sturdy limbs", () => {
  assert.deepEqual(b.npcBody("oak3", {}), b.npcBody("oak3", {}));
  const mid = b.npcBody(undefined, {});
  assert.equal(mid.legK, 1.16);
  assert.equal(mid.limbSlim, 1);
  const ids = ["pax", "ash", "holt", "cobb", "finn", "fern", "tallow", "oak0", "oak1", "oak2", "oak3", "oak4", "oak5", "oak6", "dusk", "rook", "tuck", "pell", "hal", "vetch"];
  const legs = ids.map((i) => b.npcBody(i, {}).legK);
  const limbs = ids.map((i) => b.npcBody(i, {}).limbSlim);
  assert.ok(Math.max(...legs) - Math.min(...legs) > 0.12, "leg lengths should visibly differ");
  assert.ok(legs.every((n) => n >= 1 && n <= 1.4));
  assert.ok(Math.max(...limbs) - Math.min(...limbs) > 0.15, "some should be skinny, some sturdier");
  const slim = b.npcBody("x", { build: "slim" });
  const heavy = b.npcBody("x", { build: "heavy" });
  const tall = b.npcBody("x", { build: "tall" });
  assert.ok(slim.limbSlim < 0.9, "slim is skinny");
  assert.ok(heavy.limbSlim > 1.1, "heavy is sturdier");
  assert.ok(tall.legK > slim.legK || tall.legK >= 1.26, "tall has long legs");
});
