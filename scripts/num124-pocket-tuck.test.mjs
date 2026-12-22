// NUM-124: big-chest find is tucked into the hero's pocket (Runs 436/443 leftover).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const actors = readFileSync(new URL("../src/game/world3d/actors.tsx", import.meta.url), "utf8");
const aloft = readFileSync(new URL("../src/game/world3d/getItemAloft.tsx", import.meta.url), "utf8");
const pocket = readFileSync(new URL("../src/game/world3d/pocketTuck.ts", import.meta.url), "utf8");

test("pocket tuck only takes over for a big chest find, outside the jewel ceremony", () => {
  assert.match(actors, /live\.chestOpen &&\s*chestKindOf\(live\.chestOpen\) === "big" &&\s*!live\.ceremony/);
  assert.match(actors, /pocketPose\(Math\.max\(0, live\.chestOpen\.t - CHEST_TIMES\.big\.reveal\)\)/);
  // small chests / gifts keep the hold-it-high pose
  assert.match(actors, /setArms\(-2\.88, -0\.12, -0\.2, -2\.92, 0\.12, 0\.2\)/);
});

test("the find is carried down to the hip and hidden once tucked, only for big chests", () => {
  assert.match(aloft, /chestKindOf\(live\.chestOpen\) === "big"/);
  assert.match(aloft, /n\.visible = Boolean\(cur\) && !\(pk && pk\.tucked >= 1\)/);
  assert.match(pocket, /export function pocketPose\(t: number\): PocketPose/);
});

test("pocket curve: holds in front, right hand goes down to the hip, find is tucked, hand comes back out", () => {
  // Mirrors pocketTuck.ts (node can't import the .ts directly).
  const sm = (u) => { const c = Math.max(0, Math.min(1, u)); return c * c * (3 - 2 * c); };
  const mix = (a, b, k) => a + (b - a) * k;
  const rArm = (t) => {
    const toPocket = sm((t - 0.55) / 0.8), press = sm((t - 1.35) / 0.3) * (1 - sm((t - 1.7) / 0.35)), out = sm((t - 1.75) / 0.6);
    return mix(mix(2.25, 0.42, toPocket), 0.04, out) + press * 0.08;
  };
  const tucked = (t) => sm((t - 1.35) / 0.3);
  assert.match(pocket, /const toPocket = sm\(\(t - 0\.55\) \/ 0\.8\)/);
  assert.ok(Math.abs(rArm(0.2) - 2.25) < 1e-9, "starts holding the find up in front");
  assert.ok(rArm(1.35) < 0.6, "right hand down at the hip pocket");
  assert.equal(tucked(1.0), 0);
  assert.equal(tucked(1.7), 1);
  assert.ok(rArm(2.5) < 0.1, "ends with the arm hanging relaxed");
  // fits the big-chest reveal window (3.0 -> 5.6 s)
  assert.match(pocket, /export const POCKET_LEN = 2\.6/);
});

test("the item card's 3 s wall timer does not clear a big chest's find before the pocket tuck ends", async () => {
  const { readFileSync } = await import("node:fs");
  const screen = readFileSync(new URL("../src/game/screens/OverworldScreen.tsx", import.meta.url), "utf8");
  assert.match(screen, /\(co\.kind \?\? "small"\) === "big" && co\.t <= 5\.6\) \{\s*auto = window\.setTimeout\(go, 100\);\s*return;/);
});
