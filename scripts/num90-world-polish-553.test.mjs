import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIELD_LEDGES_ACTIVE, RING_WALLS, CASTLE } from "../src/game/world3d/openWorld.ts";
import { makeSafeSpot, recordSafeGround, checkFallRescue, FALL_RESCUE_DROP, FALL_RESCUE_FLOOR } from "../src/game/world3d/fallRescue.ts";
import { inVillage } from "../src/game/world3d/villageNight.ts";
import { FACES } from "../src/game/world3d/wallFaces.ts";

const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("1. Floating cliff walls & hollow flat-topped mesa caps are removed", () => {
  assert.equal(FIELD_LEDGES_ACTIVE, false);
  assert.equal(RING_WALLS, false);
  assert.equal(CASTLE, false);
  const wc = src("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /FIELD_LEDGES_ACTIVE ? <FieldLedges /> : null/);
  assert.match(wc, /FIELD_LEDGES_ACTIVE ? fieldLedgeLift(live.x, live.z) : 0/);
  const cw = src("src/game/world3d/canyonWall.tsx");
  assert.match(cw, /function NookBacking/);
  assert.doesNotMatch(cw, /export function CanyonRing() {s*const geo = useMemo(buildRing/);
});

test("2. Playable canyon stone jail stronghold (gate playable + dramatic stronghold visuals)", () => {
  const jq = src("src/game/world3d/jailQuest.tsx");
  assert.match(jq, /if (q("jail") < 1)s*{s*useGame.getState().setQuest("jail", 1)/);
  assert.match(jq, /beginRealm("jail", "The Stockade"/);
  assert.match(jq, /name="jailStronghold"/);
  assert.match(jq, /bannerPoles/);
  assert.match(jq, /flameL/);
  assert.match(jq, /crags/);
});

test("3. Shadow Dragon (Onyx) tail tip snap, fire breath anchor & shading polish", () => {
  const og = src("src/game/world3d/onyxGeo.ts");
  assert.match(og, /const last = tailPts[tailPts.length - 1]!;s*spade.translate(-0.0175, last.y, last.z + 0.04)/);
  assert.match(og, /onyxSkullGeo().scale(1.18, 1.26, 1.06)/);
  assert.match(og, /boneGeo(len: number, r0 = 0.088, r1 = 0.034)/);

  const ox = src("src/game/world3d/onyx.tsx");
  assert.match(ox, /mouthPivot.current.rotation.x = jawAng * 0.5/);
  assert.match(ox, /<group ref={mouthPivot} position={ONYX_JAW_HINGE}>s*<group ref={mouthRef}/);
  assert.match(ox, /uRim * rimF * 0.48/);

  const oc = src("src/game/world3d/onyxFieldCine.tsx");
  assert.match(oc, /const along = u * 7.2 + 0.14;/);
  assert.doesNotMatch(oc, /depthTest={false}/);
});

test("4. Atmospheric shroud on FarTower & SleepDoor + spoiler-free villager hints", () => {
  const fl = src("src/game/world3d/fieldLife.tsx");
  assert.match(fl, /<FarTowerShroud />/);
  assert.match(fl, /name="farTowerShroud"/);

  const sd = src("src/game/world3d/sleepDoor.tsx");
  assert.match(sd, /<KeepDoorShroud dz={dz} />/);
  assert.match(sd, /name="keepDoorShroud"/);

  const vt = src("src/game/villagerTalk.ts");
  assert.match(vt, /Strange mist hangs over the tall stone spire out west/);
  assert.match(vt, /old sealed stones north of the meadow/);
});

test("5. Ironclad endless-fall rescue floor works for P1 and P2", () => {
  const safe = makeSafeSpot(0, 0, 0);
  assert.equal(recordSafeGround(safe, 12, 4.5, -20, 4.5, true), true);
  assert.equal(safe.set, true);
  assert.equal(safe.x, 12);
  assert.equal(safe.y, 4.5);
  assert.equal(safe.z, -20);

  // Normal height -> no rescue
  assert.equal(checkFallRescue({ x: 14, y: 3.0, z: -18 }, 4.5, safe), null);

  // Below terrainH - FALL_RESCUE_DROP -> rescued to lastSafeGround
  const r1 = checkFallRescue({ x: 14, y: 4.5 - FALL_RESCUE_DROP - 0.5, z: -18 }, 4.5, safe, () => 4.5);
  assert.deepEqual(r1, { x: 12, y: 4.5, z: -20 });

  // Below world floor -> rescued
  const r2 = checkFallRescue({ x: 50, y: FALL_RESCUE_FLOOR - 1, z: 50 }, -40, safe, () => 4.5);
  assert.deepEqual(r2, { x: 12, y: 4.5, z: -20 });

  // Non-finite -> rescued
  const r3 = checkFallRescue({ x: Number.NaN, y: 0, z: 0 }, 0, safe, () => 4.5);
  assert.deepEqual(r3, { x: 12, y: 4.5, z: -20 });

  // Wired in P1 (WorldCanvas) and P2 (coopBuddy)
  assert.match(src("src/game/world3d/WorldCanvas.tsx"), /checkFallRescue(live/);
  assert.match(src("src/game/world3d/coopBuddy.tsx"), /checkFallRescue(next/);
});

test("6. Smart 3D camera wall, roof & cliff collision (P1 & P2)", () => {
  const ct = src("src/game/world3d/camTerrain.ts");
  assert.match(ct, /export const CAM_MIN_HEAD_DIST = 0.85;/);
  assert.match(ct, /export const CAM_GROUND_CLEAR = 0.45;/);
  assert.match(ct, /export function sweepCamera3D(/);
  assert.match(src("src/game/world3d/WorldCanvas.tsx"), /sweepCamera3D(/);
  assert.match(src("src/game/world3d/coopBuddy.tsx"), /sweepCamera3D(/);
});

test("7. Old Oakstead (0, -108) wiped out to pure natural land", () => {
  assert.equal(inVillage(0, -108), false);
  assert.equal(inVillage(140, -352), true);
  assert.equal(FACES.some((f) => f.id === "alley" || f.id === "roof"), false);
  const vil = src("src/game/world3d/village.tsx");
  assert.match(vil, /function RetainingWalls() {s*if (!OLD_GREEN_DRESS) return null;/);
});

test("8 & 9. Clean neutral pose in Character Customizer & plainLook hides accessories", () => {
  const lc = src("src/game/screens/LookCanvas.tsx");
  assert.match(lc, /Object.assign(live, saved)/);
  assert.match(lc, /live.hasSword = false;/);
  assert.match(lc, /live.hasShield = false;/);
  assert.match(lc, /live.holding = "none";/);
  assert.match(lc, /live.ocarina = false;/);
  assert.match(lc, /live.carry = null;/);
  assert.match(lc, /live.hat = null;/);
  assert.match(lc, /live.gliding = false;/);
  assert.match(lc, /live.heldWood = false;/);

  assert.match(src("src/game/world3d/kiteGlider.tsx"), /useHeroLookCtx()?.plainLook/);
  assert.match(src("src/game/world3d/AuthoredHero.tsx"), /function HeroFlute[sS]*useHeroLookCtx()?.plainLook/);
  assert.match(src("src/game/world3d/lakeTreasureArt.tsx"), /export function HeroCrown[sS]*useHeroLookCtx()?.plainLook/);
});
