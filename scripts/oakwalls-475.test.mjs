import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";

const art = readFileSync(new URL("../src/game/world3d/oakHillArt.tsx", import.meta.url), "utf8");

function probe(code) {
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", code], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" });
  return JSON.parse(raw.trim().split("\n").pop());
}

describe("OAK_WALLS_475", () => {
  it("draws every wall block with explicit geometry in one merge, front rock rows gone", () => {
    assert.match(art, /OAK_WALLS\.map/);
    assert.match(art, /geometry=\{UNIT_BOX\}/);
    assert.doesNotMatch(art, /Mid row, half way up the tall face/);
  });
  it("walls block the face but every stair, door and path folk spot stays open", () => {
    const r = probe(`
      const H = await import("./src/game/world3d/oakHill.ts");
      const C = await import("./src/game/world3d/oakHillCollide.ts");
      const bad = [];
      H.OAK_STAIRS.forEach((s) => {
        for (let k = 0; k <= 20; k++) {
          const z = s.zPath - (k / 20) * (s.zPath - s.zTop + 3);
          if (C.collideOakHill(s.x, z)) bad.push("stair " + s.id + " z " + z.toFixed(1));
        }
      });
      H.OAK_TERRACES.forEach((t) => {
        const doorZ = t.z + t.d / 2 + 0.6;
        if (C.collideOakHill(t.x, doorZ)) bad.push("door " + t.id);
      });
      H.OAK_NPC_SLOTS.forEach((n, i) => { if (C.collideOakHill(n.x, n.z)) bad.push("npc slot " + i); });
      const blocked = H.OAK_TERRACES.map((t) => {
        const s = H.OAK_STAIRS.find((q) => q.id === t.id);
        const x = s.x - t.w / 2 > t.x0 + 1 ? s.x - s.half - 2.5 : s.x + s.half + 2.5;
        return Boolean(C.collideOakHill(x, t.z1 + 0.8));
      });
      console.log(JSON.stringify({ bad, blocked, n: H.OAK_WALLS.length }));
    `);
    assert.deepEqual(r.bad, []);
    assert.ok(r.blocked.every(Boolean), "front wall should be solid: " + JSON.stringify(r.blocked));
    assert.ok(r.n >= 7 * 4);
  });
});
