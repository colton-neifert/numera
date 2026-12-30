/**
 * NUM-205: the hero's world collision, moved unchanged out of WorldCanvas.tsx so node tests can run the real thing.
 */
import { ISLAND_ON, collideVolcanoCrags, collideIslandRocks, islandStep } from "./island/islandShape";
import { collideValleyMarks } from "./island/valleyMarkRules";
import { collideVolcanoPolish } from "./island/volcanoPolishRules";
import { collideWaystones } from "./island/waystoneRules";
import { collideWindWorkshop } from "./island/windWorkshopRules";
import { collideFieldSpots } from "./fieldSpots";
import { collideCrystal } from "./pipCrystal";
import { collideJail, collideJailGate } from "./jailQuest";
import { collideGrowWall, growWallSite } from "./growRules";
import { collideDashGap, dashWayOpen } from "./dashRules";
import { collideSparkShelf, sparkWayOpen } from "./sparkRules";
import { collideSled, collideSledGate, onSledHill } from "./sledHill";
import { collideCastleField } from "./castleField";
import { collideLakeRocks } from "./lakePool";
import type { WorldId } from "../types";
import { useGame } from "../store";
import { collideDeep, onDeepwood } from "./deepwood";
import { live } from "./live";
import { heightAt, isDungeon, treeSolids, TRUNK_TOP_FALLBACK, ROCKS, rockGone, rockRadius, rockHeight } from "./field";
import { fallenTrees } from "./n64";
import { collideHouses, collideInterior, collideFurniture, collidePeople } from "./house";
import { collideVillage, collideGates, collideArchCrags } from "./village";
import { collideKeep, collideRanges, collideFountain } from "./meadowArt";
import { collideCornMaze } from "./cornMazeRules";
import { clampDungeon } from "./dungeon";
import { PUZZLES, collideBlocks, collideDoors, type PuzzleRuntime } from "./puzzles";
import { TREASURE_REALM, collideRoom } from "./lakeTreasure";
import { collideFall, collideCreek, collideLog, collideGlade, collideStone } from "./valeFeel";
import { collideTerrace } from "./terraces";
import { collideSecret } from "./secretCave";
import { collideFarTower, FD_TOWER, FD_GROUP_SINK } from "./farDoor";
import { collideReturn } from "./returnGates";
import { collideNooks } from "./nooks";
import { collideWalls } from "./walls";
import { collidePalisade } from "./palisade";
import { collideMoat, collideCastleGate } from "./moat";
import { collidePlains } from "./plainsArt";
import { collideCastle } from "./castleYard";
import { collideMarket } from "./market";
import { collideCity } from "./cityShape";
import { collideNewTown } from "./newTownRules";
import { collideDuskspireCastle } from "./duskspireCastleRules";
import { collideAlderhaven } from "./alderhavenRules";
import { collideRegions } from "./greatRegions";
import { collideRidge } from "./ridgeData";
import { collideFieldProps } from "./oakField";
import { collideRange } from "./rangeData";
import { collideMouth, collideCave, onSurface } from "./realms";
import { collidePale } from "./lostOutpost";
import { collideGiant } from "./giantTreeData";
import { collideFinds } from "./finds";
import { collideRockHoles, collideGrotto } from "./bombRocks";
import { collideWow } from "./wowPlay";
import { collideBreakables } from "./breakables";
import { collideLandmarks } from "./landmarks";
import { collideAlive } from "./alivePlay";
import { collideWay } from "./waystone";
import { collideHidden } from "./hidden";

export const colTrace = { on: false, tags: [] as string[] };
/** NUM-89 Run 552 TREE_CLIMB: the branch-ring floor (only from its own level, like the prop tops), else lo. */

