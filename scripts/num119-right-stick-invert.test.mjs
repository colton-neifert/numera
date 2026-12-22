// NUM-119: right stick not inverted by default + Invert Right Stick X / Y settings (both Off by default).
import { test, describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CAMERA_INVERT_DEFAULTS,
  CAMERA_INVERT_KEY,
  cameraInvert,
  invertRightStickX,
  invertRightStickY,
  p2PadLook,
  padAwareLookX,
  padAwareLookY,
  parseCameraInvert,
  resetCameraInvertCache,
  setCameraInvert,
} from "../src/game/cameraSettings.ts";
import { padLookFromStick } from "../src/game/padMap.ts";
import { turnAim } from "../src/game/bowAim.ts";
import { padToInput, stepCam2 } from "../src/game/world3d/splitCoopRules.ts";

const src = (p) => readFileSync(new URL("..", import.meta.url).pathname + p, "utf8");

// Fake localStorage
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => void mem.set(k, String(v)),
  removeItem: (k) => void mem.delete(k),
};

// Player 1 pad pipeline: raw stick -> look -> lookDrag (+ = pad shares)
function p1Look(rx, ry) {
  const l = padLookFromStick(rx, ry);
  return { dx: l.lookX * 0.045, dy: l.lookY * 0.028, px: l.lookX * 0.045, py: l.lookY * 0.028 };
}
const RIGHT = [1, 0], LEFT = [-1, 0], UP = [0, -1], DOWN = [0, 1];

