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

describe("MARKET_DOORS_478", () => {
  it("E at a Market door is handled in the Market realm", () => {
    assert.match(src("WorldCanvas.tsx"), /onSurface\(\) \|\| live\.realm === "waystone" \|\| live\.realm === "market"/);
  });
  it("Market houses are solid for the hero and the camera stays out of them", () => {
    const m = src("market.tsx");
    assert.match(m, /export function pushOutMarketHouses/);
    assert.match(m, /const hb = pushOutMarketHouses\(x, z, 0\.3\);/);
    assert.match(src("WorldCanvas.tsx"), /pushOutMarketHouses\(desired\.x - MARKET\.x, desired\.z - MARKET\.z, 0\.5\)/);
  });
  it("each of the 12 door spots outside the door is on its own terrace, in front of the door", () => {
    const r = probe([
      "const H = await im" + "port(\"./src/game/world3d/marketHill.ts\");",
      "const L = await im" + "port(\"./src/game/world3d/townHouseList.ts\");",
      "const F = await im" + "port(\"./src/game/world3d/field.ts\");",
      "const out = [];",
      "const list = L.marketTownHouses({ x: 5400, z: 5300 });",
      "list.forEach((h, i) => { const o = L.doorPos(h, 0.6); const y = F.fieldHeight(o.x, o.z);",
      "  out.push({ i, at: L.atFrontDoor(h, o.x, o.z), dy: +(y - (6 + H.mktRise(i))).toFixed(3), walk: H.mktWalkable(o.x - 5400, o.z - 5300) }); });",
      "console.log(JSON.stringify(out));",
    ].join("\n"));
    assert.equal(r.length, 12);
    for (const d of r) {
      assert.ok(d.at, "door " + d.i + " spot not at its door");
      assert.ok(Math.abs(d.dy) < 0.05, "door " + d.i + " spot not on terrace " + d.dy);
      assert.ok(d.walk, "door " + d.i + " spot not walkable");
    }
  });
});