export function collideWorld(nx: number, nz: number, worldId: WorldId, rt: PuzzleRuntime, skipBlock?: string | null, people = true): { x: number; z: number; blocked?: boolean } {
  // Overworld-only colliders (village props, keep, temple gate rock, finds): their meadow coordinates overlap the
  // temple floors, e.g. a village prop sat across the Sun Hollow hub at x~11-15 and walled off the east wing.
  const ow = !isDungeon(worldId);
  let x = nx;
  let z = nz;
  if (live.house) {
    const a = collideInterior(x, z);
    if (a) {
      x = a.x;
      z = a.z;
    }
    const b = collideFurniture(x, z);
    if (b) {
      x = b.x;
      z = b.z;
    }
    const c = collidePeople(x, z);
    if (c) {
      x = c.x;
      z = c.z;
    }
    return { x, z };
  }
  if (!onSurface()) {
    if (live.realm === "crystal") return collideCrystal(x, z) ?? { x, z };
    if (live.realm === TREASURE_REALM) return collideRoom(x, z) ?? { x, z };
    if (live.realm === "grotto") return collideGrotto(x, z) ?? { x, z };
    if (onSledHill()) return collideSled(x, z) ?? { x, z };
    if (live.realm === "jail") return collideJail(x, z) ?? { x, z };
    if (live.realm === "market") return collideMarket(x, z) ?? { x, z };
    if (onDeepwood()) return collideDeep(x, z) ?? { x, z };
    if (live.realm === "waystone") return collideWay(x, z) ?? { x, z };
    const caveSpace = collideCave(x, z);
    return caveSpace ?? { x, z };
  }
  // Island Plan Phase 1 (flag): no walking straight up a cliff face or out into deep sea.
  if (ISLAND_ON && worldId === "meadow" && people) {
    const isle = islandStep(live.x, live.z, x, z, heightAt, live.y - heightAt(live.x, live.z) > 0.6);
    if (isle) {
      if (colTrace.on) colTrace.tags.push("isle");
      x = isle.x;
      z = isle.z;
    }
  }
  const cornWall = worldId === "meadow" ? collideCornMaze(x, z) : null;
  if (cornWall) {
    if (colTrace.on) colTrace.tags.push("cornMaze");
    x = cornWall.x;
    z = cornWall.z;
  }
  const jailGate = worldId === "meadow" ? collideJailGate(x, z) : null;
  if (jailGate) {
    if (colTrace.on) colTrace.tags.push("jailGate");
    x = jailGate.x;
    z = jailGate.z;
  }
  const sledGate = worldId === "meadow" ? collideSledGate(x, z) : null;
  if (sledGate) {
    if (colTrace.on) colTrace.tags.push("sledGate");
    x = sledGate.x;
    z = sledGate.z;
  }
  // NUM-8 VALLEY_MARKS (Run 535): the island landmarks' arch legs, standing stones, cairn, fire ring and lean-to.
  const vmark = ISLAND_ON && worldId === "meadow" ? collideValleyMarks(x, z) : null;
  if (vmark) {
    if (colTrace.on) colTrace.tags.push("valleyMark");
    x = vmark.x;
    z = vmark.z;
  }
  // NUM-8 VOLCANO_CORNER (Run 537): basalt column clumps, big charred boulders, the Basalt Arch legs and Cinder Cairn.
  const vpol = ISLAND_ON && worldId === "meadow" ? collideVolcanoPolish(x, z) : null;
  if (vpol) {
    if (colTrace.on) colTrace.tags.push("volcanoPolish");
    x = vpol.x;
    z = vpol.z;
  }
  const crag = worldId === "meadow" ? collideArchCrags(x, z) : null;
  if (crag) {
    if (colTrace.on) colTrace.tags.push("archCrag");
    x = crag.x;
    z = crag.z;
  }
  const mouth = ow ? collideMouth(x, z) : null;
  if (mouth) {
    if (colTrace.on) colTrace.tags.push("mouth");
    x = mouth.x;
    z = mouth.z;
  }
  if (worldId === "meadow" && !live.house) {
    const st = useGame.getState();
    const gap = collideDashGap(x, z, dashWayOpen(st.quests, st.worldsCleared, live.dashCast), Boolean(live.dashCast));
    if (gap) {
      if (colTrace.on) colTrace.tags.push("dashGap");
      x = gap.x;
      z = gap.z;
    }
    const shelf = collideSparkShelf(x, z, sparkWayOpen(st.quests, st.worldsCleared, live.sparkCast), Boolean(live.sparkCast));
    if (shelf) {
      if (colTrace.on) colTrace.tags.push("sparkShelf");
      x = shelf.x;
      z = shelf.z;
    }
  }
  const ring = worldId === "meadow" ? collideCastleField(x, z) : null; // Run 153 OAKSTEAD_FIELD
  if (ring) {
    if (colTrace.on) colTrace.tags.push("ring");
    x = ring.x;
    z = ring.z;
  }
  const lakeRock = worldId === "lake" ? collideLakeRocks(x, z) : null;
  if (lakeRock) {
    if (colTrace.on) colTrace.tags.push("lakeRock");
    x = lakeRock.x;
    z = lakeRock.z;
  }
  const h = collideHouses(x, z, worldId);
  if (h) {
    if (colTrace.on) colTrace.tags.push("h");
    x = h.x;
    z = h.z;
  }
  // Run 329 ROUND_CITY: Ringhold's ring wall, gatehouses, towers, houses, fountain and lamp posts.
  // NUM-129: collideCity(x, z) now also gets his height, so on the kite he passes over Ringhold when high enough.
  const city = worldId === "meadow" && ow && !live.house && !live.doorUse ? collideCity(x, z, live.y) : null;
  if (city) {
    if (colTrace.on) colTrace.tags.push("city");
    x = city.x;
    z = city.z;
  }
  if (worldId === "meadow" && ISLAND_ON && ow && !live.house && !live.doorUse) {
    const dusk = collideDuskspireCastle(x, z, live.y);
    if (dusk) { x = dusk.x; z = dusk.z; }
    const alder = collideAlderhaven(x, z, live.y, 0.65, people);
    const ntown = collideNewTown(x, z, live.y, heightAt);
    if (ntown) { x = ntown.x; z = ntown.z; }
    if (alder) { x = alder.x; z = alder.z; }
  }
  const k = ow ? collideKeep(x, z) : null;
  if (k) {
    if (colTrace.on) colTrace.tags.push("k");
    x = k.x;
    z = k.z;
  }
  const fall = ow ? collideFall(x, z) : null;
  if (fall) {
    if (colTrace.on) colTrace.tags.push("fall");
    x = fall.x;
    z = fall.z;
  }
  const creek = ow ? collideCreek(x, z) : null;
  if (creek) {
    if (colTrace.on) colTrace.tags.push("creek");
    x = creek.x;
    z = creek.z;
  }
  const logHit = ow ? collideLog(x, z) : null;
  if (logHit) {
    if (colTrace.on) colTrace.tags.push("logHit");
    x = logHit.x;
    z = logHit.z;
  }
  const glade = ow ? collideGlade(x, z) : null;
  if (glade) {
    if (colTrace.on) colTrace.tags.push("glade");
    x = glade.x;
    z = glade.z;
  }
  const bowl = collideFountain(x, z);
  if (bowl) {
    if (colTrace.on) colTrace.tags.push("bowl");
    x = bowl.x;
    z = bowl.z;
  }
  const rock = ow ? collideStone(x, z) : null;
  if (rock) {
    if (colTrace.on) colTrace.tags.push("rock");
    x = rock.x;
    z = rock.z;
  }
  const terrace = worldId === "meadow" ? collideTerrace(x, z) : null;
  if (terrace) {
    if (colTrace.on) colTrace.tags.push("terrace");
    x = terrace.x;
    z = terrace.z;
  }
  const cave = worldId === "meadow" ? collideSecret(x, z) : null;
  if (cave) {
    if (colTrace.on) colTrace.tags.push("cave");
    x = cave.x;
    z = cave.z;
  }
  const gate = worldId === "meadow" ? collideReturn(x, z) : null;
  if (gate) {
    if (colTrace.on) colTrace.tags.push("gate");
    x = gate.x;
    z = gate.z;
  }
  const nook = worldId === "meadow" ? collideNooks(x, z) : null;
  if (nook) {
    if (colTrace.on) colTrace.tags.push("nook");
    x = nook.x;
    z = nook.z;
  }
  const hole = ow ? collideRockHoles(x, z) : null;
  if (hole) {
    if (colTrace.on) colTrace.tags.push("hole");
    x = hole.x;
    z = hole.z;
  }
  const face = ow ? collideWalls(x, z) : null;
  if (face) {
    if (colTrace.on) colTrace.tags.push("face");
    x = face.x;
    z = face.z;
  }
  if (ow) {
    const wallSite = growWallSite();
    const growFace = collideGrowWall(x, z, live.y, heightAt(wallSite.x, wallSite.z), live.climbing);
    if (growFace) {
      if (colTrace.on) colTrace.tags.push("growWall");
      x = growFace.x;
      z = growFace.z;
    }
  }
  const pal = worldId === "meadow" ? collidePalisade(x, z) : null;
  if (pal) {
    if (colTrace.on) colTrace.tags.push("pal");
    x = pal.x;
    z = pal.z;
  }
  const moat = worldId === "meadow" ? collideMoat(x, z) : null;
  if (moat) {
    if (colTrace.on) colTrace.tags.push("moat");
    x = moat.x;
    z = moat.z;
  }
  const castleDoor = worldId === "meadow" ? collideCastleGate(x, z) : null;
  if (castleDoor) {
    if (colTrace.on) colTrace.tags.push("castleDoor");
    x = castleDoor.x;
    z = castleDoor.z;
  }
  const ridge = worldId === "meadow" ? collideRidge(x, z) : null;
  if (ridge) {
    if (colTrace.on) colTrace.tags.push("ridge");
    x = ridge.x;
    z = ridge.z;
  }
  const rangeHit = worldId === "meadow" ? collideRange(x, z, Boolean(useGame.getState().quests?.rangeCrystal)) : null;
  if (rangeHit) {
    if (colTrace.on) colTrace.tags.push("rangeHit");
    x = rangeHit.x;
    z = rangeHit.z;
  }
  const pale = worldId === "meadow" && onSurface() ? collidePale(x, z, Boolean(useGame.getState().quests?.rangeCrystal)) : null;
  if (pale) {
    if (colTrace.on) colTrace.tags.push("pale");
    x = pale.x;
    z = pale.z;
  }
  const tree = worldId === "meadow" ? collideGiant(x, z) : null;
  if (tree) {
    if (colTrace.on) colTrace.tags.push("tree");
    x = tree.x;
    z = tree.z;
  }
  const yard = worldId === "meadow" ? collideCastle(x, z) : null;
  if (yard) {
    if (colTrace.on) colTrace.tags.push("yard");
    x = yard.x;
    z = yard.z;
  }
  const fieldProp = worldId === "meadow" && onSurface() ? collideFieldProps(x, z) : null;
  if (fieldProp) {
    if (colTrace.on) colTrace.tags.push("fieldProp");
    x = fieldProp.x;
    z = fieldProp.z;
  }
  const region = worldId === "meadow" ? collideRegions(x, z) : null;
  if (region) {
    if (colTrace.on) colTrace.tags.push("region");
    x = region.x;
    z = region.z;
  }
  // Run 334 VOLCANO_LOOK: basalt crags on Ember Peak are solid.
  const vcrag = ISLAND_ON && worldId === "meadow" && onSurface() && !live.house ? collideVolcanoCrags(x, z) : null;
  if (vcrag) {
    if (colTrace.on) colTrace.tags.push("vcrag");
    x = vcrag.x;
    z = vcrag.z;
  }
  // NUM-205: Oakstead Field spots, Waystone monoliths, Wind Cliff Workshop, and Island rocks/slabs.
  if (worldId === "meadow" && onSurface() && !live.house) {
    const fspot = collideFieldSpots(x, z, live.y);
    if (fspot) {
      if (colTrace.on) colTrace.tags.push("fieldSpot");
      x = fspot.x;
      z = fspot.z;
    }
    if (ISLAND_ON) {
      const ws = collideWaystones(x, z, live.y, heightAt);
      if (ws) {
        if (colTrace.on) colTrace.tags.push("waystone");
        x = ws.x;
        z = ws.z;
      }
      const wws = collideWindWorkshop(x, z, live.y);
      if (wws) {
        if (colTrace.on) colTrace.tags.push("windWorkshop");
        x = wws.x;
        z = wws.z;
      }
      const irock = collideIslandRocks(x, z, live.y);
      if (irock) {
        if (colTrace.on) colTrace.tags.push("islandRock");
        x = irock.x;
        z = irock.z;
      }
    }
  }
  const found = ow ? collideFinds(x, z) : null;
  if (found) {
    if (colTrace.on) colTrace.tags.push("found");
    x = found.x;
    z = found.z;
  }
  const wow = ow ? collideWow(x, z) : null;
  if (wow) {
    if (colTrace.on) colTrace.tags.push("wow");
    x = wow.x;
    z = wow.z;
  }
  const lmk = worldId === "meadow" && !live.house ? collideLandmarks(x, z) : null;
  if (lmk) {
    if (colTrace.on) colTrace.tags.push("lmk");
    x = lmk.x;
    z = lmk.z;
  }
  const brk = worldId === "meadow" ? collideBreakables(x, z) : null;
  if (brk) {
    if (colTrace.on) colTrace.tags.push("brk");
    x = brk.x;
    z = brk.z;
  }
  const plains = worldId === "meadow" ? collidePlains(x, z) : null;
  if (plains) {
    if (colTrace.on) colTrace.tags.push("plains");
    x = plains.x;
    z = plains.z;
  }
  const alive = ow ? collideAlive(x, z) : null;
  if (alive) {
    if (colTrace.on) colTrace.tags.push("alive");
    x = alive.x;
    z = alive.z;
  }
  const v = ow ? collideVillage(x, z, live.vx > 2) : null;
  if (v) {
    if (colTrace.on) colTrace.tags.push("v");
    x = v.x;
    z = v.z;
  }
  const g = ow ? collideGates(x, z) : null;
  if (g) {
    if (colTrace.on) colTrace.tags.push("g");
    x = g.x;
    z = g.z;
  }
  const bl = collideBlocks(rt, x, z, skipBlock);
  if (bl) {
    if (colTrace.on) colTrace.tags.push("bl");
    x = bl.x;
    z = bl.z;
  }
  if (collideDoors(rt, PUZZLES[worldId], x, z)) {
    return { x: live.x, z: live.z, blocked: true };
  }
  if (isDungeon(worldId)) {
    const d = clampDungeon(x, z, worldId);
    x = d.x;
    z = d.z;
  }
  // Far Tower ledge fix: above the old low solid the tower and the high-door balcony are solid, so the kite cannot fly through.
  if (ow && worldId === "meadow") {
    const ft = collideFarTower(x, z, live.y, heightAt(FD_TOWER.x, FD_TOWER.z) - FD_GROUP_SINK, Boolean(live.gliding));
    if (ft) {
      if (colTrace.on) colTrace.tags.push("farTower");
      x = ft.x;
      z = ft.z;
    }
  }
  // Meadow trees, rocks and the last known meadow NPC spots: none of them exist inside a temple.
  for (const list of ow ? treeSolids.values() : []) {
    for (const t of list) {
      const dx = x - t.x;
      const dz = z - t.z;
      const rad = t.r + 0.3;
      if (Math.abs(dx) > rad || Math.abs(dz) > rad) continue;
      if (t.k && fallenTrees.has(t.k)) continue;
      // NUM-129: pass cleanly over trees when gliding / flying above their tops.
      if (live.y >= heightAt(t.x, t.z) + (t.h ?? TRUNK_TOP_FALLBACK) - 0.15) continue;
      const d2 = dx * dx + dz * dz;
      if (d2 < rad * rad) {
        const d = Math.sqrt(d2);
        x = t.x + (d > 1e-6 ? (dx / d) * rad : rad);
        z = t.z + (d > 1e-6 ? (dz / d) * rad : 0);
        if (colTrace.on) colTrace.tags.push(`tree@${t.x.toFixed(0)},${t.z.toFixed(0)}r${t.r.toFixed(1)}`);
      }
    }
  }
  for (const r of ow ? ROCKS : []) {
    if (rockGone(r.x, r.z)) continue;
    if (live.y >= heightAt(r.x, r.z) + rockHeight(r.s) - 0.15) continue;
    const rad = rockRadius(r.s) * 0.92;
    const dx = x - r.x;
    const dz = z - r.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < rad * rad) {
      const d = Math.sqrt(d2);
      x = r.x + (d > 1e-6 ? (dx / d) * rad : rad);
      z = r.z + (d > 1e-6 ? (dz / d) * rad : 0);
      if (colTrace.on) colTrace.tags.push("rock");
    }
  }
  for (const p of ow && people ? Object.values(live.npcPos) : []) {
    if (!p) continue;
    const dx = x - p.x;
    const dz = z - p.z;
    const rad = 0.46;
    const d2 = dx * dx + dz * dz;
    if (d2 < rad * rad) {
      const d = Math.sqrt(d2);
      x = p.x + (d > 1e-6 ? (dx / d) * rad : rad);
      z = p.z + (d > 1e-6 ? (dz / d) * rad : 0);
    }
  }
  if (worldId === "meadow" && !live.balloonRide && !live.zipping) {
    const rim = collideRanges(x, z);
    if (rim) {
      if (colTrace.on) colTrace.tags.push("ranges");
      x = rim.x;
      z = rim.z;
    }
    if (!live.cheatFly) {
      const hid = collideHidden(x, z);
      if (hid) {
        if (colTrace.on) colTrace.tags.push("hidden");
        x = hid.x;
        z = hid.z;
      }
    }
  }
  // Run 288 (flag): Waystone Hollow's cliff walls sit on the surface just past the NE cut.
  if (ISLAND_ON && worldId === "meadow") {
    const way = collideWay(x, z);
    if (way) {
      if (colTrace.on) colTrace.tags.push("way");
      x = way.x;
      z = way.z;
    }
  }
  return { x, z };
}
