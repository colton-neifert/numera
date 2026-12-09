// Run 426 BIG_LAKES (Payton): three big inland lakes in open meadow, a real basin you swim in, a bank above the water.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const probe = `
const F = await import("./src/game/world3d/field.ts");
const D = await import("./src/game/world3d/bigLakeData.ts");
const out = [];
for (const L of D.BIG_LAKES) {
  const S = F.bigLakeY(L);
  let rimLo = 1e9, maxStep = 0, nan = 0;
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    const w = D.lakeWob(L, a);
    rimLo = Math.min(rimLo, F.fieldHeight(L.x + Math.cos(a) * L.r * w * 1.08, L.z + Math.sin(a) * L.r * w * 1.08));
    let prev = null;
    for (let d = 0; d < L.r * 1.9; d += 0.75) {
      const h = F.fieldHeight(L.x + Math.cos(a) * d, L.z + Math.sin(a) * d);
      if (!Number.isFinite(h)) nan++;
      if (prev != null) maxStep = Math.max(maxStep, Math.abs(h - prev) / 0.75);
      prev = h;
    }
  }
  out.push({ id: L.id, S, rimLo, maxStep, nan, swim: F.bigLakeSwimY(L.x, L.z), wet: F.pondU(L.x, L.z), dry: F.pondU(L.x + L.r * 1.7, L.z) });
}
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8", maxBuffer: 1 << 24 });
const lakes = JSON.parse(raw.trim().split("\n").pop());

test("Run 426: three big lakes, each swimmable in the middle with its bank above the water all round", () => {
  assert.equal(lakes.length, 3);
  for (const L of lakes) {
    assert.equal(L.nan, 0, `${L.id} has no holes`);
    assert.ok(L.rimLo > L.S + 0.05, `${L.id} bank ${L.rimLo} stays above water ${L.S}`);
    assert.ok(L.swim != null, `${L.id} swims in the middle`);
    assert.ok(L.wet > 0.9 && L.dry === 0, `${L.id} pondU is wet inside, dry well past the rim`);
    assert.ok(L.maxStep < 0.8, `${L.id} basin slope ${L.maxStep} walkable`);
  }
});

test("Run 426: the hero swims at a big lake's surface and its bed (under 0) is his floor", () => {
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /mainPondSwimY\(live\.x, live\.z\) \?\? bigLakeSwimY\(live\.x, live\.z\)/);
  assert.match(wc, /inBigLake\(live\.x, live\.z\)\) ground = terrain \+ sink/);
  assert.match(readFileSync("src/game/world3d/meadowArt.tsx", "utf8"), /<BigLakes \/>/);
});
