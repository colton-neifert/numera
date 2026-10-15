// roleStyle: varied stable hair picks, explicit styles win, kit -> role, farmers get straw hats.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "role-"));
const tr = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
writeFileSync(join(dir, "npcBody.mjs"), tr("src/game/world3d/npcBody.ts"));
writeFileSync(join(dir, "r.mjs"), tr("src/game/world3d/roleStyle.ts").replace('"./npcBody"', '"./npcBody.mjs"'));
const r = await import(pathToFileURL(join(dir, "r.mjs")).href);

test("hair varied, stable, explicit wins", () => {
  assert.equal(r.roleHair("a", { hairStyle: "braid", longHair: true }), "braid");
  assert.equal(r.roleHair("v1", {}), r.roleHair("v1", {}));
  const ids = Array.from({ length: 24 }, (_, i) => "n" + i);
  assert.ok(new Set(ids.map((i) => r.roleHair(i, { longHair: true }))).size >= 3);
  assert.ok(new Set(ids.map((i) => r.roleHair(i, {}))).size >= 4);
});

test("roles and hats", () => {
  assert.equal(r.npcRole("x", { kit: "overalls" }), "farmer");
  assert.equal(r.npcRole("x", { kit: "apron" }), "shopkeeper");
  assert.equal(r.npcRole("x", {}, true), "child");
  assert.equal(r.roleHat("x", { kerchief: "#fff" }, "farmer"), undefined);
  const ids = Array.from({ length: 12 }, (_, i) => "f" + i);
  assert.ok(ids.some((i) => r.roleHat(i, {}, "farmer") === "straw"));
});
