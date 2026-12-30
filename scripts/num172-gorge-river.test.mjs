import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";

const src = (p) => readFileSync(new URL("../src/game/world3d/" + p, import.meta.url), "utf8");

function probe(code) {
  const pre = 'globalThis.window={location:{search:""},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;';
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", pre + code], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8", maxBuffer: 1 << 24 });
  return JSON.parse(raw.trim().split("\n").pop());
}

describe("NUM-172 gorge river by Oakstead", () => {
  it("has no invisible wall across the river or the treehouse brook", () => {
    const r = probe([
      "const C = await import('./src/game/world3d/canyonData.ts');",
      "let river = 0;",
      "for (let x = -248; x <= 174; x += 2) for (let z = -293; z <= -285; z += 0.5) if ((C.collideCanyon?.(x, z, false))) river++;",
      "const south = C.collideCanyon?.(-2, -338, false) ? 1 : 0;",
      "console.log(JSON.stringify({ river, south }));",
    ].join("\n"));
    assert.equal(r.river, 0);
    // valeFeel is TSX (not loadable here): the brook collider is gone when its body just returns null.
    const brook = src("valeFeel.tsx").split("export function collideCreek")[1].split("\n}")[0]
    assert.doesNotMatch(brook, /CREEK\.half/);
    assert.match(brook, /return null;/);
    assert.equal(r.south, 0, "the old south-side block is gone");
    assert.ok(!src("canyon.tsx").includes("boxGeometry args={[14, 32, 5]}"));
    assert.ok(!src("WorldCanvas.tsx").includes("collideCanyon"));
  });

  it("carves a bed with level water, shallow banks and a deep middle", () => {
    const r = probe([
      "const F = await import('./src/game/world3d/field.ts');",
      "const out = {};",
      "for (const x of [-150, -40, 70, 130]) {",
      "  const s = F.gorgeRiverY(x);",
      "  out[x] = { depth: s - F.fieldHeight(x, -289), wet: F.standingInWater(x, -289), swim: F.gorgeSwimY(x, -289) != null,",
      "    bankN: F.fieldHeight(x, -289 - 3.6) - s, bankS: F.fieldHeight(x, -289 + 3.6) - s, level: Math.abs(F.gorgeRiverY(x) - s) };",
      "}",
      "out.ford = F.gorgeRiverY(-86) - F.fieldHeight(-86, -289);",
      "out.fordSwim = F.gorgeSwimY(-86, -289) != null;",
      "out.trunk = F.standingInWater(-197, -289);",
      "console.log(JSON.stringify(out));",
    ].join("\n"));
    for (const x of [-150, -40, 70, 130]) {
      const o = r[x];
      assert.ok(o.depth > 1.1, "deep middle at " + x + ": " + o.depth);
      assert.ok(o.wet && o.swim, "swims in the middle at " + x);
      assert.ok(o.bankN > 0 && o.bankS > 0, "banks above water at " + x);
    }
    assert.ok(r.ford < 0.8 && r.ford > 0.3, "ford stays shallow: " + r.ford);
    assert.equal(r.fordSwim, false);
    assert.equal(r.trunk, false, "fallen trunk crossing stays dry");
  });

  it("keeps the banks climbable out of the water", () => {
    const r = probe([
      "const F = await import('./src/game/world3d/field.ts');",
      "let worst = 0;",
      "for (let x = -244; x <= 170; x += 2) {",
      "  if (Math.abs(x + 197) < 6) continue;",
      "  for (const sgn of [-1, 1]) for (let d = 0; d < 4.6; d += 0.2) {",
      "    const a = F.fieldHeight(x, -289 + sgn * d), b = F.fieldHeight(x, -289 + sgn * (d + 0.2));",
      "    worst = Math.max(worst, (b - a) / 0.2);",
      "  }",
      "}",
      "console.log(JSON.stringify({ worst }));",
    ].join("\n"));
    assert.ok(r.worst < 0.93, "bank grade " + r.worst);
  });

  it("draws the river along its channel with soft edges and flow along the river", () => {
    assert.match(src("canyon.tsx"), /gorgeRiverMaterial\(\)/);
    // a, b, c = (x, z), (x, next z), (next x, z): this winding makes the surface visible from above.
    assert.match(src("canyon.tsx"), /idx\.push\(a, b, c, b, d, c\)/);
    assert.match(src("canyon.tsx"), /aFlow/);
    assert.doesNotMatch(src("canyon.tsx"), /edge\.fill\(0\.25\)/);
    assert.match(src("gorgeRiverMaterial.ts"), /vW\.x - dir \* uTime/);
  });

  it("rounds the open ends off into tapered pools and keeps the east reach away from the waystone", () => {
    const r = probe([
      "const R = await import('./src/game/world3d/canyonRiver.ts');",
      "const out = { ends: [], waystone: R.gorgeSegment(16) == null };",
      "for (const [x0, x1] of [[-250, -20], [20, 175]]) {",
      "  const mid = (R.gorgeHalf((x0 + x1) / 2, 1) + R.gorgeHalf((x0 + x1) / 2, -1)) / 2;",
      "  for (const [end, dir] of [[x0, 1], [x1, -1]]) {",
      "    const w = [];",
      "    for (const d of [0, 0.5, 1.5, 3, 4.5, 8]) w.push((R.gorgeHalf(end + dir * d, 1) + R.gorgeHalf(end + dir * d, -1)) / 2 / mid);",
      "    out.ends.push(w);",
      "  }",
      "}",
      "console.log(JSON.stringify(out));",
    ].join("\n"));
    assert.equal(r.waystone, true, "east reach must not extend to the waystone at x=16");
    for (const w of r.ends) {
      assert.ok(w[0] < 0.05, "tip closes to a point: " + w[0]);
      for (let i = 1; i < w.length; i++) assert.ok(w[i] >= w[i - 1] - 0.02, "end widens smoothly: " + w.join(","));
      assert.ok(w[2] > 0.6 && w[2] < 0.97, "rounded, not a straight cut: " + w[2]);
      assert.ok(w[4] > 0.9 && w[5] > 0.9, "full width past the rounded pool");
    }
    assert.match(src("canyon.tsx"), /aEnd/);
    assert.match(src("lush/water.tsx"), /gJoin/);
  });
});
