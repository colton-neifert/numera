import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FIELD_LEDGES_ACTIVE, RING_WALLS, CASTLE } from "../src/game/world3d/openWorld.ts";
import { makeSafeSpot, recordSafeGround, checkFallRescue, FALL_RESCUE_DROP, FALL_RESCUE_FLOOR } from "../src/game/world3d/fallRescue.ts";
import { execFileSync } from "node:child_process";
import { FACES } from "../src/game/world3d/wallFaces.ts";


// Run 554A: these checks were written as plain text (s* = spaces, [sS]* = anything); match them literally.
const rx = (p) =>
  new RegExp(
    p
      .replace(/\[sS\]\*/g, "\u0001")
      .replace(/s\*/g, "\u0002")
      .replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")
      .replace(/\u0001/g, "[\\s\\S]*")
      .replace(/\u0002/g, "\\s*"),
  );
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("1. Floating cliff walls & hollow flat-topped mesa caps are removed", () => {
  assert.equal(FIELD_LEDGES_ACTIVE, false);
  assert.equal(RING_WALLS, false);
  assert.equal(CASTLE, false);
  const wc = src("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, rx(String.raw`FIELD_LEDGES_ACTIVE ? <FieldLedges /> : null`));
  assert.match(wc, rx(String.raw`FIELD_LEDGES_ACTIVE ? fieldLedgeLift(live.x, live.z) : 0`));
  const cw = src("src/game/world3d/canyonWall.tsx");
  assert.match(cw, rx(String.raw`function NookBacking`));
  assert.doesNotMatch(cw, rx(String.raw`export function CanyonRing() {s*const geo = useMemo(buildRing`));
});

test("2. Playable canyon stone jail stronghold (gate playable + dramatic stronghold visuals)", () => {
  const jq = src("src/game/world3d/jailQuest.tsx");
  assert.match(jq, rx(String.raw`if (q("jail") < 1)s*{s*useGame.getState().setQuest("jail", 1)`));
  assert.match(jq, rx(String.raw`beginRealm("jail", "The Stockade"`));
  assert.match(jq, rx(String.raw`name="jailStronghold"`));
  assert.match(jq, rx(String.raw`bannerPoles`));
  assert.match(jq, rx(String.raw`flameL`));
  assert.match(jq, rx(String.raw`crags`));
});

test("3. Shadow Dragon (Onyx) tail tip snap, fire breath anchor & shading polish", () => {
  const og = src("src/game/world3d/onyxGeo.ts");
  assert.match(og, rx(String.raw`const last = tailPts[tailPts.length - 1]!;s*spade.translate(-0.0175, last.y, last.z + 0.04)`));
  assert.match(og, rx(String.raw`onyxSkullGeo().scale(1.18, 1.26, 1.06)`));
  assert.match(og, rx(String.raw`boneGeo(len: number, r0 = 0.088, r1 = 0.034)`));

  const ox = src("src/game/world3d/onyx.tsx");
  assert.match(ox, rx(String.raw`mouthPivot.current.rotation.x = jawAng * 0.5`));
  assert.match(ox, rx(String.raw`<group ref={mouthPivot} position={ONYX_JAW_HINGE}>s*<group ref={mouthRef}`));
  assert.match(ox, rx(String.raw`uRim * rimF * 0.48`));

  const oc = src("src/game/world3d/onyxFieldCine.tsx");
  assert.match(oc, rx(String.raw`const along = u * 7.2 + 0.14;`));
  assert.doesNotMatch(oc, rx(String.raw`depthTest={false}`));
});

test("4. Atmospheric shroud on FarTower & SleepDoor + spoiler-free villager hints", () => {
  const fl = src("src/game/world3d/fieldLife.tsx");
  assert.match(fl, rx(String.raw`<FarTowerShroud />`));
  assert.match(fl, rx(String.raw`name="farTowerShroud"`));

  const sd = src("src/game/world3d/sleepDoor.tsx");
  assert.match(sd, rx(String.raw`<KeepDoorShroud dz={dz} />`));
  assert.match(sd, rx(String.raw`name="keepDoorShroud"`));

  const vt = src("src/game/villagerTalk.ts");
  assert.match(vt, rx(String.raw`Strange mist hangs over the tall stone spire out west`));
  assert.match(vt, rx(String.raw`old sealed stones north of the meadow`));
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
  assert.match(src("src/game/world3d/WorldCanvas.tsx"), rx(String.raw`checkFallRescue(live`));
  assert.match(src("src/game/world3d/coopBuddy.tsx"), rx(String.raw`checkFallRescue(next`));
});

test("6. Smart 3D camera wall, roof & cliff collision (P1 & P2)", () => {
  const ct = src("src/game/world3d/camTerrain.ts");
  assert.match(ct, rx(String.raw`export const CAM_MIN_HEAD_DIST = 0.85;`));
  assert.match(ct, rx(String.raw`export const CAM_GROUND_CLEAR = 0.45;`));
  assert.match(ct, rx(String.raw`export function sweepCamera3D(`));
  assert.match(src("src/game/world3d/WorldCanvas.tsx"), rx(String.raw`sweepCamera3D(`));
  assert.match(src("src/game/world3d/coopBuddy.tsx"), rx(String.raw`sweepCamera3D(`));
});

test("7. Old Oakstead (0, -108) wiped out to pure natural land", () => {
  // Run 554A: villageNight.ts has extensionless imports, so probe it through the TS register (like big-lakes-426).
  const probe = 'import { inVillage } from "./src/game/world3d/villageNight.ts"; console.log(JSON.stringify([inVillage(0, -108), inVillage(140, -352)]));';
  const got = JSON.parse(execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8" }).trim().split("\n").pop());
  assert.deepEqual(got, [false, true]);
  assert.equal(FACES.some((f) => f.id === "alley" || f.id === "roof"), false);
  const vil = src("src/game/world3d/village.tsx");
  assert.match(vil, rx(String.raw`function RetainingWalls() {s*if (!OLD_GREEN_DRESS) return null;`));
});

test("8 & 9. Clean neutral pose in Character Customizer & plainLook hides accessories", () => {
  const lc = src("src/game/screens/LookCanvas.tsx");
  assert.match(lc, rx(String.raw`Object.assign(live, saved)`));
  assert.match(lc, rx(String.raw`live.hasSword = false;`));
  assert.match(lc, rx(String.raw`live.hasShield = false;`));
  assert.match(lc, rx(String.raw`live.holding = "none";`));
  assert.match(lc, rx(String.raw`live.ocarina = false;`));
  assert.match(lc, rx(String.raw`live.carry = null;`));
  assert.match(lc, rx(String.raw`live.hat = null;`));
  assert.match(lc, rx(String.raw`live.gliding = false;`));
  assert.match(lc, rx(String.raw`live.heldWood = false;`));

  assert.match(src("src/game/world3d/kiteGlider.tsx"), rx(String.raw`useHeroLookCtx()?.plainLook`));
  assert.match(src("src/game/world3d/AuthoredHero.tsx"), rx(String.raw`function HeroFlute[sS]*useHeroLookCtx()?.plainLook`));
  assert.match(src("src/game/world3d/lakeTreasureArt.tsx"), rx(String.raw`export function HeroCrown[sS]*useHeroLookCtx()?.plainLook`));
});
