import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  townPlanOf,
  townPlanBoxes,
  townStairLift,
  TOWER_GALLERY,
  OAK_LOFT_IDS,
} from "../src/game/world3d/townPlans.ts";
import {
  pickPrimaryPad,
  sampleFromBrowserPad,
  mapPadFrame,
  emptySample,
  freshHolds,
  PAD,
} from "../src/game/padMap.ts";
import { padSlots } from "../src/game/world3d/splitCoopRules.ts";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const rf = readFileSync("src/game/world3d/roomFinds.tsx", "utf8");
const a = rf.indexOf("export const ROOM_FLIP"), b0 = rf.indexOf("export function roomPropBoxes"), b = rf.indexOf("\n}\n", b0) + 3;
const dir = mkdtempSync(join(tmpdir(), "rf161-"));
writeFileSync(join(dir, "rf.mjs"), ts.transpileModule(rf.slice(a, b), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const { roomFlip, roomPropBoxes } = await import(pathToFileURL(join(dir, "rf.mjs")).href);

const ALL_TOWER_IDS = ["mkt1", "mkt5", "mkt7", "mkt11", "magic0", "magic1", "magic2", ...OAK_LOFT_IDS];
const overlap = (p, q) => Math.abs(p[0] - q[0]) < p[2] + q[2] && Math.abs(p[1] - q[1]) < p[3] + q[3];
const shared = (id) => {
  const f = roomFlip(id);
  return [
    [-3.35 * f, -3.98, 1.82, 1.14], // bunk
    [2.35 * f, 1.15, 0.95, 0.58],   // table
    [3.6 * f, -3.4, 0.42, 0.28],    // basin
    [2.35 * f, 2.08, 0.26, 0.26],   // south chair
    [2.35 * f, 0.22, 0.26, 0.26],   // north chair
  ];
};

describe("two-story house stairs (hallway + enclosed left wall)", () => {
  it("every tower-plan house (mirrored or not) puts the hallway on the right (+x) and stairs going north (-z)", () => {
    const G = TOWER_GALLERY;
    const stairX = (G.sx0 + G.sx1) / 2;
    const r = 0.36;
    for (const id of ALL_TOWER_IDS) {
      assert.equal(townPlanOf(id), "tower", id);
      const fl = roomFlip(id);
      const groundBoxes = [...shared(id), ...roomPropBoxes(id, 0, 0), ...townPlanBoxes(id, 0, 0, fl, false)];
      const upBoxes = [...shared(id), ...roomPropBoxes(id, 0, 0), ...townPlanBoxes(id, 0, 0, fl, true)];

      // No plan box overlaps shared furniture or room props/finds
      for (const pb of townPlanBoxes(id, 0, 0, fl, false)) {
        for (const ob of [...shared(id), ...roomPropBoxes(id, 0, 0)]) {
          assert.ok(!overlap(pb, ob), `${id} (flip ${fl}) plan box ${pb} overlaps ${ob}`);
        }
      }

      // Walk into house at (0, 4.5), turn right (+x) into hallway along z=3.85 to stair foot
      for (let x = 0; x <= stairX; x += 0.1) {
        for (const box of groundBoxes) {
          assert.ok(!overlap([x, 3.85, r, r], box), `${id} hallway blocked at x=${x.toFixed(1)} by ${box}`);
        }
      }

      // Turn left (-z) and climb stairs to upstairs deck
      let relY = 0;
      for (let z = 3.85; z >= G.dz0 + 0.6; z -= 0.1) {
        relY = townStairLift(id, 0, 0, fl, stairX, z, relY);
        const boxes = relY > 1.7 ? upBoxes : groundBoxes;
        for (const box of boxes) {
          assert.ok(!overlap([stairX, z, r, r], box), `${id} stair/deck blocked at z=${z.toFixed(1)} by ${box}`);
        }
      }
      assert.equal(relY, G.H, `${id} should reach full deck height ${G.H}`);

      // Left side of stairs is a solid wall separating the stairwell from the main room
      const wallBox = townPlanBoxes(id, 0, 0, fl, false)[1];
      assert.ok(wallBox && Math.abs(wallBox[0] - G.wallX) < 0.01 && wallBox[3] >= 1.4, `${id} missing left stair wall`);
    }
  });
});

describe("Xbox controller empty / nonstandard mapping fallback", () => {
  const makePad = (mapping, lx = 0, ly = -1, yPressed = false, connected = true) => ({
    index: 0,
    connected,
    mapping,
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === PAD.Y ? yPressed : false, value: i === PAD.Y && yPressed ? 1 : 0 })),
    axes: [lx, ly, 0, 0],
  });

  it("accepts a controller with empty mapping '' and moves the hero with standard Xbox layout", () => {
    const gp = pickPrimaryPad([makePad("", 0, -0.9, true)]);
    assert.ok(gp);
    const sample = sampleFromBrowserPad(gp);
    assert.equal(sample.connected, true);
    const tick = mapPadFrame(emptySample(), sample, "field", 1000, freshHolds());
    assert.ok(tick.move.throttle > 0.8, "left stick up should move forward");
    assert.ok(tick.actions.some((a) => a.type === "jump"), "button 3 (Y) should jump");
  });

  it("accepts a controller with nonstandard mapping string", () => {
    const gp = pickPrimaryPad([makePad("xr-standard", 0.8, 0, false)]);
    assert.ok(gp);
    const sample = sampleFromBrowserPad(gp);
    const tick = mapPadFrame(emptySample(), sample, "field", 1000, freshHolds());
    assert.ok(tick.move.steer < -0.5, "left stick right should steer right");
  });

  it("prefers a standard-mapped pad when both standard and empty-mapping pads are connected", () => {
    const empty = { ...makePad("", 0, 0, false), id: "empty" };
    const std = { ...makePad("standard", 0, -1, true), id: "std" };
    const gp = pickPrimaryPad([empty, std]);
    assert.equal(gp?.id, "std");
  });

  it("ignores disconnected pads and empty non-gamepad HID stubs", () => {
    assert.equal(pickPrimaryPad([makePad("", 0, 0, false, false)]), null);
    assert.equal(pickPrimaryPad([{ connected: true, mapping: "", buttons: [], axes: [] }]), null);
  });

  it("reads analog trigger value > 0.5 as pressed even if pressed flag is false", () => {
    const gp = {
      connected: true,
      mapping: "",
      buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: false, value: i === PAD.RT ? 0.9 : 0 })),
      axes: [0, 0, 0, 0],
    };
    const sample = sampleFromBrowserPad(gp);
    assert.equal(sample.buttons[PAD.RT], true);
    assert.equal(sample.buttons[PAD.LT], false);
  });

  it("padSlots keeps standard pads first and still pairs a nonstandard P2 pad", () => {
    assert.deepEqual(
      padSlots([
        { index: 0, connected: true, mapping: "" },
        { index: 1, connected: true, mapping: "standard" },
      ]),
      { p1: 1, p2: 0 },
    );
    assert.deepEqual(
      padSlots([
        { index: 0, connected: true, mapping: "" },
        { index: 1, connected: true, mapping: "" },
      ]),
      { p1: 0, p2: 1 },
    );
  });
});
