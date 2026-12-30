// Free aiming: the landing circle moves only when the player moves it.
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const K = await E.load("world3d/kneeBallInput.ts");
const L = E.L.kneeLive;
const R = E.R;
after(() => E.close());
beforeEach(() => { E.start(); E.join(); E.ball(true); });

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, a + " != " + b);
const spot = (a = L.aim) => ({
  x: E.h.x - Math.sin(a.yaw) * a.dist,
  z: E.h.z - Math.cos(a.yaw) * a.dist,
});
const same = (a, b, eps = 1e-6) => { near(a.x, b.x, eps); near(a.z, b.z, eps); };

function pure(yaw = 0) {
  E.h.x = E.m.field.x; E.h.z = E.m.field.z; E.h.yaw = yaw;
  const s = K.makeKneeControls();
  let view = 0;
  const step = (extra = {}, n = 1) => {
    for (let i = 0; i < n; i++) K.stepKneeControls(s, { steer: 0, throttle: 0, view, actionHeld: true, ...extra }, 1 / 60);
  };
  step({ actionHeld: false });
  step();
  return { s, step, setView(v) { view = v; } };
}
function moveTo(p, target, view = 0) {
  const a = spot(p.s.aimed);
  const dx = target.x - a.x, dz = target.z - a.z;
  const right = Math.cos(view) * dx - Math.sin(view) * dz;
  const forward = -Math.sin(view) * dx - Math.cos(view) * dz;
  p.step({ view, dragX: right / K.KNEE_AIM_DRAG, dragY: forward / K.KNEE_AIM_DRAG });
}

test("starts 7 m in front of the hero and stays still while a teammate runs by", () => {
  for (const yaw of [0, 0.8, Math.PI / 2, 2.5, -2, -Math.PI / 2]) {
    const p = pure(yaw);
    near(p.s.aimed.dist, 7);
    same(spot(), { x: E.h.x - Math.sin(yaw) * 7, z: E.h.z - Math.cos(yaw) * 7 });
  }
  const p = pure(0.6);
  const initial = spot();
  const mate = E.m.players.find((q) => !q.hero && q.team === E.h.team);
  for (let i = 0; i < 120; i++) {
    mate.x = initial.x + (i - 60) / 20;
    mate.z = initial.z;
    p.setView(i / 20);
    p.step();
    same(spot(), initial);
  }
  p.step({ view: 0, aimX: 1 }, 20);
  const moved = spot();
  near(moved.x - initial.x, 3);
  near(moved.z - initial.z, 0);
  p.step({}, 60);
  same(spot(), moved);
  // The hero can move without dragging the circle off its spot, while it remains in reach.
  const saved = { ...p.s.spot };
  E.h.x += 1; E.h.z += 1;
  p.step();
  same(spot(), saved);
});

test("the circle slides past teammates and reaches every side", () => {
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    const p = pure(0);
    for (const q of E.m.players) if (q !== E.h) { q.x = E.h.x; q.z = E.h.z - 4; }
    // Go around the inner circle to the opposite side, then out.
    for (let j = 1; j <= 32; j++) {
      const a = angle * j / 32;
      moveTo(p, { x: E.h.x + Math.sin(a) * 7, z: E.h.z - Math.cos(a) * 7 }, angle);
    }
    const target = { x: E.h.x + Math.sin(angle) * 12, z: E.h.z - Math.cos(angle) * 12 };
    moveTo(p, target, angle);
    same(spot(), target);
  }
  const p = pure(0);
  const mate = E.m.players.find((q) => !q.hero && q.team === E.h.team);
  mate.x = spot().x + 1; mate.z = spot().z;
  const start = spot();
  p.step({ aimX: 1 }, 20);
  same(spot(), { x: start.x + 3, z: start.z });
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const q = pure(0);
    const a = spot();
    q.step({ aimX: x * 0.5, aimY: y * 0.5 }, 30);
    same(spot(), { x: a.x + x * 2.25, z: a.z - y * 2.25 });
  }
});

test("outer and inner limits slide along the edge without sticking", () => {
  for (const limit of [R.THROW_MAX, R.THROW_MIN]) {
    for (const sign of [-1, 1]) {
      const p = pure(0);
      const out = limit === R.THROW_MAX ? 1 : -1;
      p.step({ aimY: out }, 120);
      near(p.s.aimed.dist, limit);
      const before = p.s.aimed.yaw;
      p.step({ aimX: sign, aimY: out }, 30);
      near(p.s.aimed.dist, limit);
      assert.ok(Math.abs(K.wrapAngle(p.s.aimed.yaw - before)) > 0.15);
      p.step({ aimY: sign }, 6);
      const r = p.s.aimed.dist;
      assert.ok(r >= R.THROW_MIN - 1e-8 && r <= R.THROW_MAX + 1e-8);
      // Moving straight back inside leaves the boundary.
      const radial = -out;
      const yaw = p.s.aimed.yaw;
      const dx = -Math.sin(yaw) * radial, dz = -Math.cos(yaw) * radial;
      p.step({ dragX: dx / K.KNEE_AIM_DRAG, dragY: -dz / K.KNEE_AIM_DRAG });
      assert.ok(p.s.aimed.dist > R.THROW_MIN + 0.1 && p.s.aimed.dist < R.THROW_MAX - 0.1);
    }
  }
  const p = pure(0);
  p.step({ dragX: 0, dragY: -20 / K.KNEE_AIM_DRAG });
  near(p.s.aimed.dist, R.THROW_MIN);
  assert.ok(spot().z < E.h.z, "a large drag does not jump across the hero");
});

