import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

// field.ts needs the extensionless-.ts loader, so run the audit in a child node.
const out = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "scripts/foe-habitat-audit.mjs", "--json"], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" });
const num = (re) => Number(out.match(re)?.[1]);

test("no land foe spawns standing in water", () => {
  assert.match(out, /land foes standing in water: none/);
});
test("no three meadow foes within 40 m of each other", () => {
  assert.equal(num(/clumps \(>=3 within 40m\): (\d+)/), 0);
});
test("no two foe species share a 40 m patch of meadow", () => {
  assert.equal(num(/mixed neighbours: (\d+)/), 0);
});
test("water foes sit in or near water", () => {
  assert.match(out, /water foes dry: none/);
});
