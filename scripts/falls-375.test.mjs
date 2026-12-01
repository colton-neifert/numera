import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const art = readFileSync(new URL("../src/game/world3d/waterArt.tsx", import.meta.url), "utf8");
const mesh = readFileSync(new URL("../src/game/world3d/fallsMesh.ts", import.meta.url), "utf8");
const meadow = readFileSync(new URL("../src/game/world3d/meadowArt.tsx", import.meta.url), "utf8");
const canyon = readFileSync(new URL("../src/game/world3d/canyon.tsx", import.meta.url), "utf8");

describe("FALLS_376", () => {
  it("builds jagged ribbons, not a flat rectangular poster", () => {
    assert.match(mesh, /export function curtainGeo/);
    assert.match(mesh, /staggered, jagged ribbons/);
    assert.match(art, /ragged sides/);
    assert.doesNotMatch(art, /planeGeometry args=\{\[fallW, lipY, 1, 1\]\}/);
  });
  it("puts a tan hill bluff fall into the Oakstead east stream, source on the high ground", () => {
    assert.match(art, /OAK_HILL_FALL/);
    assert.match(art, /cliffMesh/);
    assert.match(art, /OAK_FALL_CLIFF/);
    assert.match(art, /from ".\/fieldLedgeArt"/);
    assert.match(art, /poolX: 58\.4/);
    assert.match(meadow, /<MeadowFalls \/>/);
    assert.doesNotMatch(art, /RockFall x=\{o\.x\}/);
  });
  it("puts a far cliff fall on the canyon wall with a crest-pool source, visible mist and ripples", () => {
    assert.match(canyon, /VolumeFall/);
    assert.match(canyon, /FarCliffSource/);
    assert.match(canyon, /lipFoam=\{false\}/);
    assert.match(art, /FAR_CLIFF_FALL/);
    assert.match(art, /length: 9/);
  });
  it("holds a real high lip on the Oakstead hill and does not fill the east stream", async () => {
    const { execFileSync } = await import("node:child_process");
    const probe = `
      const F = await import("./src/game/world3d/field.ts");
      const lip = F.fieldHeight(76.15, -25);
      const pool = F.fieldHeight(58.4, -24.8);
      const stream = F.fieldHeight(81, -25);
      console.log(JSON.stringify({ lip, pool, stream, rev: F.TERRAIN_REV }));
    `;
    const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" });
    const r = JSON.parse(raw.trim().split("\n").pop());
    assert.equal(r.rev, 72);
    assert.ok(r.lip > 10.5, "lip should be high ground, got " + r.lip);
    assert.ok(r.pool > 10.5, "source pool should sit on high ground, got " + r.pool);
    assert.ok(r.stream < 3.2, "east stream must stay low, got " + r.stream);
    assert.ok(r.lip - r.stream > 8, "drop into the stream should be a real height");
  });
});
