import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

const out = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "scripts/moss-audit.mjs"], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" });
const j = JSON.parse(out.split("\n")[0]);

test("moss exists and none sits inside a house pad (sign check runs when fieldHub loads in node, otherwise skipped)", () => {
  assert.ok(j.patches > 50);
  assert.equal(j.bad, 0, out);
});
