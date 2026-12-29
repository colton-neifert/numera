import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import {
  lockFrame, lockPoints, projectLock, createLockCamera, updateLockCamera,
  resetLockCamera, usesLockCamera, lockWeight, blendLockLook, lockStrafeRight,
  lockLineFree, limitLockEye,
} from "../src/game/world3d/lockCamera.ts";
import { lockKeepsNormalCam } from "../src/game/lockAim.ts";

const screens = { wide: 21 / 9, desktop: 16 / 9, laptop: 1366 / 768, tablet: 4 / 3, phone: 390 / 844, phoneLandscape: 844 / 390 };
const targets = [
  { height: 0.45, radius: 0.35 },
  { height: 1.8, radius: 0.55 },
  { height: 3.5, radius: 0.9 },
  { height: 6, radius: 2.5 },
];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const wc = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");

describe("NUM-176 lock-on camera framing", () => {
  it("keeps the hero and targets in frame across distances, heights, slopes and screens", () => {
    let count = 0;
    for (const [screen, aspect] of Object.entries(screens)) {
      for (const t of targets) {
        for (const slope of [-0.3, 0, 0.3]) {
          for (const air of [0, 3]) {
            for (const d of [0, 0.5, 1, 1.5, 2, 3, 5, 8, 12, 18, 22, 32]) {
              const angle = (count % 7) * 0.91;
              const hero = { x: 12, y: 4, z: -8 };
              const dir = { x: Math.sin(angle), z: Math.cos(angle) };
              const input = {
                hero,
                target: { x: hero.x + dir.x * d, y: hero.y + slope * d + air, z: hero.z + dir.z * d },
                targetHeight: t.height, targetRadius: t.radius, aspect,
                fallback: dir,
              };
              const f = lockFrame(input);
              const pts = lockPoints(input, f.dir);
              const label = JSON.stringify({ screen, t, slope, air, d, eye: f.eye });
              for (const p of [...pts.hero, ...pts.target]) {
                const q = projectLock(f.eye, f.look, p, aspect);
                assert.ok(q.z > 0 && Math.abs(q.x) <= 0.85 && Math.abs(q.y) <= 0.85, label + " " + JSON.stringify(q));
              }
              const behind = (hero.x - f.eye.x) * f.dir.x + (hero.z - f.eye.z) * f.dir.z;
              assert.ok(behind > 0, "camera must be behind hero: " + label);
              assert.ok(f.eye.y > hero.y + 1.8, "camera must be above hero: " + label);
              count++;
            }
          }
        }
      }
    }
    assert.equal(count, Object.keys(screens).length * targets.length * 3 * 2 * 12);
  });

  it("rises and moves back as the target gets farther away", () => {
    for (const aspect of Object.values(screens)) {
      const at = (d) => lockFrame({ hero: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -d }, targetHeight: 1.8, targetRadius: 0.5, aspect });
      let prev = at(3);
      assert.ok(prev.height < 3.5, "near camera is only a little above the hero");
      for (const d of [5, 8, 12, 18, 22, 32]) {
        const f = at(d);
        assert.ok(f.back > prev.back, `back grows at ${d}`);
        assert.ok(f.height > prev.height, `height grows at ${d}`);
        prev = f;
      }
    }
  });

  it("shifts beside the hero at close range without losing the enemy", () => {
    for (const aspect of [21 / 9, 16 / 9, 4 / 3, 390 / 844]) {
      for (const d of [1, 1.3, 1.6, 2, 3]) {
        const input = { hero: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -d }, targetHeight: 1.8, targetRadius: 0.55, aspect };
        const f = lockFrame(input);
        assert.ok(f.side > 0.5, "camera is offset to one side");
        const c = { x: 0, y: 0.9, z: -d };
        const t = (0 - f.eye.z) / (c.z - f.eye.z);
        const x = f.eye.x + (c.x - f.eye.x) * t;
        const y = f.eye.y + (c.y - f.eye.y) * t;
        // Upper body remains visible on narrow screens even when the centre is partly covered.
        const upper = { x: 0, y: 1.7, z: -d };
        const yUpper = f.eye.y + (upper.y - f.eye.y) * t;
        const visible = Math.abs(x) >= 0.45 || y >= 1.8 || y <= 0 || yUpper >= 1.8;
        assert.ok(visible, JSON.stringify({ aspect, d, x, y, yUpper }));
        if (aspect >= 1) assert.ok(Math.abs(x) >= 0.45 || y >= 1.8 || y <= 0, JSON.stringify({ aspect, d, x, y }));
      }
    }
  });

  it("changes continuously as distance and height change", () => {
    for (const aspect of Object.values(screens)) {
      for (const slope of [-0.25, 0, 0.2]) {
        let prev = null;
        for (let n = 0; n <= 640; n++) {
          const d = n * 0.05;
          const f = lockFrame({ hero: { x: 0, y: 0, z: 0 }, target: { x: 0, y: slope * d, z: -d }, targetHeight: 1.8, targetRadius: 0.55, aspect });
          if (prev) {
            assert.ok(dist(f.eye, prev.eye) < 0.4, JSON.stringify({ aspect, slope, d, step: dist(f.eye, prev.eye) }));
            const a = { x: (f.look.x - f.eye.x) / 10, y: (f.look.y - f.eye.y) / 10, z: (f.look.z - f.eye.z) / 10 };
            const b = { x: (prev.look.x - prev.eye.x) / 10, y: (prev.look.y - prev.eye.y) / 10, z: (prev.look.z - prev.eye.z) / 10 };
            assert.ok(dist(a, b) < 0.08, "look direction jumped at " + d);
          }
          prev = f;
        }
      }
    }
  });
});

