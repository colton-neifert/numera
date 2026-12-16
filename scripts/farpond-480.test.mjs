import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";

const src = (p) => readFileSync(new URL("../src/game/world3d/" + p, import.meta.url), "utf8");

function probe(code) {
  const pre = 'globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;';
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", pre + code], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8", maxBuffer: 1 << 24 });
  return JSON.parse(raw.trim().split("\n").pop());
}

describe("FAR_POND_480", () => {
  it("mounts the Far Pond water and gold", () => {
    assert.match(src("secrets.tsx"), /<FarPondGold \/>/);
  });
  it("opens a gorge through the range to the pond, in rock and collision", () => {
    assert.match(src("range.tsx"), /\[POND_GORGE, 6\.0\]/);
    assert.match(src("rangeData.ts"), /inTube\(nx, nz, POND_GORGE, 6\.0\)/);
    const r = probe([
      "const R = await import('./src/game/world3d/rangeData.ts');",
      "const out = [];",
      "for (let z = 262; z <= 312; z += 2) out.push(R.collideRange(-248, z, false) ? 1 : 0);",
      "console.log(JSON.stringify(out));",
    ].join("\n"));
    assert.ok(r.every((v) => v === 0), "gorge blocked: " + r.join(""));
  });
  it("carves a bowl under the pond water with banks above it", () => {
    const r = probe([
      "const F = await import('./src/game/world3d/field.ts');",
      "const S = F.farPondY();",
      "console.log(JSON.stringify({ S, bed: F.fieldHeight(-248, 310), south: F.fieldHeight(-248, 296), north: F.fieldHeight(-248, 322) }));",
    ].join("\n"));
    assert.ok(r.bed < r.S - 0.6, "bed not below water " + JSON.stringify(r));
    assert.ok(r.south > r.S + 0.3, "south bank not above water");
    assert.ok(r.north > r.S + 0.3, "north bank not above water");
  });
});
