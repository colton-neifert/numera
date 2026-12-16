// Run 341 BOW_AIM_PLAY: tap-tap / hold-release bow button, rooted aim turning, camera ray, arrow arc, air camera, crosshair.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import {
  BOW_TAP_S, BOW_NOCK_MAX_S, BOW_MIN_PULL, ARROW_GRAV, ARROW_LIFE,
  freshBowButton, stepBowButton, stepDraw, aimStickCurve, turnAim, aimDirection, castAimRay,
  arrowSpeed, launchVelocity, airBlend, aimCamOffset, AIM_CAM_AIR, AIM_CAM_GROUND, AIM_PITCH_MAX, AIM_PITCH_MIN,
  crosshairGap, CROSSHAIR_GAP_LOOSE, CROSSHAIR_GAP_TIGHT,
  FOE_AIM_BODY, FOE_AIM_HEIGHT, FOE_AIM_RADIUS,
} from "../src/game/bowAim.ts";

const FR = 1 / 60;
/** Drive the button: `script` is a list of [seconds, held]; returns every frame's output. */
function play(script, s = freshBowButton(), ok = true) {
  const outs = [];
  let was = false;
  for (const [secs, held] of script) {
    for (let t = 0; t < secs - 1e-9; t += FR) {
      const press = held && !was;
      outs.push(stepBowButton(s, { held, press, dt: FR, ok }));
      was = held;
    }
  }
  return outs;
}
const fires = (o) => o.filter((x) => x.fire).length;

describe("bow button", () => {
  it("a quick tap pulls the bow out and does NOT fire", () => {
    const s = freshBowButton();
    const o = play([[0.1, true], [0.5, false]], s);
    assert.equal(fires(o), 0);
    assert.equal(s.mode, "nocked");
    assert.ok(o[o.length - 1].nocked && o[o.length - 1].draw);
  });
  it("tapping again fires, once", () => {
    const s = freshBowButton();
    const o = play([[0.1, true], [0.6, false], [0.1, true], [0.4, false]], s);
    assert.equal(fires(o), 1);
    assert.equal(s.mode, "idle");
    assert.ok(!o[o.length - 1].draw);
  });
  it("the second tap works even if it is faster than one frame (press edge only)", () => {
    const s = freshBowButton();
    play([[0.1, true], [0.4, false]], s);
    const out = stepBowButton(s, { held: false, press: true, dt: FR, ok: true });
    assert.ok(out.fire);
  });
  it("hold draws the string and release fires", () => {
    const s = freshBowButton();
    const o = play([[0.9, true], [0.3, false]], s);
    assert.equal(fires(o), 1);
    // The string drew the whole time it was held, and nothing fired before the release.
    const held = o.slice(0, Math.round(0.9 / FR));
    assert.ok(held.every((x) => x.draw && !x.fire));
    assert.equal(s.mode, "idle");
  });
  it("a press just past the tap time counts as a hold", () => {
    const s = freshBowButton();
    const o = play([[BOW_TAP_S + 0.1, true], [0.2, false]], s);
    assert.equal(fires(o), 1);
  });
  it("holding through the second tap does not draw again until it is let go", () => {
    const s = freshBowButton();
    const o = play([[0.1, true], [0.4, false], [0.5, true]], s);
    assert.equal(fires(o), 1);
    assert.equal(s.mode, "latch");
    const after = play([[0.3, true]], s);
    assert.ok(after.every((x) => !x.draw && !x.fire));
    play([[0.1, false]], s);
    assert.equal(s.mode, "idle");
  });
  it("a nocked bow goes slack after a while", () => {
    const s = freshBowButton();
    const o = play([[0.1, true], [BOW_NOCK_MAX_S + 1, false]], s);
    assert.equal(fires(o), 0);
    assert.ok(o.some((x) => x.slack));
    assert.equal(s.mode, "idle");
  });
  it("blocked or stowed: nothing draws or fires, a held button waits", () => {
    const s = freshBowButton();
    const o = play([[0.5, true]], s, false);
    assert.ok(o.every((x) => !x.draw && !x.fire && !x.nocked));
    assert.equal(s.mode, "latch");
  });
  it("draw runs 0 -> 1 in under half a second and never leaves 0..1", () => {
    let p = 0;
    let n = 0;
    while (p < 1 && n < 200) {
      p = stepDraw(p, FR, true);
      n++;
    }
    assert.ok(n * FR < 0.5);
    assert.equal(stepDraw(1, FR, true), 1);
    assert.equal(stepDraw(0.7, FR, false), 0);
    assert.equal(stepDraw(NaN, FR, true) > 0, true);
  });
});

