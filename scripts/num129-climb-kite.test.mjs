// NUM-129: climbing falls, kite close/reopen while falling, kite flies over trees/walls/Ringhold when high enough, enemies do not notice him high in the air, bombs unchanged.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");
const dir = mkdtempSync(join(tmpdir(), "num129-"));
const load = async (name, path) => {
  writeFileSync(
    join(dir, name + ".mjs"),
    ts.transpileModule(src(path), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
    }).outputText,
  );
  return import(pathToFileURL(join(dir, name + ".mjs")).href);
};

test("1 climbing: startCliff grabs steep hills from a rounded foot, and climbFallSlide slides 43-52 deg slopes", async () => {
  const C = await load("cliffClimb", "src/game/world3d/cliffClimb.ts");
  // Rounded foot: flat for x<=0, gentle 35 deg for 0..0.4, steep 50 deg (>43 deg) for x>0.4
  const hill = (x) => {
    if (x <= 0) return 0;
    if (x <= 0.4) return x * 0.7;
    return 0.4 * 0.7 + (x - 0.4) * 1.25;
  };
  // Hero stands at x=0 facing +x (yaw = -PI/2 -> fx = -sin(-PI/2) = +1)
  const c = C.startCliff(hill, 0, 0, 0, -Math.PI / 2);
  assert.ok(c, "startCliff scans past the gentle foot to grab the steep face instead of leaving hero stuck");
  assert.ok(c.grade > C.WALK_GRADE);

  // 47 deg slope (grade ~1.07): between WALK_GRADE (~0.93) and SLIDE_GRADE (~1.28)
  const g47 = Math.tan((47 * Math.PI) / 180);
  assert.deepEqual(C.slopeSlide(g47, 1, 0, 1 / 60), { dx: 0, dz: 0 }, "slopeSlide still respects 52 deg");
  const cf = C.climbFallSlide(g47, 1, 0, 1 / 60, 4.5);
  assert.equal(cf.sliding, true, "climbFallSlide slides on 47 deg hill after losing grip");
  assert.ok(cf.dx < 0, "slides downhill (-ux)");
  assert.ok(cf.speed > 4.5, "accelerates downhill");

  // Walkable ground (25 deg) stops the climb-fall slide
  const g25 = Math.tan((25 * Math.PI) / 180);
  const stop = C.climbFallSlide(g25, 1, 0, 1 / 60, 6.0);
  assert.equal(stop.sliding, false, "stops sliding once back on walkable ground");

  const wc = src("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /climbFallSlide\(gr\.g, gr\.ux, gr\.uz, dt, climbFallRef\.current\.speed\)/);
  assert.match(wc, /consumeLastClimbFall\(\)/);
});

test("2 kite: deliberate close/reopen while falling works repeatedly, blocked only when stamina is empty", async () => {
  const G = await load("glideRules", "src/game/world3d/glideRules.ts");
  assert.equal(G.kiteCanReopen({ hasGlider: true, height: 8, energy: 0.5, empty: false, updraft: false }), true);
  assert.equal(G.kiteCanReopen({ hasGlider: true, height: 8, energy: 0.5, empty: true, updraft: false }), false, "empty stamina cannot reopen");
  assert.equal(G.kiteCanReopen({ hasGlider: true, height: 0.2, energy: 0.8, empty: false, updraft: false }), false, "too close to ground");
  assert.equal(G.kiteCanReopen({ hasGlider: true, height: 5, energy: 0.01, empty: false, updraft: false }), false, "below min energy");
  assert.equal(G.kiteCanReopen({ hasGlider: true, height: 5, energy: 0, empty: false, updraft: true }), true, "updraft allows reopen");

  const wc = src("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /const kiteEmpty = useRef\(false\);/);
  assert.match(wc, /kiteCanReopen\(\{/);
  assert.match(wc, /kiteSpent\.current = false;\s*reopened = true;/);
});

test("3 collisions: on the kite he flies over Ringhold walls/towers/houses, trees and walls when high enough", async () => {
  const CS = await load("cityShape", "src/game/world3d/cityShape.ts");
  // Point directly inside Ringhold's east ring wall (a = PI/2 -> sin=1, cos=0, r = CITY_R)
  const wx = CS.CITY.x + CS.CITY_R;
  const wz = CS.CITY.z;
  assert.ok(CS.collideCity(wx, wz), "blocks with no y (backward compatible)");
  assert.ok(CS.collideCity(wx, wz, CS.CITY_Y + 2), "blocks below wall top");
  assert.equal(CS.collideCity(wx, wz, CS.CITY_Y + CS.WALL_TOWER_H + 1), null, "above the wall top passes (kite or falling)");
  // Middle of Ringhold: the fountain blocks low down but not when high above it.
  assert.ok(CS.collideCity(CS.CITY.x, CS.CITY.z, CS.CITY_Y + 1), "fountain blocks low");
  assert.equal(CS.collideCity(CS.CITY.x, CS.CITY.z, CS.CITY_Y + CS.FOUNTAIN_H + 1), null, "middle of Ringhold passes when high above");
  const h0 = CS.cityHouses()[0];
  assert.ok(CS.collideCity(h0.x, h0.z, CS.CITY_Y + 1), "Ringhold houses block low");
  assert.equal(CS.collideCity(h0.x, h0.z, CS.CITY_Y + h0.h + 3), null, "Ringhold houses pass when above the roof");

  const wc = src("src/game/world3d/WorldCanvas.tsx");
  // The kite passes his height to Ringhold collision just like falling / on foot.
  assert.match(wc, /!live\.doorUse \? collideCity\(x, z, live\.y\) : null/);
  assert.doesNotMatch(wc, /live\.gliding \? collideCity\(x, z\)/);
  assert.match(wc, /if \(live\.y >= heightAt\(t\.x, t\.z\) \+ \(t\.h \?\? TRUNK_TOP_FALLBACK\) - 0\.15\) continue;/);
  assert.match(wc, /if \(live\.y >= heightAt\(r\.x, r\.z\) \+ rockHeight\(r\.s\) - 0\.15\) continue;/);
  assert.match(wc, /collideGrowWall\(x, z, live\.y, heightAt\(wallSite\.x, wallSite\.z\), live\.climbing\)/);
  assert.match(src("src/game/world3d/walls.tsx"), /if \(live\.y > wallBase\(nx, nz\) \+ 1\.35\) return null;/);
  assert.match(src("src/game/world3d/terraces.tsx"), /live\.house \|\| live\.y > sampleH/);
  assert.match(src("src/game/world3d/house.tsx"), /!forNpc && live\.y >= gy \+ roofLift\(h\) - 0\.1/);
  assert.match(src("src/game/world3d/meadowArt.tsx"), /if \(live\.y > heightAt\(KEEP_COL\.cx, KEEP_COL\.cz\) \+ 5\.6\) return null;/);
  assert.match(src("src/game/world3d/growRules.ts"), /if \(y > baseY \+ 1\.35\) return null;/);
});

test("4 enemies: foes and camp soldiers do not notice the hero high in the air on the kite or falling", async () => {
  const G = await load("glideRules", "src/game/world3d/glideRules.ts");
  assert.equal(G.heroAloftForFoe(10, 0, true), true, "kite high above");
  assert.equal(G.heroAloftForFoe(2, 0, true), false, "kite low is noticed");
  assert.equal(G.heroAloftForFoe(10, 0, false), true, "falling high above");
  assert.equal(G.heroAloftForFoe(3, 0, false), false, "falling low is noticed");
  const wc = src("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /heroAloftForFoe\(live\.y, heightAt\(pos\.current\.x, pos\.current\.z\), Boolean\(live\.gliding\)\)\) aggroR = 0;/);
  assert.match(src("src/game/world3d/soldiers/Soldiers.tsx"), /heroAloftForFoe\(live\.y, heightAt\(s\.x, s\.z\)/);
  const sb = src("src/game/world3d/soldiers/soldierBrain.ts");
  assert.match(sb, /if \(!hero\.alive \|\| hero\.aloft\) return 0;/);
  assert.match(sb, /if \(!hero\.alive \|\| hero\.aloft \|\| hero\.crouch/);
});

test("5 bombs: existing bomb behaviour is unchanged while gliding (unconfirmed kite bomb drop not kept)", async () => {
  const B = await load("bombBall", "src/game/bombBall.ts");
  const flat = () => 0;
  const hero = { x: 10, y: 12, z: 20, yaw: 0, speed: 12, gliding: true };
  const s = B.freshBombBall();
  assert.equal(B.applyBombCmd(s, "lb", hero, flat).event, "spawn", "bomb button still takes out a held bomb while gliding");
  assert.equal(s.phase, "held");
  assert.equal(B.applyBombCmd(s, "drop", hero, flat).event, "drop");
  assert.equal(s.bomb.grounded, true, "a dropped bomb is still placed at his feet on the ground");
  const s2 = B.freshBombBall();
  B.applyBombCmd(s2, "lb", { x: 0, y: 0, z: 0, yaw: 0 }, flat);
  B.applyBombCmd(s2, "drop", { x: 0, y: 3, z: 0, yaw: 0 }, flat);
  assert.equal(s2.bomb.grounded, true, "airborne drop without gliding unchanged");
});

test("7 fall damage: safe height stays 6 m and a long fall hurts", async () => {
  const G = await load("glideRules", "src/game/world3d/glideRules.ts");
  assert.equal(G.FALL_SAFE, 6);
  assert.equal(G.fallDamage(6), 0);
  assert.ok(G.fallDamage(12) > 0, "a 12 m fall hurts");
  assert.ok(G.landingDamage({ fallH: 14, hp: 12, gliding: false, glidedRecently: false, water: false, exempt: false }) > 0);
  const wc = src("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /fallH: fallTopRef\.current - floor/);
});

test("6 rain slip: a rain slip off a cliff does not start the stamina-out slide to the bottom", async () => {
  const wc = src("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /const fi = consumeLastClimbFall\(\);[\s\S]{0,200}if \(fi\) \{/);
  const cp = src("src/game/world3d/cliffPlay.ts");
  assert.match(cp, /Run 437 RAIN_SLIP/);
});