describe("NUM-119 settings", () => {
  beforeEach(() => {
    mem.clear();
    resetCameraInvertCache();
  });
  it("defaults: both invert toggles Off", () => {
    assert.deepEqual(CAMERA_INVERT_DEFAULTS, { invertRightStickX: false, invertRightStickY: false });
    assert.deepEqual(cameraInvert(), { invertRightStickX: false, invertRightStickY: false });
    assert.equal(invertRightStickX(), false);
    assert.equal(invertRightStickY(), false);
  });
  it("bad / partial stored values fall back to Off", () => {
    assert.deepEqual(parseCameraInvert("not json"), { invertRightStickX: false, invertRightStickY: false });
    assert.deepEqual(parseCameraInvert('{"invertRightStickY":"yes"}'), { invertRightStickX: false, invertRightStickY: false });
    assert.deepEqual(parseCameraInvert('{"invertRightStickY":true}'), { invertRightStickX: false, invertRightStickY: true });
  });
  it("persists to localStorage and reloads (round trip), each axis independent", () => {
    setCameraInvert({ invertRightStickY: true });
    assert.equal(invertRightStickY(), true);
    assert.equal(invertRightStickX(), false);
    resetCameraInvertCache();
    assert.deepEqual(cameraInvert(), { invertRightStickX: false, invertRightStickY: true });
    setCameraInvert({ invertRightStickX: true, invertRightStickY: false });
    resetCameraInvertCache();
    assert.deepEqual(JSON.parse(mem.get(CAMERA_INVERT_KEY)), { invertRightStickX: true, invertRightStickY: false });
    assert.deepEqual(cameraInvert(), { invertRightStickX: true, invertRightStickY: false });
  });
  it("Settings panel shows both toggles", () => {
    const sp = src("src/game/components/SettingsPanel.tsx");
    assert.match(sp, /Invert Right Stick Y/);
    assert.match(sp, /Invert Right Stick X/);
    assert.match(sp, /setCameraInvert\(/);
  });
});

describe("NUM-119 Player 1 follow camera", () => {
  it("default: stick up looks up (camPitch goes down), stick down looks down", () => {
    const u = p1Look(...UP);
    assert.ok(u.py > 0, "pad reports +lookY for stick up");
    assert.ok(padAwareLookY(u.dy, u.py, false) < 0, "pitch decreases = camera lowers = looks up");
    const d = p1Look(...DOWN);
    assert.ok(padAwareLookY(d.dy, d.py, false) > 0);
  });
  it("Invert Y On: stick up looks down (old feel)", () => {
    const u = p1Look(...UP);
    assert.ok(padAwareLookY(u.dy, u.py, true) > 0);
  });
  it("default: stick right turns right (orbit decreases), stick left turns left", () => {
    const r = p1Look(...RIGHT);
    assert.ok(padAwareLookX(r.dx, r.px, false) < 0);
    const l = p1Look(...LEFT);
    assert.ok(padAwareLookX(l.dx, l.px, false) > 0);
  });
  it("Invert X On: stick right turns left", () => {
    const r = p1Look(...RIGHT);
    assert.ok(padAwareLookX(r.dx, r.px, true) > 0);
  });
  it("touch drags are never changed by either setting", () => {
    // finger down: +lookDrag.y, finger right: -lookDrag.x; pad share 0
    for (const inv of [false, true]) {
      assert.equal(padAwareLookY(0.05, 0, inv), 0.05);
      assert.equal(padAwareLookX(-0.05, 0, inv), -0.05);
    }
  });
  it("mixed touch + pad: only the pad part flips", () => {
    const u = p1Look(...UP);
    assert.ok(Math.abs(padAwareLookY(0.05 + u.dy, u.py, false) - (0.05 - u.dy)) < 1e-12);
  });
});

describe("NUM-119 bow aim", () => {
  it("default: stick up raises the aim; Invert Y On lowers it", () => {
    const u = p1Look(...UP);
    const off = turnAim(0, 0, { steer: 0, throttle: 0, lookX: 0, lookY: padAwareLookY(u.dy, u.py, false), dt: 1 / 60 });
    const on = turnAim(0, 0, { steer: 0, throttle: 0, lookX: 0, lookY: padAwareLookY(u.dy, u.py, true), dt: 1 / 60 });
    assert.ok(off.pitch > 0);
    assert.ok(on.pitch < 0);
  });
  it("default: stick right turns the aim right (yaw decreases); Invert X On turns left", () => {
    const r = p1Look(...RIGHT);
    const off = turnAim(0, 0, { steer: 0, throttle: 0, lookX: padAwareLookX(r.dx, r.px, false), lookY: 0, dt: 1 / 60 });
    const on = turnAim(0, 0, { steer: 0, throttle: 0, lookX: padAwareLookX(r.dx, r.px, true), lookY: 0, dt: 1 / 60 });
    assert.ok(off.yaw < 0);
    assert.ok(on.yaw > 0);
  });
});

// Player 2: yaw 0 puts the camera at -z looking +z, so the view's right is -x; decreasing yaw swings the camera to +x
// (view turns right). Higher pitch = camera higher = looking down.
const pad = (axes) => padToInput({ buttons: [], axes: [0, 0, ...axes] });
const cam = () => ({ yaw: 0, pitch: 0.4 });

describe("NUM-119 Player 2 camera", () => {
  const OFF = { invertRightStickX: false, invertRightStickY: false };
  it("default: stick right turns right, stick up looks up", () => {
    const r = p2PadLook(pad(RIGHT).lookX, pad(RIGHT).lookY, OFF);
    assert.ok(stepCam2(cam(), { ...pad(RIGHT), ...r }, 0, false, 1 / 60).yaw < 0);
    const u = p2PadLook(pad(UP).lookX, pad(UP).lookY, OFF);
    assert.ok(stepCam2(cam(), { ...pad(UP), ...u }, 0, false, 1 / 60).pitch < 0.4);
  });
  it("Invert On flips each axis", () => {
    const r = p2PadLook(pad(RIGHT).lookX, pad(RIGHT).lookY, { ...OFF, invertRightStickX: true });
    assert.ok(stepCam2(cam(), { ...pad(RIGHT), ...r }, 0, false, 1 / 60).yaw > 0);
    const u = p2PadLook(pad(UP).lookX, pad(UP).lookY, { ...OFF, invertRightStickY: true });
    assert.ok(stepCam2(cam(), { ...pad(UP), ...u }, 0, false, 1 / 60).pitch > 0.4);
  });
  it("Player 2's pad read applies the live settings", () => {
    assert.match(src("src/game/world3d/splitCoop.ts"), /p2PadLook\(inp\.lookX, inp\.lookY, cameraInvert\(\)\)/);
  });
});