describe("turning the aim (rooted)", () => {
  it("stick left turns the aim left (yaw up), right turns it right", () => {
    assert.ok(turnAim(0, 0, { steer: 1, throttle: 0, lookX: 0, lookY: 0, dt: FR }).yaw > 0);
    assert.ok(turnAim(0, 0, { steer: -1, throttle: 0, lookX: 0, lookY: 0, dt: FR }).yaw < 0);
  });
  it("stick up tilts the aim up, down tilts it down, and the tilt is clamped", () => {
    assert.ok(turnAim(0, 0, { steer: 0, throttle: 1, lookX: 0, lookY: 0, dt: FR }).pitch > 0);
    assert.ok(turnAim(0, 0, { steer: 0, throttle: -1, lookX: 0, lookY: 0, dt: FR }).pitch < 0);
    let p = 0;
    for (let i = 0; i < 600; i++) p = turnAim(0, p, { steer: 0, throttle: 1, lookX: 0, lookY: 0, dt: FR }).pitch;
    assert.equal(p, AIM_PITCH_MAX);
    for (let i = 0; i < 1200; i++) p = turnAim(0, p, { steer: 0, throttle: -1, lookX: 0, lookY: 0, dt: FR }).pitch;
    assert.equal(p, AIM_PITCH_MIN);
  });
  it("a finger drag turns the aim too (drag right = turn right, drag down = look down)", () => {
    assert.ok(turnAim(0, 0, { steer: 0, throttle: 0, lookX: -0.2, lookY: 0, dt: FR }).yaw < 0);
    assert.ok(turnAim(0, 0, { steer: 0, throttle: 0, lookX: 0, lookY: 0.2, dt: FR }).pitch < 0);
  });
  it("a tiny stick wobble does nothing; the curve is fine near the centre and quick at the edge", () => {
    assert.equal(aimStickCurve(0.05), 0);
    assert.ok(aimStickCurve(0.4) < 0.4 * 0.7);
    assert.equal(aimStickCurve(1), 1);
    assert.equal(aimStickCurve(-1), -1);
    assert.equal(aimStickCurve(NaN), 0);
  });
  it("aim direction is a unit vector, forward at yaw 0, up when tilted up", () => {
    const d = aimDirection(0, 0);
    assert.ok(Math.abs(d.z + 1) < 1e-9 && Math.abs(d.x) < 1e-9 && Math.abs(d.y) < 1e-9);
    const u = aimDirection(0.7, 0.5);
    assert.ok(Math.abs(Math.hypot(u.x, u.y, u.z) - 1) < 1e-9);
    assert.ok(u.y > 0.4);
    assert.ok(aimDirection(Math.PI / 2, 0).x < -0.99);
  });
});

