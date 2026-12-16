// Run 366 GRAPPLE_AIM: the hook aims like the bow; green on wood/vines/roofs/rings, gray otherwise.
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { describe, it } from "node:test";
import {
  HOOK_RANGE,
  HOOK_MISS_RANGE,
  HOOK_RING_STOP,
  HOOK_LAND_STOP,
  GRAPPLE_GREEN,
  GRAPPLE_GRAY,
  hookSticks,
  hookLineColor,
  hookFireDist,
  hookPullStop,
  hookRayHit,
  hookPullFrame,
  rayHitCyl,
} from "../src/game/grappleAim.ts";
import { AIM_CAM_GROUND, AIM_CAM_AIR, turnAim, aimDirection } from "../src/game/bowAim.ts";

const read = (p) => readFileSync(p, "utf8");

describe("hook ray: green sticks, gray misses", () => {
  const flat = { ground: () => 0 };
  const o = { x: 0, y: 1.25, z: 0 };
  const fwd = aimDirection(0, 0); // -Z

  it("a level shot at a wooden post sticks (green)", () => {
    const hit = hookRayHit(o, fwd, [{ kind: "wood", x: 0, y: 0, z: -10, r: 0.3, top: 2.5 }], flat);
    assert.equal(hit.kind, "wood");
    assert.equal(hit.stick, true);
    assert.ok(hit.d > 9 && hit.d < 11);
    assert.equal(hookLineColor(hit.kind), GRAPPLE_GREEN);
  });

  it("a level shot at a rock is gray and does not stick", () => {
    const hit = hookRayHit(o, fwd, [{ kind: "stone", x: 0, y: 0, z: -8, r: 0.8, top: 1.2 }], flat);
    assert.equal(hit.kind, "stone");
    assert.equal(hit.stick, false);
    assert.equal(hookLineColor(hit.kind), GRAPPLE_GRAY);
  });

  it("aiming up at a roof plane sticks and lands on the roof", () => {
    const env = { ground: () => 0, roof: (x, z) => (Math.abs(x) < 3 && z < -6 && z > -12 ? 3.4 : 0) };
    const dir = aimDirection(0, 0.28);
    const hit = hookRayHit(o, dir, [], env);
    assert.equal(hit.kind, "roof");
    assert.equal(hit.stick, true);
    assert.ok(hit.landY >= 3.3 && hit.landY <= 3.5);
    assert.equal(hookLineColor("roof"), GRAPPLE_GREEN);
  });

  it("a house wall under the eaves is gray, even when a roof is above", () => {
    const env = {
      ground: () => 0,
      roof: (x, z) => (Math.abs(x) < 3 && z < -4 && z > -12 ? 3.4 : 0),
      wall: (x, y, z) => Math.abs(x) < 3 && z < -6 && z > -12 && y > 0.4 && y < 3.0,
    };
    const hit = hookRayHit(o, aimDirection(0, 0), [], env);
    assert.equal(hit.kind, "stone");
    assert.equal(hit.stick, false);
  });

  it("a gold ring (Reed Crypt style) sticks, and a vine slab sticks", () => {
    const ring = hookRayHit(o, fwd, [{ kind: "ring", x: 0, y: 1.25, z: -12, r: 0.55, shape: "sphere", landY: 0, landX: 0, landZ: -12 }], flat);
    assert.equal(ring.kind, "ring");
    assert.equal(ring.stick, true);
    const vine = hookRayHit(o, fwd, [{ kind: "vine", x: 0, y: 3, z: -9, r: 1, shape: "aabb", hx: 2, hy: 3, hz: 0.5, landY: 6, landX: 0, landZ: -9 }], flat);
    assert.equal(vine.kind, "vine");
    assert.equal(vine.stick, true);
  });

  it("open air is a short gray miss; a stone hit flies all the way to the surface", () => {
    const air = hookRayHit(o, { x: 0, y: 1, z: 0 }, [], flat);
    assert.equal(air.kind, "none");
    assert.equal(hookFireDist(air.d, air.kind), HOOK_MISS_RANGE);
    assert.ok(HOOK_MISS_RANGE < HOOK_RANGE);
    const stone = hookRayHit(o, fwd, [{ kind: "stone", x: 0, y: 0, z: -14, r: 0.8, top: 1.2 }], flat);
    assert.equal(hookFireDist(stone.d, "stone"), stone.d);
    assert.ok(hookFireDist(stone.d, "stone") > HOOK_MISS_RANGE);
  });

  it("a pull onto a roof lifts him onto the landing; a ring pull stays at fire height so he stays dry", () => {
    const pos = { x: 0, y: 1.2, z: 0 };
    for (let i = 0; i < 80 && !hookPullFrame(pos, { x: 0, z: -8, landX: 0, landY: 3.4, landZ: -8, kind: "roof", y0: 1.2 }, 0.05, () => 0); i++);
    assert.ok(Math.abs(pos.z - (-8 + HOOK_LAND_STOP)) < 0.08, `roof z ${pos.z}`);
    assert.ok(pos.y > 3.2, `roof y ${pos.y}`);
    const wet = { x: 0, y: 1.25, z: 0 };
    for (let i = 0; i < 80 && !hookPullFrame(wet, { x: 0, z: -16, landX: 0, landY: 0, landZ: -16, kind: "ring", y0: 1.25 }, 0.05, () => -2); i++);
    assert.ok(wet.y >= 1.25, `ring pull dropped into the water: y=${wet.y}`);
    assert.equal(hookPullStop("ring"), HOOK_RING_STOP);
    assert.ok(Math.abs(wet.z - (-16 + HOOK_RING_STOP)) < 0.08, `ring z ${wet.z}`);
  });

  it("the cylinder helper misses when the ray goes over a short rock", () => {
    const d = rayHitCyl({ x: 0, y: 2.5, z: 0 }, { x: 0, y: 0, z: -1 }, 0, -8, 0.8, 0, 1.2, 22);
    assert.equal(d, null);
  });
});

