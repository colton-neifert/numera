// Run 257: the App Store build switch removes the hidden dev tools and the sign-in link; the web build is unchanged.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const read = (f) => readFileSync(f, "utf8");
const dir = mkdtempSync(join(tmpdir(), "store-"));
writeFileSync(join(dir, "s.mjs"), ts.transpileModule(read("src/game/storeBuild.ts"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const S = await import(pathToFileURL(join(dir, "s.mjs")).href);

test("flag: only 1/true turn it on; unset (the web build) is off", () => {
  assert.equal(S.storeBuildFlag(undefined), false);
  assert.equal(S.storeBuildFlag(""), false);
  assert.equal(S.storeBuildFlag("0"), false);
  assert.equal(S.storeBuildFlag("1"), true);
  assert.equal(S.storeBuildFlag("true"), true);
  assert.equal(S.STORE_BUILD, false);
});

test("store build: no wand, no F2 panel, no ?dev=1 cheats, no sign-in", () => {
  assert.match(read("src/routes/__root.tsx"), /if \(STORE_BUILD\) return; \/\/ Run 257/);
  assert.match(read("src/game/input.ts"), /\(e\.code === "F2" \|\| e\.code === "Backquote"\) && !STORE_BUILD/);
  assert.match(read("src/game/screens/OverworldScreen.tsx"), /\(!STORE_BUILD && typeof window !== "undefined" && new URLSearchParams\(window\.location\.search\)\.get\("dev"\) === "1"\)/);
  assert.match(read("src/game/screens/TitleScreen.tsx"), /\{STORE_BUILD \? null/);
  assert.doesNotMatch(read("src/routes/__root.tsx"), /restore the three jewels/);
});