describe("ray and arrow arc", () => {
  const flat = { ground: () => 0, foe: () => false, solid: () => false };
  it("a level ray over flat ground never hits; a downward ray lands on the ground at the right spot", () => {
    assert.equal(castAimRay({ x: 0, y: 1.6, z: 0 }, aimDirection(0, 0), flat, 60).kind, "none");
    const d = aimDirection(0, -0.3);
    const h = castAimRay({ x: 0, y: 1.6, z: 0 }, d, flat, 60);
    assert.equal(h.kind, "ground");
    assert.ok(Math.abs(h.y) < 0.12);
    assert.ok(Math.abs(h.z - -(1.6 - 0.05) / Math.tan(0.3)) < 0.3, `z ${h.z}`);
  });
  it("finds a foe and a wall on the ray and skips what is behind the camera start", () => {
    const foe = { ...flat, foe: (x, y, z) => Math.hypot(x - 0, z - -12) < 0.8 && y < 2 };
    const h = castAimRay({ x: 0, y: 1.2, z: 0 }, aimDirection(0, 0), foe, 60);
    assert.equal(h.kind, "foe");
    assert.ok(Math.abs(h.z + 12) < 1.2);
    const wall = { ...flat, solid: (x, z) => z < -20 };
    assert.equal(castAimRay({ x: 0, y: 1.2, z: 0 }, aimDirection(0, 0), wall, 60).kind, "wall");
    const near = { ...flat, foe: (x, y, z) => Math.hypot(x, z) < 1.0 };
    assert.equal(castAimRay({ x: 0, y: 1.2, z: 0 }, aimDirection(0, 0), near, 60, 1.4).kind, "none");
  });
  it("a downward ray reports the foe at body height, not the top of the detection box", () => {
    const foe = {
      ground: () => 0,
      solid: () => false,
      foe: (x, y, z) => Math.hypot(x, z - -15) < 0.9 && y < FOE_AIM_HEIGHT && y > -0.15,
    };
    // Camera 10 m up, looking down the ray so it first enters the 2 m box roof, then the body.
    const o = { x: 0, y: 10, z: 0 };
    const dir = { x: 0, y: (FOE_AIM_BODY - 10) / Math.hypot(15, 10 - FOE_AIM_BODY), z: -15 / Math.hypot(15, 10 - FOE_AIM_BODY) };
    const n = Math.hypot(dir.x, dir.y, dir.z) || 1;
    dir.x /= n; dir.y /= n; dir.z /= n;
    const h = castAimRay(o, dir, foe, 60, 1.2);
    assert.equal(h.kind, "foe");
    assert.ok(Math.abs(h.y - FOE_AIM_BODY) < 0.2, `y ${h.y}`);
    assert.ok(Math.abs(h.z + 15) < 0.8, `z ${h.z}`);
  });
  it("a foe just behind a blade of grass still counts as a foe, so the arrow can clear the turf", () => {
    const env = {
      ground: (x, z) => (z < -10 && z > -11 ? 0.2 : 0),
      solid: () => false,
      foe: (x, y, z) => Math.hypot(x, z - -12) < 0.9 && y < FOE_AIM_HEIGHT && y > -0.15,
    };
    // Down from 8 m so the ray skims the bump at z ~ -10.5 before the foe at -12.
    const o = { x: 0, y: 8, z: 0 };
    const dir = { x: 0, y: (0.7 - 8) / Math.hypot(12, 7.3), z: -12 / Math.hypot(12, 7.3) };
    const n = Math.hypot(dir.x, dir.y, dir.z) || 1;
    dir.x /= n; dir.y /= n; dir.z /= n;
    const h = castAimRay(o, dir, env, 60, 1.2);
    assert.equal(h.kind, "foe");
    assert.ok(Math.abs(h.y - FOE_AIM_BODY) < 0.25, `y ${h.y}`);
    assert.ok(Math.abs(h.z + 12) < 1.0, `z ${h.z}`);
  });
  it("hills in the way stop the ray", () => {
    const hill = { ...flat, ground: (x, z) => (z < -15 ? 6 : 0) };
    const h = castAimRay({ x: 0, y: 1.6, z: 0 }, aimDirection(0, 0), hill, 60);
    assert.equal(h.kind, "ground");
    assert.ok(h.z < -14 && h.z > -17);
  });
  it("the arrow arc passes through the target point (gravity 4.2) for near, far, high and low shots", () => {
    const from = { x: 3, y: 5, z: -2 };
    for (const to of [{ x: 3, y: 5, z: -22 }, { x: -12, y: 1, z: -30 }, { x: 8, y: 12, z: -10 }, { x: 3, y: -20, z: -4 }, { x: 40, y: 3, z: 0 }]) {
      for (const pull of [0.2, 0.6, 1]) {
        const sp = arrowSpeed(pull);
        const v = launchVelocity(from, to, sp);
        // Fly it like WorldCanvas does and take the closest approach to the (possibly pulled in) target.
        const dist = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
        const k = Math.min(1, v.reach / dist);
        const goal = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k };
        let x = from.x, y = from.y, z = from.z, vy = v.vy, best = 1e9;
        for (let t = 0; t < ARROW_LIFE; t += 0.002) {
          x += v.vx * 0.002; y += vy * 0.002; z += v.vz * 0.002; vy -= ARROW_GRAV * 0.002;
          best = Math.min(best, Math.hypot(x - goal.x, y - goal.y, z - goal.z));
        }
        assert.ok(best < 0.35, `miss ${best.toFixed(2)} to ${JSON.stringify(to)} pull ${pull}`);
      }
    }
  });
  it("a straight-ahead target needs a lift, and a far target is pulled in to what the arrow can reach", () => {
    const v = launchVelocity({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -30 }, arrowSpeed(1));
    assert.ok(v.vy > 0.5);
    const far = launchVelocity({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -900 }, arrowSpeed(0.5));
    assert.ok(far.reach <= arrowSpeed(0.5) * ARROW_LIFE);
  });
  it("arrow speed keeps the old range (14..30) and an eager tap still flies", () => {
    assert.equal(arrowSpeed(1), 30);
    assert.equal(arrowSpeed(0), 14 + BOW_MIN_PULL * 16);
    assert.equal(arrowSpeed(NaN), 14 + BOW_MIN_PULL * 16);
    assert.deepEqual(launchVelocity({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 20).reach, 0);
  });
});

