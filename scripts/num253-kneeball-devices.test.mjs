import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { kneeTestEnv } from "./num186-test-env.mjs";

const E = await kneeTestEnv();
const B = await E.load("world3d/kneeBoosts.ts");
after(() => E.close());

test("NUM-253: controller buttons trigger boost and pass during a match, once per press", () => {
  E.start();
  E.controller.connected = true;
  E.join();
  E.ball(false);
  E.m.phase = "play";
  E.m.pause = 0;
  E.tick(3);

  for (const button of ["Y", "RB"]) {
    E.h.burstT = 0; E.h.burstKind = "none"; E.h.stun = 0; E.h.out = false;
    B.resetSavedBoostsForTest(3, 0, true);
    E.pad(button, true);
    E.tick(3);
    assert.equal(B.getSavedBoosts().count, 2, button + " uses one boost");
    assert.equal(E.h.burstKind, "saved");
    E.pad(button, false);
    E.tick();
  }

  E.h.out = false;
  E.h.stun = 0;
  E.h.callCd = 0;
  E.m.events.length = 0;
  E.pad("A", true);
  E.tick();
  assert.equal(E.m.events.filter((e) => e === "call").length, 1, "A calls for a pass");
  E.h.callCd = 0;
  E.tick(2);
  assert.equal(E.m.events.filter((e) => e === "call").length, 1, "holding A does not repeat");
  E.pad("A", false);
  E.tick();

  E.W.live.paused = true;
  B.resetSavedBoostsForTest(3, 0, true);
  E.pad("Y", true);
  E.tick();
  E.W.live.paused = false;
  E.tick();
  assert.equal(B.getSavedBoosts().count, 3, "paused press does not boost");
  E.pad("Y", false);
  E.tick();
});

test("NUM-253: last input device switches between touch, controller, keyboard and mouse", () => {
  E.start();
  E.controller.connected = true;
  E.join();
  const touch = () => E.dispatch("pointerdown", { pointerType: "touch" });
  touch();
  E.tick();
  assert.equal(E.C.kneeDevices.device, "touch");

  E.controller.pad.axes[1] = -1;
  E.tick();
  assert.equal(E.C.kneeDevices.device, "gamepad");
  E.controller.pad.axes[1] = 0;
  touch();
  E.tick();
  assert.equal(E.C.kneeDevices.device, "touch");

  E.pad("A", true); E.tick();
  E.pad("A", false); E.tick();
  assert.equal(E.C.kneeDevices.device, "gamepad");

  touch();
  E.key("keydown", "KeyW"); E.key("keyup", "KeyW");
  assert.equal(E.C.kneeDevices.device, "keyboard");

  touch();
  E.dispatch("pointermove", { pointerType: "mouse", clientX: 10, clientY: 10, movementX: 5, movementY: 0 });
  assert.equal(E.C.kneeDevices.device, "keyboard");

  touch();
  assert.equal(E.C.kneeDevices.device, "touch");

  const hud = readFileSync(new URL("../src/game/components/KneeBallHud.tsx", import.meta.url), "utf8");
  assert.match(hud, /boostBtn\.current\.style\.display = touch \? "" : "none"/);
  assert.match(hud, /callBtn\.current\.style\.display = touch && !has \? "inline-flex" : "none"/);
});