test("quick tap throws to the starting spot; cancel and release keep their behavior", () => {
  E.h.yaw = 1.2;
  const want = { x: E.h.x - Math.sin(1.2) * 7, z: E.h.z - Math.cos(1.2) * 7 };
  E.key("keydown", "KeyV"); E.key("keyup", "KeyV"); E.tick();
  assert.equal(E.m.ball.mode, "flight");
  same({ x: E.m.ball.landX, z: E.m.ball.landZ }, want);

  E.ball(true);
  const p = pure(0);
  p.step({ cancel: true });
  p.step({ actionHeld: false });
  assert.equal(L.passRequest, null);
  assert.equal(L.aim, null);
  assert.equal(E.S.holderOf(E.m), E.h);
});

test("both teams can put the circle on and just past every opposing hay stack and score", () => {
  for (const team of [0, 1]) {
    for (const angle of [0, -0.8, 0.8, -Math.PI / 2, Math.PI / 2]) {
      for (const beyond of [-0.8, 0, 1.8]) {
        for (const distance of [6, 12, R.THROW_MAX - beyond]) {
          E.start(); E.join(); E.ball(true);
          const f = E.m.field;
          E.h.team = team;
          const st = R.goalStacks(f).find((q) => q.team !== team);
          const g = R.toWorld(f, st.u, st.v);
          const sign = team === 0 ? 1 : -1;
          const dir = R.dirToWorld(f, sign * Math.cos(angle), Math.sin(angle));
          E.h.x = g.x - dir.x * distance;
          E.h.z = g.z - dir.z * distance;
          for (const q of E.m.players) if (q !== E.h) {
            const away = R.toWorld(f, -sign * 5, 16);
            q.x = away.x; q.z = away.z;
          }
          E.h.yaw = 0;
          E.m.resting = false;
          E.m.phase = "play";
          const s = K.makeKneeControls();
          const step = (extra = {}) => K.stepKneeControls(s, { steer: 0, throttle: 0, view: 0.4, actionHeld: true, ...extra }, 1 / 60);
          // Clear other players' positions before aiming.
          step({ actionHeld: false });
          step();
          const target = { x: g.x + dir.x * beyond, z: g.z + dir.z * beyond };
          moveTo({ s, step }, target, 0.4);
          same(spot(), target);
          const arc = K.reuseAimArc();
          assert.ok(arc);
          const kind = K.aimKind(E.m, arc);
          assert.equal(kind, distance + beyond >= R.THROW_MAX - 0.001 ? "goalLimit" : "goal");
          assert.equal(K.aimKind(E.m, E.L.aimArc()), kind);
          const before = E.m.score[team];
          step({ actionHeld: false });
          E.L.applyKneeRequests();
          assert.equal(E.m.ball.mode, "flight");
          let hit = false;
          for (let i = 0; i < 180 && !hit; i++) {
            // Keep the other players out of the way in this unobstructed shot.
            for (const q of E.m.players) if (q !== E.h) {
              const away = R.toWorld(f, -sign * 5, 16);
              q.x = away.x; q.z = away.z;
            }
            E.S.stepMatch(E.m, 1 / 60);
            hit = E.m.stackHit[st.team] === 0 && E.m.score[team] === before + 1;
          }
          assert.ok(hit, JSON.stringify({ team, angle, beyond, distance, score: E.m.score, ball: E.m.ball }));
        }
      }
    }
  }
});

test("keyboard, controller, mouse and touch move in the same camera directions", () => {
  for (const view of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.73, -2.2]) {
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (const device of ["keyboard", "controller", "mouse", "touch"]) {
        E.start(); E.join(); E.ball(true);
        if (device === "controller") {
          E.controller.connected = true;
          E.tick(2);
        }
        E.C.kneeDevices.view = view;
        E.C.kneeDevices.viewSet = true;
        E.h.x = E.m.field.x; E.h.z = E.m.field.z; E.h.yaw = 0.3;
        const c = new globalThis.HTMLCanvasElement();
        const mouse = (type, cx = 300, cy = 300) => E.dispatch(type, { pointerType: "mouse", button: 0, target: c, clientX: cx, clientY: cy });
        if (device === "controller") { E.pad("X", true); }
        else if (device === "mouse") mouse("pointerdown");
        else if (device === "touch") E.T.touchAimStart(1, 300, 300);
        else E.key("keydown", "KeyV");
        E.tick(3);
        assert.ok(L.aim, device + " starts aiming");
        const a = spot();
        const key = x > 0 ? "KeyT" : x < 0 ? "KeyQ" : y > 0 ? "KeyZ" : "KeyC";
        if (device === "keyboard") E.key("keydown", key);
        if (device === "controller") { E.controller.pad.axes[2] = x; E.controller.pad.axes[3] = -y; }
        if (device === "mouse") mouse("pointermove", 300 + x * 50, 300 - y * 50);
        if (device === "touch") E.T.touchAimMove(1, 300 + x * 50, 300 - y * 50);
        E.tick(10);
        assert.ok(L.aim, device + " remains aiming");
        const b = spot();
        const dx = b.x - a.x, dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const ex = Math.cos(view) * x - Math.sin(view) * y;
        const ez = -Math.sin(view) * x - Math.cos(view) * y;
        const label = [device, view, x, y].join(" ");
        assert.ok(d > 0.5, label + " moved " + d);
        near(dx / d, ex, 1e-6);
        near(dz / d, ez, 1e-6);
        E.C.kneeCancel(); E.tick();
        if (device === "keyboard") E.key("keyup", key);
        E.controller.pad.axes.fill(0);
        if (device === "touch") E.T.touchAimEnd(1);
        if (device === "mouse") mouse("pointerup");
        E.key("keyup", "KeyV"); E.pad("X", false); E.tick(2);
      }
    }
  }
});
