import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  freshSlowmo,
  stepSlowmo,
  inAirAim,
  arrowTimeMul,
  SLOWMO_SCALE,
  SLOWMO_SECONDS,
  SLOWMO_LINGER,
  SLOWMO_MIN_HEIGHT,
} from "../src/game/timeScale.ts";
import { readFileSync } from "node:fs";

const base = { bow: true, aiming: true, airborne: true, gliding: false, height: 4, blocked: false, paused: false, mp: 1 };
const FR = 1 / 60;
/** Run `secs` of real time; returns the mp at the end. */
function run(s, secs, inp, mp = inp.mp) {
  let m = mp;
  for (let t = 0; t < secs - 1e-9; t += FR) m = stepSlowmo(s, FR, { ...inp, mp: m });
  return m;
}

describe("run 338 air slow-mo rules", () => {
  it("scale is about a quarter speed and an air trip lasts five seconds", () => {
    assert.ok(SLOWMO_SCALE >= 0.25 && SLOWMO_SCALE <= 0.3);
    assert.equal(SLOWMO_SECONDS, 5);
  });

  it("starts when the bow is drawn in the air, and eases down to the slow scale", () => {
    const s = freshSlowmo();
    run(s, 0.05, base);
    assert.equal(s.active, true);
    assert.ok(s.justStarted);
    assert.ok(s.scale < 1);
    run(s, 0.5, base);
    assert.equal(s.scale, SLOWMO_SCALE);
    assert.equal(s.u, 1);
  });

  it("does nothing on the ground, with the sword, off the ground by a hair, or while blocked", () => {
    for (const inp of [
      { ...base, airborne: false },
      { ...base, bow: false },
      { ...base, aiming: false },
      { ...base, height: SLOWMO_MIN_HEIGHT - 0.1 },
      { ...base, blocked: true },
    ]) {
      const s = freshSlowmo();
      run(s, 0.5, inp);
      assert.equal(s.active, false, JSON.stringify(inp));
      assert.equal(s.scale, 1);
    }
  });

  it("works while kite-gliding even close to the ground", () => {
    const s = freshSlowmo();
    run(s, 0.3, { ...base, gliding: true, height: 0.3 });
    assert.equal(s.active, true);
    assert.equal(inAirAim({ ...base, gliding: true, height: 0.1 }), true);
  });

  it("drains the bar at one fifth per second and ends, empty, after five seconds", () => {
    const s = freshSlowmo();
    const mp1 = run(s, 1, base);
    assert.ok(Math.abs(mp1 - 0.8) < 0.02, `mp ${mp1}`);
    const s2 = freshSlowmo();
    const mpEnd = run(s2, 5.3, base);
    assert.equal(mpEnd, 0);
    assert.equal(s2.active, false);
    assert.equal(s2.spent, true);
    // Back to normal speed shortly after.
    run(s2, 0.8, base, 0);
    assert.equal(s2.scale, 1);
  });

  it("a half bar gives about two and a half seconds", () => {
    const s = freshSlowmo();
    let m = 0.5;
    let t = 0;
    while (t < 6) {
      m = stepSlowmo(s, FR, { ...base, mp: m });
      t += FR;
      if (!s.active && t > 0.1) break;
    }
    assert.ok(t > 2.3 && t < 2.8, `t ${t}`);
  });

  it("will not start on an empty bar, and cannot restart until landing", () => {
    const s = freshSlowmo();
    run(s, 0.3, { ...base, mp: 0.02 });
    assert.equal(s.active, false);
    const s2 = freshSlowmo();
    run(s2, 6, base);
    assert.equal(s2.spent, true);
    run(s2, 0.5, base, 1); // refilled mid-air: still no
    assert.equal(s2.active, false);
    run(s2, 0.1, { ...base, airborne: false, aiming: false }, 1); // landed
    assert.equal(s2.spent, false);
    assert.equal(s2.used, 0);
    run(s2, 0.2, { ...base, mp: 1 });
    assert.equal(s2.active, true);
  });

  it("ends on landing", () => {
    const s = freshSlowmo();
    run(s, 0.6, base);
    assert.equal(s.active, true);
    run(s, 0.05, { ...base, airborne: false });
    assert.equal(s.active, false);
    assert.ok(s.justEnded);
    run(s, 0.8, { ...base, airborne: false, aiming: false });
    assert.equal(s.scale, 1);
    assert.equal(s.u, 0);
  });

  it("holds a few frames after the shot is released, then ends", () => {
    const s = freshSlowmo();
    run(s, 0.6, base);
    const rel = { ...base, aiming: false };
    run(s, SLOWMO_LINGER / 2, rel);
    assert.equal(s.active, true);
    run(s, SLOWMO_LINGER, rel);
    assert.equal(s.active, false);
    run(s, 0.8, rel);
    assert.equal(s.scale, 1);
  });

  it("drawing again within the linger keeps it going", () => {
    const s = freshSlowmo();
    run(s, 0.6, base);
    run(s, SLOWMO_LINGER * 0.6, { ...base, aiming: false });
    run(s, 0.3, base);
    assert.equal(s.active, true);
  });

  it("cap is per air trip: two short aims share the five seconds", () => {
    const s = freshSlowmo();
    let m = 1;
    m = run(s, 3, base, m);
    m = run(s, 1, { ...base, aiming: false }, m);
    assert.equal(s.active, false);
    m = run(s, 4, base, 1); // bar refilled, but only ~2 s of the trip left
    assert.ok(s.used <= SLOWMO_SECONDS + 0.05);
    assert.equal(s.spent, true);
  });

  it("a paused game freezes the state and the drain", () => {
    const s = freshSlowmo();
    let m = run(s, 0.6, base);
    const used = s.used;
    m = run(s, 3, { ...base, paused: true }, m);
    assert.equal(s.used, used);
    assert.equal(s.active, true);
    assert.ok(m > 0.7);
  });

  it("junk numbers do not poison the state", () => {
    const s = freshSlowmo();
    stepSlowmo(s, NaN, { ...base, mp: NaN });
    stepSlowmo(s, 1e9, base);
    assert.ok(Number.isFinite(s.scale) && s.scale > 0 && s.scale <= 1);
  });

  it("arrows keep flying fast: at slow-mo they get a time boost, normally none", () => {
    assert.equal(arrowTimeMul(1), 1);
    assert.equal(arrowTimeMul(0.9), 1);
    const m = arrowTimeMul(SLOWMO_SCALE);
    assert.ok(m > 2 && m < 3, `mul ${m}`);
    // Effective arrow speed vs normal in real time is the ~0.6 of normal.
    const eff = m * SLOWMO_SCALE;
    assert.ok(eff > 0.55 && eff < 0.7);
    assert.equal(arrowTimeMul(0), 1);
    assert.equal(arrowTimeMul(NaN), 1);
  });
});

describe("run 338 slow-mo is wired through the one central clock", () => {
  const loop = readFileSync(new URL("../src/game/world3d/timeScaleLoop.ts", import.meta.url), "utf8");
  const wc = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");
  it("the canvas clock is wrapped once in onCreated, scaling both delta and elapsedTime", () => {
    assert.match(wc, /installTimeScale\(state\.clock\)/);
    assert.match(loop, /c\.elapsedTime = before \+ sd/);
    assert.match(loop, /return sd/);
  });
  it("arrows use the boost, the bow string draws at real speed, the magic bar is the cost", () => {
    assert.match(wc, /arrowTimeMul\(live\.timeScale\)/);
    assert.match(wc, /dt \/ Math\.max\(0\.05, live\.timeScale\)/);
    assert.match(loop, /live\.mp = mp/);
  });
  it("a whoosh in and out exist in the sfx system", () => {
    const au = readFileSync(new URL("../src/game/audio.ts", import.meta.url), "utf8");
    assert.match(au, /slowIn:/);
    assert.match(au, /slowOut:/);
  });
});