describe("the hook shares the bow's aim camera, and the bow is unchanged", () => {
  it("aiming() is true when the hook is out, without a sling pull; the bow still needs a draw", () => {
    const a = read("src/game/world3d/aimReticle.tsx");
    assert.match(a, /live\.holding === "bow" \|\| live\.holding === "sling"/);
    assert.match(a, /live\.slingPull > 0\.02/);
    assert.match(a, /live\.holding === "hook"/);
    assert.match(a, /!live\.hook/);
  });

  it("the rooted stick / look still go through turnAim, and the hook uses the same aim cam offsets", () => {
    const wc = read("src/game/world3d/WorldCanvas.tsx");
    assert.match(wc, /const bowRoot = !freeze && aiming\(\)/);
    assert.match(wc, /turnAim\(live\.yaw, live\.aimPitch/);
    assert.match(wc, /aimCamOffset\(live\.aimAirU\)/);
    const t = turnAim(0, 0, { steer: 1, throttle: 0, lookX: 0, lookY: 0, dt: 0.1 });
    assert.ok(t.yaw > 0);
    assert.ok(AIM_CAM_AIR.right > AIM_CAM_GROUND.right);
  });

  it("the aerial slow-mo still starts only from a drawn bow string, not from the hook", () => {
    const t = read("src/game/world3d/timeScaleLoop.ts");
    assert.match(t, /aiming: live\.slingPull > 0\.02/);
    assert.match(t, /bow: live\.holding === "bow"/);
    assert.doesNotMatch(t, /holding === "hook"/);
  });

  it("fire still comes from fireHook on a hook swing, not from stepBowButton", () => {
    const wc = read("src/game/world3d/WorldCanvas.tsx");
    assert.match(wc, /live\.holding === "hook" && wantSwing && !live\.mounted && !live\.swim\) fireHook\(\)/);
    assert.match(wc, /stepBowButton\(bowBtn/);
    assert.match(wc, /\(live\.holding === "bow" && \(g\.hasBow \|\| bowGear\(\)\)\) \|\| \(live\.holding === "sling" && g\.hasSling\)/);
  });

  it("Run 424: the grapple shows only its laser; the four-line crosshair stays for the bow and sling", () => {
    const x = read("src/game/components/BowCrosshair.tsx");
    assert.match(x, /aiming\(\) && live\.holding !== "hook"/);
    assert.match(x, /#ff6a4a/);
  });

  it("Run 424: the aim camera rises high behind the hero and follows the laser end", () => {
    const g = read("src/game/grappleAim.ts");
    assert.match(g, /GRAPPLE_CAM_BACK = 12/);
    assert.match(g, /GRAPPLE_CAM_UP = 10/);
    const h = read("src/game/world3d/hookshot.tsx");
    assert.match(h, /grappleCamPose/);
    assert.match(h, /camera\.lookAt\(c\.look\)/);
  });
});

describe("wiring: tags, colours, Reed Crypt, Far Tower", () => {
  it("the laser is green or gray (never the old always-red beam)", () => {
    const h = read("src/game/world3d/hookshot.tsx");
    assert.match(h, /hookLineColor/);
    assert.match(h, /GRAPPLE_GREEN/);
    assert.match(h, /GRAPPLE_GRAY/);
    assert.doesNotMatch(h, /color="#ff1a1a"/);
    assert.doesNotMatch(h, /#ffd040/);
    assert.equal(GRAPPLE_GREEN, "#3dcc4a");
    assert.equal(GRAPPLE_GRAY, "#a8aeb6");
    // hook still uses existing throw / wood / block; no theme song
    assert.match(h, /sfx\.throw\(\)/);
    assert.doesNotMatch(h, /playTheme/);
  });

  it("wood props, vines and roofs are tagged with userData.grapple", () => {
    const posts = read("src/game/world3d/hookshot.tsx");
    assert.match(posts, /userData=\{\{ grapple: "wood" \}\}/);
    const roof = read("src/game/world3d/house.tsx");
    assert.match(roof, /userData: \{ grapple: "roof" \}/);
    const vines = read("src/game/world3d/walls.tsx");
    assert.match(vines, /userData=\{\{ grapple: "vine" \}\}/);
    const crates = read("src/game/world3d/breakables.tsx");
    assert.match(crates, /grapple: "wood"/);
  });

  it("Reed Crypt and Hook Crossing still register gold rings, and a ring pull still stops 0.95 m short", () => {
    const room = read("src/game/world3d/hookRoom.tsx");
    const cross = read("src/game/world3d/hookCrossing.tsx");
    assert.match(room, /setTempleHooks\("hookRoom"/);
    assert.match(cross, /setTempleHooks\("hookCrossing"/);
    assert.equal(HOOK_RING_STOP, 0.95);
    const src = read("src/game/world3d/hookshot.tsx");
    assert.match(src, /kind: "ring"/);
    assert.match(src, /hookPullFrame/);
  });

  it("a Field ring (Far Tower) still pops onHit and does not pull", () => {
    const h = read("src/game/world3d/hookshot.tsx");
    assert.match(h, /export function setFieldRing/);
    assert.match(h, /fr\.onHit\(\)/);
    assert.match(h, /h\.phase = "back"/);
  });

  it("aiming the hook does not put it away after a few seconds", () => {
    const s = read("src/game/world3d/itemStow.ts");
    assert.match(s, /hold === "hook" && !live\.itemsAway/);
  });
});
