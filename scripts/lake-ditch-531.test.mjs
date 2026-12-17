// Run 531 LAKE_DITCH (NUM-8, Kal 2026-12-09): the big lakes sit down in a ditch. Water lower than the ground round it,
// smooth muddy brown banks sloping up to the meadow, only a few rocks (no full cobble ring), and he can walk out.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const probe = `
const F = await import("./src/game/world3d/field.ts");
const D = await import("./src/game/world3d/bigLakeData.ts");
const G = await import("./src/game/world3d/groundPatch.ts");
const out = [];
for (const L of D.BIG_LAKES) {
  const S = F.bigLakeY(L);
  let topLo = 1e9, maxStep = 0, nan = 0, walkMax = 0, drop = 0, bankU = 1, bankGrass = 0, outU = 0;
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2;
    const w = D.lakeWob(L, a);
    const at = (q) => [L.x + Math.cos(a) * L.r * w * q, L.z + Math.sin(a) * L.r * w * q];
    topLo = Math.min(topLo, F.fieldHeight(...at(D.BANK_TOP_Q)));
    let prev = null;
    for (let q = 0; q < D.BANK_OUT_Q; q += 0.75 / (L.r * w)) {
      const h = F.fieldHeight(...at(q));
      if (!Number.isFinite(h)) nan++;
      if (prev != null) {
        const st = (h - prev) / 0.75;
        maxStep = Math.max(maxStep, Math.abs(st));
        if (q > 1 && q < D.BANK_TOP_Q) { walkMax = Math.max(walkMax, st); drop = Math.min(drop, st); }
      }
      prev = h;
    }
    bankU = Math.min(bankU, D.bigLakeBank(...at(1.2)).u);
    bankGrass = Math.max(bankGrass, G.groundPatch(...at(1.2), 0.2).grass);
    outU = Math.max(outU, D.bigLakeBank(...at(1.8)).u);
  }
  out.push({ id: L.id, S, topLo, maxStep, walkMax, drop, nan, bankU, bankGrass, outU, swim: F.bigLakeSwimY(L.x, L.z), bed: F.fieldHeight(L.x, L.z),
    far: Math.abs(F.fieldHeight(L.x + L.r * 2.6, L.z) - F.fieldHeight(L.x + L.r * 2.6, L.z)) });
}
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8", maxBuffer: 1 << 24 });
const lakes = JSON.parse(raw.trim().split("\n").pop());

test("Run 531: each big lake's water sits well down in a ditch, the bank top at least 1.5 m above it all round", () => {
  assert.equal(lakes.length, 3);
  for (const L of lakes) {
    assert.equal(L.nan, 0, `${L.id} has no holes`);
    assert.ok(L.topLo - L.S >= 1.5, `${L.id} bank top ${L.topLo.toFixed(2)} is >= 1.5 m over water ${L.S.toFixed(2)}`);
    assert.ok(L.swim != null && L.S - L.bed > 1.1, `${L.id} still swims in the middle`);
    assert.ok(L.bed > -2.2, `${L.id} bed stays above the island sea plane`);
  }
});

test("Run 531: the banks are smooth walkable slopes up out of the water (no ledge, no dip)", () => {
  for (const L of lakes) {
    assert.ok(L.walkMax < 0.5, `${L.id} bank slope ${L.walkMax.toFixed(2)} walkable`);
    assert.ok(L.drop > -0.05, `${L.id} bank only climbs from the water line to the top (${L.drop.toFixed(3)})`);
    assert.ok(L.maxStep < 0.8, `${L.id} whole basin and raised apron (to BANK_OUT_Q) slope ${L.maxStep.toFixed(2)} walkable`);
  }
});

test("Run 531: the banks are bare muddy earth (no grass blades), and the meadow past them is untouched", () => {
  for (const L of lakes) {
    assert.equal(L.bankU, 1, `${L.id} mud all round the slope`);
    assert.ok(L.bankGrass < 0.1, `${L.id} no grass blades on the bank (${L.bankGrass})`);
    assert.equal(L.outU, 0, `${L.id} meadow past the bank keeps its own ground`);
  }
  const t = readFileSync("src/game/world3d/lush/terrain.tsx", "utf8");
  assert.match(t, /BANK_MUD = new THREE\.Color\("#7d5c3b"\)/);
  assert.match(t, /islandColor\(x, z, y, slope, out\);[\s\S]{0,400}bigLakeBank\(x, z\)/, "mud is painted after the island tint");
});

test("Run 531: only a few stones on each bank, no full cobble ring", () => {
  const src = readFileSync("src/game/world3d/bigLakes.tsx", "utf8");
  assert.doesNotMatch(src, /const ROWS = \[/, "the three cobble rows are gone");
  assert.match(src, /const n = Math\.round\(L\.r \* 0\.5\);/);
  // radius 21-26 -> 11-13 stones (+ about 30% small buddies) vs ~300 cobbles before
  for (const r of [21, 24, 26]) assert.ok(Math.round(r * 0.5) * 1.3 < 20);
  assert.doesNotMatch(src, /#93a6bb/, "no blue-grey cobble tint");
  // the water's outer shallow band fades to clear so its edge on the mud is soft
  assert.match(src, /\[1\.03, shallow, 0\]/);
  assert.match(src, /new THREE\.Float32BufferAttribute\(col, 4\)/);
});