describe("air camera", () => {
  it("blends in quickly when airborne and back out smoothly", () => {
    let u = 0;
    for (let i = 0; i < 30; i++) u = airBlend(u, true, FR);
    assert.ok(u > 0.7 && u < 1);
    for (let i = 0; i < 120; i++) u = airBlend(u, true, FR);
    assert.equal(u, 1);
    let prev = u;
    for (let i = 0; i < 200; i++) {
      u = airBlend(u, false, FR);
      assert.ok(u <= prev);
      prev = u;
    }
    assert.equal(u, 0);
  });
  it("the air view sits further right, back and up than the ground view, and the offsets interpolate", () => {
    // So the head leaves the left of the frame and the bow is not huge, while still showing the bow and sight line.
    assert.ok(AIM_CAM_AIR.back > AIM_CAM_GROUND.back);
    assert.ok(AIM_CAM_AIR.right > AIM_CAM_GROUND.right);
    assert.ok(AIM_CAM_AIR.up > AIM_CAM_GROUND.up);
    assert.deepEqual(aimCamOffset(0), AIM_CAM_GROUND);
    assert.deepEqual(aimCamOffset(1), AIM_CAM_AIR);
    const m = aimCamOffset(0.5);
    assert.ok(m.back > AIM_CAM_GROUND.back && m.back < AIM_CAM_AIR.back);
    assert.ok(m.right > AIM_CAM_GROUND.right && m.right < AIM_CAM_AIR.right);
    assert.deepEqual(aimCamOffset(9), AIM_CAM_AIR);
  });
});


describe("crosshair gap and ammo", () => {
  it("is loose when the bow is out and not drawn, tighter when drawn, and the lines never touch", () => {
    assert.equal(crosshairGap(0), CROSSHAIR_GAP_LOOSE);
    assert.equal(crosshairGap(1), CROSSHAIR_GAP_TIGHT);
    assert.ok(CROSSHAIR_GAP_TIGHT >= 6 && CROSSHAIR_GAP_TIGHT < CROSSHAIR_GAP_LOOSE - 6);
    assert.ok(crosshairGap(0.2) < CROSSHAIR_GAP_LOOSE);
    assert.ok(crosshairGap(0.2) > crosshairGap(0.8));
    // Mid-draw is between the two ends (smoothstep is not linear, but is monotone).
    let prev = CROSSHAIR_GAP_LOOSE;
    for (let i = 1; i <= 20; i++) {
      const g = crosshairGap(i / 20);
      assert.ok(g <= prev + 1e-9, `gap rose at pull ${i / 20}`);
      prev = g;
    }
    assert.equal(crosshairGap(-1), CROSSHAIR_GAP_LOOSE);
    assert.equal(crosshairGap(9), CROSSHAIR_GAP_TIGHT);
    assert.equal(crosshairGap(NaN), CROSSHAIR_GAP_LOOSE);
  });
});