function rig() {
  const c = createLockCamera();
  const hero = { x: 0, y: 0, z: 0 };
  let cam = { x: 0, y: 2.4, z: 5 };
  const step = (target, extra = {}) => {
    const desired = { x: hero.x, y: hero.y + 2.4, z: hero.z + 5 };
    const on = updateLockCamera(c, {
      dt: 1 / 60, world: "meadow", hero, target, desired, fallbackAngle: Math.PI,
      lens: { aspect: 16 / 9, fov: 50 }, ...extra,
    });
    return { on, desired };
  };
  return { c, hero, step, get cam() { return cam; }, set cam(v) { cam = v; } };
}
const enemy = (id, x, z, y = 0) => ({ id, pos: { x, y, z }, height: 1.8, radius: 0.5 });

describe("NUM-176 transitions and preserved cameras", () => {
  it("eases in, switches targets smoothly and eases out", () => {
    const r = rig();
    const a = enemy("a", 0, -4);
    const b = enemy("b", 12, 5, 2);
    r.step(a);
    assert.ok(lockWeight(r.c.track) > 0 && lockWeight(r.c.track) < 0.1);
    let prev = null;
    for (let i = 0; i < 60; i++) prev = r.step(a).desired;
    assert.equal(lockWeight(r.c.track), 1);

    for (let i = 0; i < 120; i++) {
      const { desired } = r.step(b);
      assert.ok(dist(desired, prev) < 0.8, "target switch jumped: " + dist(desired, prev));
      // Stays away from the hero while turning around him.
      assert.ok(Math.hypot(desired.x, desired.z) > 4);
      prev = desired;
    }
    assert.ok(Math.abs(r.c.track.angle - Math.atan2(12, 5)) < 0.01);

    let lastW = 1;
    r.step(null);
    assert.ok(lockWeight(r.c.track) > 0.9 && lockWeight(r.c.track) < 1);
    for (let i = 0; i < 60; i++) {
      const out = r.step(null);
      const w = lockWeight(r.c.track);
      assert.ok(w <= lastW);
      lastW = w;
      if (!out.on) assert.deepEqual(out.desired, { x: 0, y: 2.4, z: 5 });
    }
    assert.equal(lastW, 0);
  });

  it("follows changing distance without jumps and holds direction when bodies overlap", () => {
    const r = rig();
    for (let i = 0; i < 40; i++) r.step(enemy("a", 0, -1));
    let prev = r.step(enemy("a", 0, -1)).desired;
    for (let i = 0; i <= 240; i++) {
      const d = 1 + 21 * (i / 240);
      const cur = r.step(enemy("a", 0, -d)).desired;
      assert.ok(dist(cur, prev) < 0.2);
      prev = cur;
    }
    const angle = r.c.track.angle;
    const out = r.step(enemy("a", 0, 0));
    assert.equal(r.c.track.angle, angle);
    assert.ok(Object.values(out.desired).every(Number.isFinite));
  });

  it("leaves focus lock and the Giant Frog and Brinecoil cameras unchanged", () => {
    const lock = { id: "e1", kind: "foe" };
    assert.equal(usesLockCamera({ lock }), true);
    assert.equal(usesLockCamera({ lock: null }), false);
    assert.equal(usesLockCamera({ lock: { id: "focus", kind: "focus" } }), false);
    assert.equal(usesLockCamera({ lock, house: "inn" }), false);
    assert.equal(usesLockCamera({ lock, zipping: true }), false);
    assert.equal(usesLockCamera({ lock, marsh: true, bossTitle: "Giant Frog" }), false);
    assert.equal(usesLockCamera({ lock: { id: "warden", kind: "boss" }, marsh: true, frog: true }), false);
    assert.equal(usesLockCamera({ lock, marsh: true, bossTitle: "Brinecoil, the Tide Serpent" }), false);
    assert.equal(usesLockCamera({ lock, marsh: true, brine: true }), false);

    const r = rig();
    const desired = { x: 3, y: 2, z: 7 };
    const on = updateLockCamera(r.c, {
      dt: 1 / 60, world: "meadow", hero: r.hero,
      target: usesLockCamera({ lock: { id: "focus", kind: "focus" } }) ? enemy("focus", 0, -3) : null,
      desired, fallbackAngle: 0, lens: { aspect: 1.6 }, reset: true,
    });
    assert.equal(on, false);
    assert.deepEqual(desired, { x: 3, y: 2, z: 7 });

    for (let i = 0; i < 40; i++) r.step(enemy("a", 0, -4));
    const released = r.step(null, { reset: true });
    assert.equal(released.on, false);
    assert.equal(r.c.track.weight, 0);
    assert.deepEqual(released.desired, { x: 0, y: 2.4, z: 5 });

    assert.match(wc, /const lockOn = Boolean\(live\.lock && live\.lock\.kind !== "focus" && !live\.house && !live\.zipping\)/);
    assert.match(wc, /reset: lk\?\.kind === "focus"/);
    assert.match(wc, /brineCamDesired\(desired, dt\)/);
    assert.match(wc, /brineCamFinal\(camera\.position\)/);
    assert.match(wc, /camera\.lookAt\(\(live\.x \+ live\.lock\.x\) \* 0\.5, live\.y \+ 1\.12, \(live\.z \+ live\.lock\.z\) \* 0\.5\)/);
  });

  it("respects indoor limits and finds a detour around walls", () => {
    const r = rig();
    let out;
    for (let i = 0; i < 60; i++) out = r.step(enemy("a", 0, -18, 2), { maxY: 3.8, maxDist: 6.6 });
    assert.ok(out.desired.y <= 3.8 + 1e-9);
    assert.ok(Math.hypot(out.desired.x, out.desired.z) <= 6.6 + 1e-9);
    assert.deepEqual(limitLockEye({ x: 0, y: 0, z: 0 }, { x: 0, y: 8, z: 10 }, 3, 5), { x: 0, y: 3, z: 5 });

    const wall = (p) => p.z > 2 && p.x > -1.5;
    const free = lockLineFree({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 6 }, wall);
    assert.ok(free > 0 && free < 1 / 3);
    const w = rig();
    for (let i = 0; i < 90; i++) out = w.step(enemy("a", 0, -4), { blocked: wall });
    assert.ok(Math.abs(w.c.detour) > 0.1, "camera turns away from the wall");
    resetLockCamera(w.c);
    assert.equal(w.c.track.weight, 0);
  });

  it("keeps sidesteps aligned with the screen and preserves bow aiming", () => {
    for (let n = 0; n < 16; n++) {
      const yaw = n * Math.PI / 8;
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const right = lockStrafeRight(fx, fz, yaw);
      assert.ok(Math.abs(right.x - Math.cos(yaw)) < 1e-9);
      assert.ok(Math.abs(right.z + Math.sin(yaw)) < 1e-9);
    }
    const eye = { x: 2, y: 3, z: 6 }, look = { x: 0, y: 1, z: -4 };
    const right = lockStrafeRight(look.x - eye.x, look.z - eye.z, 0);
    const a = projectLock(eye, look, { x: 0, y: 1, z: 0 }, 1.6);
    const b = projectLock(eye, look, { x: right.x, y: 1, z: right.z }, 1.6);
    assert.ok(b.x > a.x, "right sidestep moves right on screen");
    assert.match(wc, /lockStrafeRight\(live\.camFx, live\.camFz, live\.yaw\)/);
    assert.equal(lockKeepsNormalCam({ locked: true, lockKind: "foe" }), true);
    assert.equal(lockKeepsNormalCam({ locked: true, lockKind: "focus" }), false);
    assert.match(wc, /\} else if \(aiming\(\)\) \{\s*\/\/ Run 341 BOW_AIM_PLAY/);
    assert.match(wc, /camera\.lookAt\(aimLook\)/);

    const mid = blendLockLook({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: 1 }, 0.5);
    assert.ok(Object.values(mid).every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(mid.x, mid.y, mid.z) - 10) < 1e-6);
  });
});

