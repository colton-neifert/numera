// Run 327 TOWN_PLANS (pure logic): every Market/Oddwick/village/haunt house has a plan, plan furniture stays inside the walls,
// never blocks the door lane, never overlaps the shared furniture/props/find, and E-to-exit sits at the visible door.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { townPlanOf, townPlanBoxes, townExitSpot, TOWN_PLAN_IDS, PLAN_BOXES } from "../src/game/world3d/townPlans.ts";
import { marketTownHouses, farSiteHouses } from "../src/game/world3d/townHouseList.ts";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
// roomFinds.tsx pulls in React/store; lift only its pure data + collision helper (ROOM_FLIP .. roomPropBoxes) to test the real tables.
const rf = readFileSync("src/game/world3d/roomFinds.tsx", "utf8");
const a = rf.indexOf("export const ROOM_FLIP"), b0 = rf.indexOf("export function roomPropBoxes"), b = rf.indexOf("\n}\n", b0) + 3;
const dir = mkdtempSync(join(tmpdir(), "rf-"));
writeFileSync(join(dir, "rf.mjs"), ts.transpileModule(rf.slice(a, b), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const { roomFlip, roomPropBoxes } = await import(pathToFileURL(join(dir, "rf.mjs")).href);

const houses = [
  ...marketTownHouses(),
  ...farSiteHouses([{ kind: "magic", x: 0, z: 0 }, { kind: "village", x: 0, z: 0 }, { kind: "haunt", x: 0, z: 0 }]),
];
const half = (h) => ({ hx: Math.max(5.15, h.w * 0.42), hz: Math.max(4.85, h.d * 0.44) });
const overlap = (a, b) => Math.abs(a[0] - b[0]) < a[2] + b[2] && Math.abs(a[1] - b[1]) < a[3] + b[3];
// shared furniture boxes from collideFurniture (cx, cz offsets, flip-dependent)
const shared = (h) => { const f = roomFlip(h.id); return [[h.x - 3.35 * f, h.z - 3.98, 1.82, 1.14], [h.x + 2.35 * f, h.z + 1.15, 0.95, 0.58], [h.x + 3.6 * f, h.z - 3.4, 0.42, 0.28]]; };

describe("town interiors", () => {
  it("covers all 27 town houses, with all four plans present among them", () => {
    assert.equal(houses.length, 12 + 9);
    const plans = new Set(houses.map((h) => townPlanOf(h.id)));
    for (const p of ["shop", "tower", "divided"]) assert.ok(plans.has(p), p);
    assert.ok(TOWN_PLAN_IDS.every((id) => houses.some((h) => h.id === id)));
  });
  it("plan boxes stay inside the walls and leave the door lane open", () => {
    for (const h of houses) {
      const { hx, hz } = half(h);
      for (const b of townPlanBoxes(h.id, h.x, h.z, roomFlip(h.id))) {
        assert.ok(Math.abs(b[0] - h.x) + b[2] <= hx + 1e-6 && Math.abs(b[1] - h.z) + b[3] <= hz + 1e-6, `${h.id} box outside walls`);
        const lane = [h.x, h.z + hz * 0.5 + 0.5, 0.9, hz * 0.5 + 0.5];
        assert.ok(!overlap(b, [lane[0], lane[1], lane[2], lane[3]]), `${h.id} blocks the door lane`);
      }
    }
  });
  it("plan furniture never overlaps shared furniture, props, or the find", () => {
    for (const h of houses) {
      const others = [...shared(h), ...roomPropBoxes(h.id, h.x, h.z)];
      for (const b of townPlanBoxes(h.id, h.x, h.z, roomFlip(h.id))) for (const o of others) assert.ok(!overlap(b, o), `${h.id} plan overlaps ${o}`);
    }
  });
  it("a walker can get from the door to the exit spot (straight lane is clear) and E-exit is at the +z door wall", () => {
    for (const h of houses) {
      const { hx, hz } = half(h);
      const e = townExitSpot(h);
      assert.equal(e.x, h.x);
      assert.ok(e.z <= h.z + hz && e.z > h.z + hz - 0.6, `${h.id} exit not at the door wall`);
      const boxes = [...shared(h), ...roomPropBoxes(h.id, h.x, h.z), ...townPlanBoxes(h.id, h.x, h.z, roomFlip(h.id))];
      for (let z = h.z; z <= e.z; z += 0.2) for (const b of boxes) assert.ok(!overlap([h.x, z, 0.36, 0.36], b), `${h.id} lane blocked at z ${z.toFixed(1)}`);
    }
  });
  it("plans have collision boxes except the plain cottage", () => {
    assert.equal(PLAN_BOXES.cottage.length, 0);
    for (const p of ["shop", "tower", "divided"]) assert.ok(PLAN_BOXES[p].length > 0);
  });
});