describe("wiring", () => {
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  it("the drawn bow roots the hero and the stick turns the aim", () => {
    assert.match(wc, /const bowRoot = !freeze && aiming\(\)/);
    assert.match(wc, /turnAim\(live\.yaw, live\.aimPitch/);
    assert.match(wc, /axes = live\.gliding \? \{ steer: 0, throttle: 1 \} : \{ steer: 0, throttle: 0 \}/);
    assert.match(wc, /else if \(!live\.hop && !bowRoot\)/);
  });
  it("arrows leave along the camera ray, not the hero's heading", () => {
    assert.match(wc, /lockLaunchVelocity\(from, to, speed\) : freeAimVelocity\(dir, speed\)/);
    assert.match(wc, /castAimRay\(\s*camera\.position/);
    assert.doesNotMatch(wc, /const aimY = live\.lock \? 0\.18 : 0\.04/);
  });
  it("tap-tap and hold-release both come from stepBowButton", () => {
    assert.match(wc, /stepBowButton\(bowBtn/);
  });
  it("the bow comes out and starts its pull in the same first press", () => {
    const stow = readFileSync("src/game/world3d/itemStow.ts", "utf8");
    assert.match(stow, /hold === "bow" \|\| hold === "sling"\) return \{ wantSwing/);
  });
  it("the crosshair is three thin lines (up, left, right) with no centre mark, shown only while aiming", () => {
    const x = readFileSync("src/game/components/BowCrosshair.tsx", "utf8");
    assert.match(x, /CROSSHAIR_LINES = \["up", "left", "right"\]/);
    assert.match(x, /aiming\(\)/);
    assert.doesNotMatch(x, /borderRadius: "50%"|circleGeometry/);
    const o = readFileSync("src/game/screens/OverworldScreen.tsx", "utf8");
    assert.match(o, /<BowCrosshair \/>/);
  });
  it("the gold sight line is gone; only the four-line crosshair remains, for the bow and the slingshot", () => {
    const r = readFileSync("src/game/world3d/aimReticle.tsx", "utf8");
    assert.doesNotMatch(r, /SIGHT_LEN|placeSight|hideSight|#ffd860/);
    assert.doesNotMatch(wc, /placeSight\(|hideSight\(|<AimReticle/);
    const x = readFileSync("src/game/components/BowCrosshair.tsx", "utf8");
    assert.match(x, /crosshairGap\(live\.slingPull\)/);
    assert.match(x, /g\.arrows/);
    assert.match(x, /g\.seeds/);
    assert.match(x, /data-ammo/);
    assert.match(x, /arrowsAreFire/);
    // The slingshot uses the same aiming() flag, so it gets the same mark (no gold line).
    assert.match(x, /aiming\(\)/);
    const ar = readFileSync("src/game/world3d/aimReticle.tsx", "utf8");
    assert.match(ar, /live\.holding === "bow" \|\| live\.holding === "sling"/);
  });
  it("the bow model is aligned to the aim in the world, and the nock rides back along the bow's own axis", () => {
    const a = readFileSync("src/game/world3d/actors.tsx", "utf8");
    assert.match(a, /aimDirection\(live\.yaw, live\.aimPitch\)/);
    assert.match(a, /const nx = BOW_DEPTH \+ BOW_DRAW_LEN \* pull/);
    assert.match(a, /live\.bowOff\.x = _bowHand\.x - live\.x/);
    const h = readFileSync("src/game/world3d/AuthoredHero.tsx", "utf8");
    // Custom longbow (no torus stave); limbs along Y, string at x = BOW_DEPTH, arrow along local +Y.
    assert.match(h, /longbowStaveGeo\(BOW_HALF, BOW_DEPTH\)/);
    assert.doesNotMatch(h.slice(h.indexOf("function LegacyBow")), /torusGeometry/);
    assert.doesNotMatch(h.slice(h.indexOf("function LegacyBow")), /rotation=\{\[Math\.PI \/ 2, 0, 0\.4\]\}/);
  });
  it("Run 357: longbow is almost hero-height, gripped in the left hand, hidden when put away", () => {
    const rules = readFileSync("src/game/bowAim.ts", "utf8");
    assert.match(rules, /export const BOW_HALF = 0\.58/);
    assert.match(rules, /export const BOW_DEPTH = 0\.2/);
    assert.match(rules, /export const BOW_DRAW_LEN = 0\.52/);
    // ~91% of the 1.4 m hero after the 1.1 root scale: 2 * 0.58 * 1.1 = 1.276 m.
    assert.ok(2 * 0.58 * 1.1 > 1.4 * 0.85 && 2 * 0.58 * 1.1 < 1.4 * 0.95);
    const h = readFileSync("src/game/world3d/AuthoredHero.tsx", "utf8");
    // Bow is a child of the left hand; HeldEquipment (right fist) no longer mounts it.
    const left = h.slice(h.indexOf("side < 0 ?"), h.indexOf("function HeldEquipment"));
    const held = h.slice(h.indexOf("function HeldEquipment"), h.indexOf("function LegacyBow") > 0 ? h.indexOf("function longbowStaveGeo") : h.length);
    assert.match(left, /<LegacyBow /);
    assert.doesNotMatch(held, /<LegacyBow /);
    const a = readFileSync("src/game/world3d/actors.tsx", "utf8");
    // Left arm is the bow arm; right arm uses the mirrored draw keys.
    assert.match(a, /const lax = 0\.85 \+ pull \* 0\.5/);
    assert.match(a, /setArms\(lax, 0\.1, lfz, rax, ray, raz\)/);
    // Never worn on the back: visible only while holding the bow and not stowed.
    assert.match(a, /bow\.current\.visible = Boolean\(hero\) && !riding && !tumbling && !live\.getItem && !stow && hold === "bow"/);
    assert.doesNotMatch(a, /hold === "bow".*sheath|bow.*position=\{\[.*0\.34/);
    // Arrow leaves from the nock on the string, not the grip.
    assert.match(a, /const nx0 = BOW_DEPTH \+ BOW_DRAW_LEN \* pull/);
    assert.match(a, /_bowHand\.set\(nx0, 0, 0\)\.applyMatrix4\(bow\.current\.matrixWorld\)/);
    const hp = readFileSync("src/game/world3d/people/heroProposal.tsx", "utf8");
    assert.match(h, /bowHand: refs\.lHand/);
    assert.match(hp, /name="nhBowMount"/);
    assert.match(hp, /const holdBow = Boolean\(mBow\.current\?\.children\.some/);
    assert.match(hp, /const holdR = holdBow \|\| gripKite \|\| Boolean\(mHand/);
    assert.match(hp, /const aimingBow = live\.holding === "bow" && !live\.itemsAway/);
    assert.match(hp, /!heavy && !live\.bigDaddy && !aimingBow/);
  });
  it("shots start from today's hero position plus the grip offset (nothing trails a falling hero)", () => {
    assert.match(wc, /live\.x \+ live\.bowOff\.x, y: live\.y \+ live\.bowOff\.y/);
  });
  it("QA can reset the bow button, and the air camera is further right than the ground camera in WorldCanvas too", () => {
    assert.match(wc, /resetBow: \(\) =>/);
    assert.match(wc, /bowBtn.mode = "idle"/);
    const rules = readFileSync("src/game/bowAim.ts", "utf8");
    assert.match(rules, /AIM_CAM_AIR = \{ back: 2\.5, right: 0\.95, up: 2\.05 \}/);
  });
  it("island hoppers write into foeTrack so the crosshair can turn red and arrows can find them", () => {
    const f = readFileSync("src/game/world3d/island/regionFoes.tsx", "utf8");
    assert.match(f, /live\.foeTrack\[`hopper-\$\{i\}`\] = \{ x: st\.x, z: st\.z \}/);
    assert.match(f, /delete live\.foeTrack\[`hopper-\$\{i\}`\]/);
    // Arrow hit height matches the aim-ray foe box, so a red mark is a hit that counts.
    assert.match(f, /a\.y < y \+ 3\.4/);
    assert.match(f, /foeHitT\[`hopper-\$\{i\}`\]/);
    // Hit checks run before the far-from-home cull, or a relocated / leashed hopper could not be shot.
    assert.ok(f.indexOf("foeHitT[`hopper-${i}`]") < f.indexOf("if (far > 110) return"));
    const x = readFileSync("src/game/components/BowCrosshair.tsx", "utf8");
    assert.match(x, /aimHit\?\.kind === "foe"/);
    assert.match(x, /#ff6a4a/);
    // The arrow's own substeps also mark hoppers, so a fast shot cannot skip them.
    assert.match(wc, /hitHopper\(a\.x, a\.y, a\.z\)/);
    // The aim ray uses the shared body-height cylinder, not a tall 3.4 m column.
    assert.match(wc, /FOE_AIM_HEIGHT/);
    assert.match(wc, /FOE_AIM_RADIUS/);
    assert.match(wc, /FOE_AIM_LOOKAHEAD \+ FOE_AIM_RADIUS/);
  });
  it("the aerial slow-mo still starts from the same drawn-string flag", () => {
    const t = readFileSync("src/game/world3d/timeScaleLoop.ts", "utf8");
    assert.match(t, /aiming: live\.slingPull > 0\.02/);
  });
});