describe("NUM-176 touching targets", () => {
  it("shows more of a very close enemy on wide and portrait screens", () => {
    for (const aspect of Object.values(screens)) {
      for (const d of [0, 0.3, 0.6, 0.8, 1]) {
        const input = { hero: { x: 0, y: 0, z: 0 }, target: { x: 0, y: 0, z: -d }, targetHeight: 1.9, targetRadius: 0.55, aspect };
        const f = lockFrame(input);
        const later = lockFrame({ ...input, target: { x: 0, y: 0, z: -2.5 } });
        assert.ok(f.height > later.height + 0.4, JSON.stringify({ aspect, d, f, later }));
        assert.ok(f.side > later.side, JSON.stringify({ aspect, d }));
        // Rays to the side of the enemy closest to the camera's offset, and to its upper body.
        let visible = 0, total = 0;
        for (let iy = 0; iy < 7; iy++) {
          for (let ix = 0; ix < 7; ix++) {
            const p = { x: (ix / 6 * 2 - 1) * 0.55, y: 0.15 + iy / 6 * 1.7, z: -d };
            total++;
            let hidden = false;
            for (let n = 1; n < 160; n++) {
              const u = n / 160;
              const x = f.eye.x + (p.x - f.eye.x) * u;
              const y = f.eye.y + (p.y - f.eye.y) * u;
              const z = f.eye.z + (p.z - f.eye.z) * u;
              if (y >= 0 && y <= 1.8 && Math.hypot(x, z) < 0.38) { hidden = true; break; }
            }
            if (!hidden) visible++;
          }
        }
        if (d >= 0.6) assert.ok(visible / total >= 0.6, JSON.stringify({ aspect, d, visible, total }));
        const pts = lockPoints(input, f.dir);
        for (const p of [...pts.hero, ...pts.target]) {
          const q = projectLock(f.eye, f.look, p, aspect);
          assert.ok(q.z > 0 && Math.abs(q.x) <= 0.85 && Math.abs(q.y) <= 0.85);
        }
      }
    }
  });

  it("eases up and back down as an enemy closes in and moves away, including under a ceiling", () => {
    for (const aspect of [16 / 9, 390 / 844]) {
      for (const indoor of [false, true]) {
        const r = rig();
        const extra = { lens: { aspect, fov: 50 }, ...(indoor ? { maxY: 2.8, maxDist: 4.8 } : {}) };
        for (let n = 0; n < 90; n++) r.step(enemy("a", 0, -3), extra);
        let prev = r.step(enemy("a", 0, -3), extra).desired;
        for (let n = 0; n <= 240; n++) {
          // Approach across the hero and step away again, with noisy small movements at the centre.
          const u = n <= 120 ? n / 120 : (240 - n) / 120;
          const z = -3 + 3 * u;
          const x = n > 110 && n < 130 ? (n % 2 ? 0.08 : -0.08) : 0;
          const cur = r.step(enemy("a", x, z), extra).desired;
          assert.ok(Object.values(cur).every(Number.isFinite));
          assert.ok(dist(cur, prev) < 0.2, JSON.stringify({ aspect, indoor, n, step: dist(cur, prev) }));
          if (indoor) {
            assert.ok(cur.y <= 2.8 + 1e-8);
            assert.ok(Math.hypot(cur.x, cur.z) <= 4.8 + 1e-8);
          }
          prev = cur;
        }
      }
    }
  });
});
