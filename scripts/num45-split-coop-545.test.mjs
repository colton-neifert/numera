// Run 545 SPLIT_COOP (NUM-45, Step 1): local 2-player split-screen co-op rules — gamepad slots, Player 2 controls,
// spawn beside Player 1, same-room sync, leash, movement / ground / collision, viewport math, split detail trim.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");

test("Run 545: split screen is wired in, off by default, and 1-player frame path is kept", () => {
  assert.match(src("src/game/world3d/lush/post.tsx"), /if \(!renderSplit\(gl, scene, camera, high \? "high" : "low"\)\) gl\.render\(scene, camera\);/);
  assert.match(src("src/game/world3d/WorldCanvas.tsx"), /<SplitCoopHost worldId=\{worldId\} puzzle=\{puzzle\} paused=\{paused\} \/>/);
  assert.match(src("src/game/world3d/WorldCanvas.tsx"), /<SplitCoopOverlay \/>/);
  assert.match(src("src/game/world3d/splitCoop.ts"), /on: false,/);
  assert.match(src("src/game/components/SettingsPanel.tsx"), /2-Player Split Screen: \{splitCoop\.on \? "On" : "Off"\}/);
  assert.match(src("src/game/App.tsx"), /split: splitTestApi,/);
  assert.match(src("src/game/world3d/splitCoopRender.ts"), /if \(!splitCoop\.on\) \{\s*if \(saved\) restorePerf\(gl\);\s*return false;/);
  assert.match(src("src/game/world3d/splitCoopRender.ts"), /gl\.setScissorTest\(true\)/);
});

const probe = String.raw`globalThis.window={location:{search:""},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
import assert from "node:assert/strict";
const R = await import("./src/game/world3d/splitCoopRules.ts");
const S = await import("./src/game/world3d/splitCoop.ts");

// --- gamepad slots: first connected standard pad -> P1, next -> P2
assert.deepEqual(R.padSlots([]), { p1: null, p2: null });
assert.deepEqual(R.padSlots([{ index: 0, connected: true, mapping: "standard" }]), { p1: 0, p2: null });
assert.deepEqual(R.padSlots([{ index: 0, connected: true, mapping: "standard" }, { index: 1, connected: true, mapping: "standard" }]), { p1: 0, p2: 1 });
assert.deepEqual(R.padSlots([null, { index: 1, connected: true, mapping: "standard" }, { index: 2, connected: true, mapping: "standard" }]), { p1: 1, p2: 2 });
assert.deepEqual(R.padSlots([{ index: 0, connected: false, mapping: "standard" }, { index: 1, connected: true, mapping: "standard" }]), { p1: 1, p2: null });
assert.equal(S.splitCoop.on, false, "split screen off by default");

// --- P2 gamepad mapping
const btn = (...on) => { const b = new Array(17).fill(false); for (const i of on) b[i] = true; return b; };
let i = R.padToInput({ buttons: btn(), axes: [0.05, -0.05, 0, 0] });
assert.ok(i.moveX === 0 && i.moveY === 0, "deadzone");
i = R.padToInput({ buttons: btn(0, 2, 4), axes: [1, -1, -0.8, 0.6] });
assert.ok(i.moveX > 0.6 && i.moveY > 0.6, "left stick right + up");
assert.ok(i.lookX < -0.5 && i.lookY > 0.3, "right stick look");
assert.ok(i.jump && i.swing && i.guard && !i.dash);
assert.ok(R.padToInput({ buttons: btn(1), axes: [0, 0, 0, 0] }).swing, "B swings too");
assert.ok(R.padToInput({ buttons: btn(5), axes: [0, 0, 0, 0] }).dash);
assert.deepEqual(R.padToInput(null), { ...R.NO_INPUT });

// --- P2 keyboard fallback
const held = (...ks) => (k) => ks.includes(k);
i = R.keysToInput(held("ArrowUp", "ArrowRight", "ShiftRight", "Period"));
assert.equal(i.moveY, 1); assert.equal(i.moveX, 1); assert.ok(i.jump && i.swing);
i = R.keysToInput(held("Numpad5", "Numpad4", "Slash", "Comma", "Quote", "BracketLeft"));
assert.equal(i.moveY, -1); assert.equal(i.moveX, -1); assert.ok(i.jump && i.guard && i.dash); assert.equal(i.lookX, -1);
assert.ok(R.P1_YIELDS.includes("ArrowUp") && R.P1_YIELDS.includes("ShiftRight"));
i = R.mergeInput({ ...R.NO_INPUT, moveX: 1 }, { ...R.NO_INPUT, moveX: 1, moveY: 1, jump: true });
assert.ok(Math.hypot(i.moveX, i.moveY) <= 1.0001 && i.jump);

// --- spawn beside P1 (2.5 m), room sync, leash
assert.equal(R.SPAWN_OFFSET, 2.5);
for (const yaw of [0, 1.2, -2.5, Math.PI]) {
  const sp = R.spawnBeside({ x: 3, z: -7, yaw });
  assert.ok(Math.abs(Math.hypot(sp.x - 3, sp.z + 7) - 2.5) < 1e-9);
}
assert.equal(R.roomKey("meadow", null, "surface"), R.roomKey("meadow", undefined, null));
assert.notEqual(R.roomKey("meadow", null, null), R.roomKey("meadow", "yours", null));
assert.notEqual(R.roomKey("meadow", null, null), R.roomKey("grove", null, null));
assert.equal(R.needsResync(null, "meadow||", { x: 0, z: 0 }, { x: 1, z: 0 }), true, "first sync");
assert.equal(R.needsResync("meadow||", "meadow||", { x: 0, z: 0 }, { x: 5, z: 0 }), false);
assert.equal(R.needsResync("meadow||", "meadow|yours|", { x: 0, z: 0 }, { x: 1, z: 0 }), true, "P1 went inside");
assert.equal(R.needsResync("meadow||", "meadow||", { x: 0, z: 0 }, { x: 80, z: 0 }), true, "P1 warped away");
assert.equal(R.LEASH_M, 26);
let l = R.leash({ x: 0, z: 0 }, { x: 10, z: 0 });
assert.equal(l.pulled, false);
l = R.leash({ x: 0, z: 0 }, { x: 30, z: 40 });
assert.ok(l.pulled && Math.abs(Math.hypot(l.x, l.z) - 26) < 1e-9);

// --- movement, jump, sword, ground clamp, collision, ledge block
const flat = () => 0;
const free = () => null;
let s = R.freshP2(0, 0, 0, 0);
const fwd = { ...R.NO_INPUT, moveY: 1 };
for (let k = 0; k < 60; k++) s = R.stepP2(s, fwd, 0, 1 / 60, flat, free);
assert.ok(s.z > 2.5 && Math.abs(s.x) < 0.05, "walks forward along +z when camera yaw 0, got " + s.z);
assert.ok(s.speed <= R.P2_TUNE.walk + 1e-6);
let s2 = R.freshP2(0, 0, 0);
for (let k = 0; k < 60; k++) s2 = R.stepP2(s2, fwd, Math.PI / 2, 1 / 60, flat, free);
assert.ok(s2.x > 2.5 && Math.abs(s2.z) < 0.35, "camera-relative forward");
let s3 = R.freshP2(0, 0, 0);
for (let k = 0; k < 60; k++) s3 = R.stepP2(s3, { ...fwd, dash: true }, 0, 1 / 60, flat, free);
assert.ok(s3.z > s.z + 1, "dash faster than walk");
let j = R.freshP2(0, 0, 0);
let peak = 0;
j = R.stepP2(j, { ...R.NO_INPUT, jump: true }, 0, 1 / 60, flat, free);
for (let k = 0; k < 200; k++) { j = R.stepP2(j, { ...R.NO_INPUT, jump: true }, 0, 1 / 60, flat, free); peak = Math.max(peak, j.y); assert.ok(j.y >= -1e-9, "never below ground"); }
assert.ok(peak > 0.8 && peak < 2.0, "jump height " + peak);
assert.ok(j.grounded && j.y === 0 && j.jumps === 1, "landed, held jump does not re-jump");
let w = R.freshP2(0, 0, 0);
for (let k = 0; k < 10; k++) w = R.stepP2(w, { ...R.NO_INPUT, swing: true }, 0, 1 / 60, flat, free);
assert.equal(w.swings, 1);
for (let k = 0; k < 30; k++) w = R.stepP2(w, R.NO_INPUT, 0, 1 / 60, flat, free);
w = R.stepP2(w, { ...R.NO_INPUT, swing: true }, 0, 1 / 60, flat, free);
assert.equal(w.swings, 2);
const wall = (x, z) => (z > 1 ? { x, z: 1 } : null);
let c = R.freshP2(0, 0, 0);
for (let k = 0; k < 120; k++) c = R.stepP2(c, fwd, 0, 1 / 60, flat, wall);
assert.ok(c.z <= 1 + 1e-9, "stopped by the wall, z=" + c.z);
const slope = (x, z) => Math.max(0, z) * 0.2;
let g = R.freshP2(0, 0, 0);
for (let k = 0; k < 90; k++) { g = R.stepP2(g, fwd, 0, 1 / 60, slope, free); assert.ok(Math.abs(g.y - slope(g.x, g.z)) < 1e-6 || !g.grounded); }
assert.ok(g.y > 0.5, "climbed the slope");
const ledge = (x, z) => (z > 1 ? 3 : 0);
let e = R.freshP2(0, 0, 0);
for (let k = 0; k < 120; k++) e = R.stepP2(e, fwd, 0, 1 / 60, ledge, free);
assert.ok(e.z <= 1 + 1e-6 && e.y === 0, "tall ledge blocks the walk, z=" + e.z);
let u = R.stepP2(R.freshP2(0, -5, 0), R.NO_INPUT, 0, 1 / 60, flat, free);
assert.equal(u.y, 0);

// --- P2 camera
let cam = { yaw: 0, pitch: 0.32 };
cam = R.stepCam2(cam, { ...R.NO_INPUT, lookX: 1 }, 0, false, 0.5);
assert.ok(cam.yaw < 0, "right stick turns camera");
cam = R.stepCam2(cam, { ...R.NO_INPUT, lookY: 5 }, 0, false, 5);
assert.ok(cam.pitch <= R.CAM2.pitchMax);
const pose = R.cam2Pose({ x: 0, y: 0, z: 0 }, 0, 0.3);
assert.ok(pose.z < 0 && pose.y > 0, "camera sits behind P2 and above");

// --- viewports
assert.equal(R.pickLayout(1280, 720), "stack"); // NUM-93 (Kal t1515u): always top / bottom
assert.equal(R.pickLayout(820, 1180), "stack");
const [a, b] = R.splitViewports(1280, 720);
assert.deepEqual([a.x, a.y, a.w, a.h], [0, 360, 1280, 360]); // NUM-93: P1 on top
assert.deepEqual([b.x, b.y, b.w, b.h], [0, 0, 1280, 360]); // P2 on the bottom
assert.ok(Math.abs(a.aspect - 1280 / 360) < 1e-9);
const [o1, o2] = R.splitViewports(1280, 721);
assert.equal(o1.h + o2.h, 721); assert.equal(o1.y, o2.h);
const [t1, t2] = R.splitViewports(800, 1200);
assert.equal(t1.y, t2.h); assert.equal(t1.h + t2.h, 1200); assert.equal(t2.y, 0);

// --- detail trim
assert.deepEqual(R.splitPerf("low", false), { farScale: 1, cullPxMul: 1, grassCap: 1, shadows: true });
assert.deepEqual(R.splitPerf("high", false), { farScale: 1, cullPxMul: 1, grassCap: 1, shadows: true });
const low = R.splitPerf("low", true);
assert.ok(low.farScale < 1 && low.cullPxMul > 1 && low.grassCap < 0.55 && !low.shadows);
console.log("SPLIT545_OK");
`;

test("Run 545: gamepad slots, P2 controls, spawn/sync/leash, movement clamps, viewports, detail trim", () => {
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
  assert.match(raw, /SPLIT545_OK/);
});
