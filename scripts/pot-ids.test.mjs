// Run 258: dungeon pot ids are unique in every place (the Far Tower repeated room 6).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("potLayout de-duplicates its room list", () => {
  const s = readFileSync("src/game/world3d/dungeonTraps.tsx", "utf8");
  assert.match(s, /const rooms = \[\.\.\.new Set\(\[0, 3, 6, 9, Math\.max\(0, n - 2\)\]\)\];/);
  // same rule in plain JS for the room counts in use (8 tower, 10 fire, 12 cavern/marsh, 14 others)
  for (const n of [8, 10, 12, 14]) {
    const rooms = [...new Set([0, 3, 6, 9, Math.max(0, n - 2)])].filter((i) => i < n && i !== 1);
    const ids = rooms.flatMap((i) => [0, 1].map((k) => `w-pot-${i}-${k}`));
    assert.equal(new Set(ids).size, ids.length, `n=${n}`);
  }
});
