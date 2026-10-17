// Run 90: the plain-words map for Listen (Q) lines (src/game/listenPlain.ts). Every key must still be a line the game
// writes (so an edited line is noticed), and every value must be short and free of the odd lines Payton flagged.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { test } from "node:test";

const src = readFileSync(new URL("../src/game/listenPlain.ts", import.meta.url), "utf8");
const body = src.slice(src.indexOf("LISTEN_PLAIN: Record<string, string> = {"), src.indexOf("};"));
const pairs = [...body.matchAll(/^\s+("(?:[^"\\]|\\.)*"):\n\s+("(?:[^"\\]|\\.)*"),$/gm)].map((m) => [JSON.parse(m[1]), JSON.parse(m[2])]);
const files = execSync("rg -l --glob '*.ts' --glob '*.tsx' --glob '!listenPlain.ts' . src", { cwd: new URL("..", import.meta.url) })
  .toString().trim().split("\n");
const all = files.map((f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8")).join("\n");

test("listen map parsed", () => assert.ok(pairs.length > 400, `only ${pairs.length} pairs`));

test("every old line is still in the game code", () => {
  const gone = pairs.filter(([k]) => !all.includes(k) && !all.includes(JSON.stringify(k).slice(1, -1)));
  assert.deepEqual(gone.map(([k]) => k), []);
});

test("new lines are short and plain", () => {
  for (const [, v] of pairs) {
    assert.ok(v.length <= 170, `too long: ${v}`);
    assert.doesNotMatch(v, /believed|judging|is impressed|liked the count|knows you/i, v);
  }
});
