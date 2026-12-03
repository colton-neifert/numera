import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const r = (p) => readFileSync(new URL(`../src/game/${p}`, import.meta.url), "utf8");

test("397 trot-in: gallop far, canter in, trot the last metres", async () => {
  const { callSpeed } = await import("../src/game/world3d/horseCallMath.ts");
  assert.ok(callSpeed(25) > callSpeed(10));
  assert.ok(callSpeed(10) > callSpeed(3));
  assert.ok(callSpeed(3) < 6);
});

test("397 trot-in: dust only off dry ground and only when moving", async () => {
  const { horseDustRate } = await import("../src/game/world3d/horseCallMath.ts");
  assert.equal(horseDustRate(15, "water"), 0);
  assert.equal(horseDustRate(1, "dirt"), 0);
  assert.ok(horseDustRate(15, "dirt") > horseDustRate(15, "grass"));
  assert.ok(horseDustRate(15, "grass") > 0);
});

test("397 trot-in: a far horse picks up the trot-in ~30 m out on dry ground; a near one stays put", async () => {
  const { trotInStart, HORSE_CINE_FROM } = await import("../src/game/world3d/horseCallMath.ts");
  assert.equal(trotInStart(10, 0, 0, 0, () => false), null);
  const a = trotInStart(120, 0, 0, 0, () => false);
  assert.ok(a && Math.abs(Math.hypot(a.x, a.z) - HORSE_CINE_FROM) < 0.01 && a.x > 0);
  // The straight-line spot is a lake: she starts beside it instead.
  const b = trotInStart(120, 0, 0, 0, (x, z) => Math.hypot(x - HORSE_CINE_FROM, z) < 4);
  assert.ok(b && Math.hypot(b.x - HORSE_CINE_FROM, b.z) >= 4);
});

test("397 trot-in: wired into the whistle, the short cine, the horse and the scene", () => {
  const w = r("whistle.ts");
  assert.match(w, /startHorseCine\(\)/);
  assert.match(w, /trotInStart\(/);
  const a = r("world3d/actors.tsx");
  assert.match(a, /deepForHorse\(cx \+ ux \* look, cz \+ uz \* look\) && !deepForHorse\(cx, cz\)/);
  assert.match(a, /Bramble won't swim/);
  assert.match(a, /horseGround\(hx, hz\)/);
  const c = r("world3d/shortCine.tsx");
  assert.match(c, /k === "horse"/);
  assert.match(r("screens/OverworldScreen.tsx"), /cineKind === "horse"/); // tap anywhere skips it (touch-safe)
  assert.match(r("world3d/waystone.tsx"), /live\.cine\.kind === "horse"\) return;/); // not wiped as a stray cine
  assert.match(r("world3d/WorldCanvas.tsx"), /<HorseDust \/>/);
  assert.match(r("world3d/horseCall.ts"), /mainPondSwimY\(x, z\) != null/);
});
