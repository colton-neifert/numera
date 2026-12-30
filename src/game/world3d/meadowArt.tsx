import { CASTLE } from "./openWorld";
import { SleepDoor, collideSleepDoor } from "./sleepDoor";
import { CastleFieldRing } from "./castleFieldArt";
import { GrassFire } from "./grassFire";
import { ISLAND_ON } from "./island/islandShape";
import { IslandArt } from "./island/islandArt";
import { inCastleField, vPullT, vPull, fieldEdgePoint, castleFieldD, CASTLE_FIELD } from "./field";
import { regionAt } from "./regionGrade"; // Run 148 REGION_TREES
import { CastleWay } from "./castleWay"; // Run 148 CASTLE_WAY
import { SheepModel } from "./sheepModel"; // Run 148 SHEEP_MODEL
import { useEffect, useMemo, useRef } from "react";
import { LongGrass } from "./longGrass";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { WildPondShore } from "./wildPond";
import { FogCull } from "./fogCull";
import { FieldFlowers, FieldRabbits, FarTower, FieldCaches, AncientTrees } from "./fieldLife";
import { WildHunt } from "./wildHunt";
import { TowerClearing, TowerClearingTrees } from "./towerClearingArt";
import { FarDoor } from "./farDoorArt";
import { LightBudget } from "./lightBudget";
import { ShaderWarm } from "./shaderWarm";
import { heightAt, fieldHeight, pondU, POND, WILD_POND, wildPondY, VX, VZ, VR, pathU, HF_SIZE, HF_SEGS, HF_OZ, TERRAIN_REV, vWorld, KEEP_Z, JAIL_Z, treeSolids, standingInWater, moatRing, onStreamBridge } from "./field";
import { sampleH, setBareBoxes, addBareDisc } from "./lush/grid";
import { oakCreekPath } from "./fallsMesh";

// FALLS_376: keep grass off the Oakstead hill-fall pool and run so the source path is visible.
addBareDisc(58.4, -24.8, 4.0);
// Run 554A (NUM-95): no grass through any campfire or its log seats (soldier camps, the village fire pit, the
// abandoned camp and the Waystone fire).
try {
  for (const d of campfireDiscs([...CAMPS, FIRE_PIT, CAMP_AT, WAY_FIRE])) addBareDisc(d.x, d.z, d.r);
} catch {
  /* an import cycle must never take the meadow down */
}
for (const q of oakCreekPath()) addBareDisc(q.x, q.z, q.hw * 2.0 + 0.5);

import { COTTAGES as TERRACE_COTTAGES } from "./terraces";
import { pushAabb, HOUSES, houseSize, collideHouses, houseLive } from "./house";
import { HILL_ON } from "./townHouseList";
import { live } from "./live";
import { inVillage, PADDOCK, allFenceRuns, collideVillage, FIRE_PIT } from "./village";
import { CAMPS } from "./soldiers/soldierDefs";
import { CAMP_AT } from "./field";
import { WAY_FIRE } from "./waystoneShape";
import { campfireDiscs } from "./num95Rules";
import { makeHen, stepHen, henChasers } from "./henBrain";
import { HeldChicken } from "./heldChicken";
import { HenKids } from "./henKids";
import { WildHorses } from "./wildHorse";
import { henStruck } from "./henFx";
import { makeSheep, stepFlock, type Sheep as SheepBrain } from "./sheepBrain";
import { HenFeathers, spawnFeathers } from "./henFeathers";
import { FenceRun } from "./villageArt";
import { HERO_LOOK, N64Person } from "./actors";
import { ChickenModel, henLookFor, HEN_R, type HenPose } from "./chickenModel";
import { lamb as stdLamb, GroundBlob, type MatKind } from "./mats";
import { RIDGE_C, RIDGE_RX, RIDGE_RZ, RIDGE_THICK, ellipseR } from "./ridgeData";
import { Ridges } from "./ridges";
import { GiantTree } from "./giantTree";
import { MountainRange } from "./range";
import { Canyon } from "./canyon";
import { PaleStones } from "./lostOutpost";
import { WorldEvents } from "./eventStage";
import { OaksteadField } from "./oakField";
import { CastleMoat } from "./moat";
import { CastleYard } from "./castleYard";
import { stone, tile } from "./castleMat";
import { roofGeo, roofMaterial } from "./roofGeo";
import { GreatRegions } from "./greatRegions";
import { PlainsLandmarks } from "./plainsArt";
import { GrottoRoom } from "./bombRocks";
import { LushTerrain } from "./lush/terrain";
import { LowHaze } from "./lush/lowHaze";
import { LushRiver } from "./lush/water";
import { RIVER, STREAM } from "./lush/waterRuns";
import { RidgeTunnel, RiverEdgeReeds, SpringHead, MeadowFalls } from "./waterArt";
import { WhitewaterStream } from "./whitewaterArt";
import { LushGrass } from "./lush/grass";
import { MossPatches } from "./mossPatches";
import { LushForest, LushTreeClock, trunkRadius, type TreeSpec } from "./lush/trees";
import { sfx } from "../audio";
import { useGame } from "../store";
import { puffAt } from "./fx";
import { Boulder } from "./n64";
import { useDisposable } from "./useDisposable";
import { StaticMerge } from "./staticMerge";
import { VarietyTrees, TallGrassClumps } from "./meadowVariety";
import { BigLakes } from "./bigLakes";
import { RaftFleet } from "./raft";

/** Run 107: a tree trunk (about 0.6 m round) would stand in a stream, creek, pond or the moat. */
function treeWet(x: number, z: number) {
  for (const [ox, oz] of [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]] as const) {
    const px = x + ox;
    const pz = z + oz;
    if (onStreamBridge(px, pz)) continue;
    if (standingInWater(px, pz) || moatRing(px, pz) > 0.42) return true;
  }
  return false;
}

/** Keep collision — visual towers stay inside this AABB. Do not move. */
// Run 158 b24: the keep is drawn 13% wider (KEEP_SCALE), so the box grows with it (still inside the moat island).
export const KEEP_COL = { cx: 0, cz: KEEP_Z, hx: 12.9, hz: 9.2 };
/** Run 158 b24 BIG_CASTLE: the keep's draw scale (was a flat 0.92): wider and much taller, same footprint depth. */
const KEEP_SCALE: [number, number, number] = [1.04, 1.3, 0.97];
/** Towers of the castle's back wing, half sunk into the cliff behind the moat (angle from north, metres from the keep). */
// Each sits on the cliff's inner face (field-centre angle a, `off` m past the field edge), so about half of it is in
// the rock; all are inside the stretch where the cliff hugs the moat.
const CLIFF_TOWERS = [
  { a: -0.34, off: 2.2, r: 3.0, h: 31, roof: 9 },
  // The two tallest flank the North Road gate (the gap at a = 0 stays open).
  { a: -0.17, off: 2.3, r: 3.6, h: 42, roof: 14, flag: true },
  { a: 0.17, off: 2.3, r: 3.6, h: 42, roof: 14, flag: true },
  { a: 0.34, off: 2.2, r: 3.0, h: 31, roof: 9 },
].map((t) => ({ ...t, ...fieldEdgePoint(Math.PI / 2 + t.a, t.off) }));
/** Gatehouse passage half-width (keep in step with GATE_PASS_HALF in house.tsx; not imported to avoid a cycle). */
const PASS = 3.7;
/** Side wings only. The drawbridge lane (|x| < PASS) stays open through the gatehouse. */
export const JAIL_WINGS = [
  { cx: -(PASS + 3.2), cz: JAIL_Z, hx: 2.7, hz: 7.15 },
  { cx: PASS + 3.2, cz: JAIL_Z, hx: 2.7, hz: 7.15 },
];
/** @deprecated full block — the gate passage replaced it. Kept so old imports don't crash. */
export const JAIL_COL = { cx: 0, cz: JAIL_Z, hx: 9.2, hz: 8.2 };

/** The spring fountain is not placed in the meadow (MeadowFountain is unused), so nothing to push against. */
export function collideFountain(_nx?: number, _nz?: number): { x: number; z: number } | null {
  return null;
}

/** Range and ridge collision live in collideRange / collideRidge (rangeData, ridgeData). */
export function collideRanges(_nx?: number, _nz?: number): { x: number; z: number } | null {
  return null;
}

const COTTAGES: { cx: number; cz: number; hx: number; hz: number; yaw: number; s: number; brick: boolean }[] = [];

const SPRING = { cx: VX + 2, cz: VZ - 16, r: 1.7 };

export function collideKeep(nx: number, nz: number): { x: number; z: number } | null {
  if (live.house || live.doorUse) return null;
  if (!CASTLE) return collideSleepDoor(nx, nz);
  if (live.y > heightAt(KEEP_COL.cx, KEEP_COL.cz) + 5.6) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  const k = pushAabb(x, z, KEEP_COL.cx, KEEP_COL.cz, KEEP_COL.hx, KEEP_COL.hz, 0.25);
  if (k) {
    x = k.x;
    z = k.z;
    hit = true;
  }
  for (const t of CLIFF_TOWERS) {
    const dx = x - t.x;
    const dz = z - t.z;
    const d = Math.hypot(dx, dz);
    const lim = t.r * 1.15 + 0.3;
    if (d < lim && d > 1e-4) {
      x = t.x + (dx / d) * lim;
      z = t.z + (dz / d) * lim;
      hit = true;
    }
  }
  for (const w of JAIL_WINGS) {
    const j = pushAabb(x, z, w.cx, w.cz, w.hx, w.hz, 0.25);
    if (j) {
      x = j.x;
      z = j.z;
      hit = true;
    }
  }
  return hit ? { x, z } : null;
}

function lamb(color: string, extra?: { emissive?: string; emit?: number; kind?: MatKind; flat?: boolean }) {
  return stdLamb(color, extra);
}

/** Run 159: lathe profile for a bell-cast conical spire (eave flare, concave sweep to the point). */
const SPIRES = new Map<string, THREE.BufferGeometry>();
function spireGeo(r: number, h: number) {
  const k = `${r.toFixed(3)}:${h.toFixed(3)}`;
  let g = SPIRES.get(k);
  if (!g) {
    const pts: THREE.Vector2[] = [new THREE.Vector2(0.001, -0.05), new THREE.Vector2(r * 1.08, -0.05), new THREE.Vector2(r * 1.1, 0.06)];
    for (let i = 1; i <= 14; i++) {
      const t = i / 14;
      pts.push(new THREE.Vector2(Math.max(0.02, r * 0.98 * Math.pow(1 - t, 1.25)), 0.1 + t * h));
    }
    g = new THREE.LatheGeometry(pts, 24);
    SPIRES.set(k, g);
  }
  return g;
}

/** Round storybook tower: 8-sided shaft, stone bands, a crenellated overhang, a tall cone roof and a pennant. */
function Tower({
  x,
  z,
  h,
  r,
  roof = 3.4,
  warm = false,
  flag,
  bigFlag = false,
}: {
  x: number;
  z: number;
  h: number;
  r: number;
  roof?: number;
  warm?: boolean;
  flag?: string;
  bigFlag?: boolean;
}) {
  const SIDES = 8;
  const fs = bigFlag ? 4.2 : 1; // banner and pole scale
  const pf = bigFlag ? 1 : 1.7; // small pennants run longer than their pole so they read from the field
  const flagRef = useRef<THREE.Group>(null);
  const seed = x * 0.37 + z * 0.11;
  useFrame(({ clock }) => {
    const g = flagRef.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.rotation.y = 0.5 + Math.sin(t * 0.9 + seed) * 0.35 + Math.sin(t * 2.3 + seed * 2) * 0.08;
    g.rotation.z = Math.sin(t * 1.7 + seed) * 0.06;
  });
  const crenR = r * 1.14;
  const RS = 20; // Run 159: round towers (20 sides, smooth), not 8-sided flat prisms.
  const nMer = Math.max(8, Math.round((Math.PI * 2 * crenR) / 1.15));
  const spire = useMemo(() => spireGeo(r * 0.98, roof), [r, roof]);
  return (
    <group position={[x, 0, z]}>
      {/* Battered stone plinth so the tower plants into the ground. */}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 1.08, r * 1.24, 1.6, RS]} />
        {stone("#a89a84")}
      </mesh>
      <mesh position={[0, h * 0.5, 0]} castShadow>
        <cylinderGeometry args={[r * 0.94, r * 1.04, h, RS]} />
        {stone("#cbbb9e")}
      </mesh>
      {/* Run 318 GRAND_CASTLE (Payton 2026-11-26): four sloped buttresses at the foot, a painted heraldic band and a
          gold trim ring under the corbels so every tower reads grander. */}
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <mesh key={`bt${i}`} position={[Math.sin(a) * r * 1.16, 1.5 + h * 0.03, Math.cos(a) * r * 1.16]} rotation={[0, a, 0]} castShadow>
            <boxGeometry args={[r * 0.5, 3.0 + h * 0.06, r * 0.5]} />
            {stone("#a89a84")}
          </mesh>
        );
      })}
      <mesh position={[0, h * 0.86, 0]}>
        <cylinderGeometry args={[r * 1.0, r * 1.0, 0.7, RS]} />
        {lamb(flag ?? "#a8442c", { flat: true })}
      </mesh>
      <mesh position={[0, h * 0.86 - 0.42, 0]}>
        <cylinderGeometry args={[r * 1.02, r * 1.02, 0.08, RS]} />
        {lamb("#c9a227", { flat: true })}
      </mesh>
      <mesh position={[0, h * 0.86 + 0.42, 0]}>
        <cylinderGeometry args={[r * 1.02, r * 1.02, 0.08, RS]} />
        {lamb("#c9a227", { flat: true })}
      </mesh>
      {[0.36, 0.66].map((u) => (
        <mesh key={u} position={[0, h * u, 0]}>
          <cylinderGeometry args={[r * 1.03, r * 1.05, 0.26, RS]} />
          {stone("#a89880")}
        </mesh>
      ))}
      {[0.32, 0.52, 0.72].map((u, i) => (
        <group key={i} position={[0, h * u + 0.4, r * 0.93]}>
          {/* Arrow-slit window: dark lancet with a stone sill and lintel. */}
          <mesh castShadow>
            <boxGeometry args={[r * 0.2, 0.72, 0.12]} />
            {lamb("#2a2418", { emissive: warm ? "#e8a050" : "#1a1410", emit: warm ? 0.62 : 0 })}
          </mesh>
          <mesh position={[0, -0.42, 0.06]}>
            <boxGeometry args={[r * 0.34, 0.1, 0.2]} />
            {stone("#a89880")}
          </mesh>
          <mesh position={[0, 0.42, 0.04]}>
            <boxGeometry args={[r * 0.32, 0.14, 0.16]} />
            {stone("#a89880")}
          </mesh>
        </group>
      ))}
      {[-0.7, 0.7].map((s, i) => (
        <mesh key={`s${i}`} position={[Math.sin(s) * r * 0.97, h * 0.48, Math.cos(s) * r * 0.97]} rotation={[0, s, 0]}>
          <boxGeometry args={[0.12, 0.42, 0.08]} />
          {lamb("#2a2418", { emissive: warm ? "#d48840" : "#000", emit: warm ? 0.4 : 0 })}
        </mesh>
      ))}
      {/* Machicolated overhang: a ring of stepped corbels carries the wider parapet. */}
      {Array.from({ length: nMer }, (_, i) => {
        const a = (i / nMer) * Math.PI * 2;
        return (
          <group key={`c${i}`} position={[Math.sin(a) * r * 1.0, h - 0.62, Math.cos(a) * r * 1.0]} rotation={[0, a, 0]}>
            <mesh position={[0, 0, 0.06]}>
              <boxGeometry args={[0.26, 0.34, 0.22]} />
              {stone("#b8a888")}
            </mesh>
            <mesh position={[0, 0.24, 0.14]}>
              <boxGeometry args={[0.28, 0.2, 0.3]} />
              {stone("#b8a888")}
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, h - 0.1, 0]} castShadow>
        <cylinderGeometry args={[crenR, crenR * 0.98, 0.7, RS]} />
        {stone("#b8a888")}
      </mesh>
      {Array.from({ length: nMer }, (_, i) => {
        const a = ((i + 0.5) / nMer) * Math.PI * 2;
        return (
          <mesh key={`m${i}`} position={[Math.sin(a) * crenR * 0.92, h + 0.55, Math.cos(a) * crenR * 0.92]} rotation={[0, a, 0]} castShadow>
            <boxGeometry args={[((Math.PI * 2 * crenR) / nMer) * 0.55, 0.66, 0.34]} />
            {stone("#c4b496")}
          </mesh>
        );
      })}
      {/* Bell-cast spire: flares out over the parapet, then curves up to the point; tiled. */}
      <mesh geometry={spire} position={[0, h + 0.3, 0]} castShadow>
        {tile("#c45c38")}
      </mesh>
      <mesh position={[0, h + 0.35 + roof + 0.5 * fs, 0]} scale={[1, fs, 1]}>
        <cylinderGeometry args={[0.05, 0.05, 1.2, 4]} />
        {lamb("#4a3a2a")}
      </mesh>
      {flag ? (
        // Run 51: the pennant hangs from the pole and swings in the wind (was a rigid 1 m wedge that read as a dot).
        <group ref={flagRef} userData={{ live: true }} position={[0, h + 0.35 + roof + 0.9 * fs, 0]}>
          <mesh position={[0.5 * fs * pf, 0, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[fs * pf, fs * pf, 0.25 * fs]}>
            <coneGeometry args={[0.28, 1.0, 3]} />
            {lamb(flag, { flat: true })}
          </mesh>
        </group>
      ) : (
        <mesh position={[0, h + 0.35 + roof + 1.12, 0]}>
          <octahedronGeometry args={[0.16, 0]} />
          {lamb("#c9a227", { flat: true })}
        </mesh>
      )}
    </group>
  );
}

/**
 * A continuous crenellated parapet round a rectangle (merlon every 2 x 0.52 m with a crenel between), one
 * InstancedMesh per run. Corners are left to the towers.
 */
function Battlements({ x, z, w, d, y, corner = 1.7 }: { x: number; z: number; w: number; d: number; y: number; corner?: number }) {
  const spots = useMemo(() => {
    const out: [number, number][] = [];
    const step = 1.04;
    const ix = w / 2 - 0.26;
    const iz = d / 2 - 0.26;
    for (let t = -ix + corner; t <= ix - corner + 1e-6; t += step) out.push([x + t, z - iz], [x + t, z + iz]);
    for (let t = -iz + corner; t <= iz - corner + 1e-6; t += step) out.push([x - ix, z + t], [x + ix, z + t]);
    return out;
  }, [x, z, w, d, corner]);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    spots.forEach(([px, pz], i) => {
      o.position.set(px, y, pz);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [spots, y]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, spots.length]} castShadow>
      <boxGeometry args={[0.52, 0.78, 0.52]} />
      {stone("#b8a888")}
    </instancedMesh>
  );
}

function Win({ x, y, z, w = 0.62, h = 0.78 }: { x: number; y: number; z: number; w?: number; h?: number }) {
  return (
    <mesh position={[x, y, z]} castShadow>
      <boxGeometry args={[w, h, 0.12]} />
      {lamb("#2a2418", { emissive: "#e8a060", emit: 0.5 })}
    </mesh>
  );
}

/** Storybook castle at keep-hall. Collision AABB is KEEP_COL — do not enlarge. */
export function MeadowKeep() {
  const y = heightAt(0, KEEP_Z);
  const flags = useRef<(THREE.Mesh | null)[]>([]);
  const keep = useRef<THREE.Group>(null);
  useNightGrade(keep);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    flags.current.forEach((m, i) => {
      if (m) m.rotation.y = Math.sin(t * 1.4 + i) * 0.18;
    });
  });
  return (
    <group ref={keep} position={[0, y, KEEP_Z]} scale={KEEP_SCALE}>
      {/* Run 107 (iPad perf): the keep's ~300 static parts bake into a few draw calls; flags and torches stay live. */}
      <StaticMerge>
      {[-10.2, -2.3, 2.3, 10.2].map((x) => (
        <WallTorch key={`wt${x}`} x={x} y={4.7} z={-8.2} />
      ))}
      <mesh position={[0, -1.15, 0]} receiveShadow>
        <boxGeometry args={[26.4, 2.8, 18.6]} />
        {stone("#8a8478")}
      </mesh>
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[25.2, 0.42, 17.2]} />
        {stone("#9a9488")}
      </mesh>
      <mesh position={[0, 3.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[24.4, 6.4, 16.4]} />
        {stone("#d8cbb4")}
      </mesh>
      <mesh position={[0, 6.55, 0]} receiveShadow>
        <boxGeometry args={[25.4, 0.42, 17.4]} />
        {stone("#c4b49a")}
      </mesh>
      <mesh position={[0, 9.4, -1.4]} castShadow>
        <boxGeometry args={[11.6, 8.8, 9.2]} />
        {stone("#e4d8c4")}
      </mesh>
      <mesh position={[0, 14.0, -1.4]} receiveShadow>
        <boxGeometry args={[12.4, 0.38, 10.0]} />
        {stone("#c4b49a")}
      </mesh>
      {/* Run 159: the keep hall's roof is a real tiled gable (roofGeo), set inside the parapet walk. */}
      <mesh geometry={roofGeo(11.0, 8.0, "#b4583a", "stone")} material={roofMaterial()} position={[0, 11.43, -1.4]} castShadow />
      <Battlements x={0} z={-1.4} w={12.4} d={10.0} y={14.35} corner={0.5} />
      <Battlements x={0} z={0} w={25.4} d={17.4} y={6.92} />
      <mesh position={[0, 3.15, 8.42]} castShadow>
        <boxGeometry args={[4.2, 5.2, 0.5]} />
        {lamb("#5a4030")}
      </mesh>
      <mesh position={[0, 2.45, 8.72]}>
        <boxGeometry args={[1.7, 3.2, 0.18]} />
        {lamb("#3a2818")}
      </mesh>
      <mesh position={[0, 3.85, 8.8]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.07, 1.25, 6]} />
        {lamb("#c9a227")}
      </mesh>
      <mesh position={[0, 5.2, 8.64]}>
        <boxGeometry args={[1.15, 1.35, 0.12]} />
        {lamb("#2a2018", { emissive: "#e09040", emit: 0.75 })}
      </mesh>
      <mesh position={[0, 3.4, -8.42]} castShadow>
        <boxGeometry args={[5.6, 4.4, 0.4]} />
        {stone("#c8b8a0")}
      </mesh>
      <mesh position={[0, 2.35, -8.68]}>
        <boxGeometry args={[2.55, 3.1, 0.2]} />
        {lamb("#3a2818")}
      </mesh>
      {[-8.6, -4.3, 0, 4.3, 8.6].map((x) => (
        <Win key={`ss${x}`} x={x} y={3.55} z={-8.32} />
      ))}
      {[-8.4, -2.8, 2.8, 8.4].map((x) => (
        <Win key={`n${x}`} x={x} y={3.35} z={8.32} />
      ))}
      {[-3.6, 0, 3.6].map((x) => (
        <Win key={`u${x}`} x={x} y={10.4} z={-5.9} w={0.7} h={0.9} />
      ))}
      {[-5.2, 5.2].map((z) =>
        [-12.2, 12.2].map((x) =>
          [2.1, 4.0].map((yy) => (
            <mesh key={`w${x}${z}${yy}`} position={[x, yy, z]} castShadow>
              <boxGeometry args={[0.12, 0.82, 0.62]} />
              {lamb("#2a2418", { emissive: "#d48840", emit: 0.48 })}
            </mesh>
          )),
        ),
      )}
      {[-1, 1].map((s, i) => (
        <group key={i} position={[s * 2.4, 5.4, 6.85]} userData={{ live: true }}>
          <mesh ref={(el) => { flags.current[i] = el; }}>
            <planeGeometry args={[1.15, 1.55]} />
            <meshLambertMaterial color={i ? "#3a5a88" : "#c45c38"} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      <Tower x={-12.4} z={6.15} h={13.2} r={2.12} roof={4.2} warm />
      <Tower x={12.4} z={6.15} h={13.2} r={2.12} roof={4.2} warm />
      <Tower x={-13.15} z={-6.35} h={18.4} r={2.52} roof={6.0} warm flag="#3a5a88" />
      <Tower x={13.15} z={-6.35} h={18.4} r={2.52} roof={6.0} warm flag="#3a5a88" />
      {/* Tall terracotta spire (roof 7.4 -> 18): the paddock hill crest hid the keep from spawn; the spire and its
          banner now clear it (probe _spawnsight). Visual only; collision is the keep box. */}
      <Tower x={0} z={-7.15} h={24.6} r={2.82} roof={18} warm flag="#c9a227" bigFlag />
      {/* Long house banners on the gate face, toward the village. */}
      {[-7.2, 7.2].map((bx) => (
        <group key={`hb${bx}`} position={[bx, 4.1, -8.34]}>
          <mesh>
            <boxGeometry args={[1.4, 3.4, 0.06]} />
            {lamb("#2f4f86", { flat: true })}
          </mesh>
          <mesh position={[0, -1.95, 0]} rotation={[0, 0, Math.PI]}>
            <coneGeometry args={[0.7, 0.6, 3]} />
            {lamb("#2f4f86", { flat: true })}
          </mesh>
          <mesh position={[0, 0.3, -0.05]}>
            <octahedronGeometry args={[0.38, 0]} />
            {lamb("#d8b040", { flat: true })}
          </mesh>
          <mesh position={[0, 1.78, 0.02]}>
            <boxGeometry args={[1.7, 0.14, 0.14]} />
            {lamb("#5a4030")}
          </mesh>
        </group>
      ))}
      <Tower x={-6.2} z={-1.15} h={16.2} r={1.82} roof={4.8} warm />
      <Tower x={6.2} z={-1.15} h={14.8} r={1.7} roof={4.4} warm />
      {/* Run 318 GRAND_CASTLE: corner quoins up the keep, a pointed stone arch round the front door, gold-trimmed
          crest shield over it. */}
      {[-12.2, 12.2].map((qx) =>
        [-8.2, 8.2].map((qz) =>
          Array.from({ length: 6 }, (_, k) => (
            <mesh key={`q${qx}${qz}${k}`} position={[qx + (k % 2 ? 0.1 : -0.1) * Math.sign(qx), 0.5 + k * 1.05, qz + (k % 2 ? 0.1 : -0.1) * Math.sign(qz)]}>
              <boxGeometry args={[k % 2 ? 0.9 : 0.62, 0.95, k % 2 ? 0.62 : 0.9]} />
              {stone(k % 2 ? "#bfae92" : "#cdbfa4")}
            </mesh>
          )),
        ),
      )}
      {[-1.5, 1.5].map((ax) => (
        <mesh key={`ja${ax}`} position={[ax * 1.0, 2.6, 8.7]} castShadow>
          <boxGeometry args={[0.5, 5.2, 0.4]} />
          {stone("#b8a888")}
        </mesh>
      ))}
      <mesh position={[0, 5.45, 8.7]} castShadow>
        <boxGeometry args={[3.5, 0.5, 0.4]} />
        {stone("#b8a888")}
      </mesh>
      <mesh position={[0, 6.1, 8.7]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.42, 0.42, 0.1, 5]} />
        {lamb("#c9a227", { flat: true })}
      </mesh>
      {[-1, 0, 1].map((i) => (
        <mesh key={i} position={[0, 0.2 + i * 0.16, 7.55 + i * 0.48]} receiveShadow>
          <boxGeometry args={[4.6 - i * 0.28, 0.2, 1.1]} />
          {stone("#b8a888")}
        </mesh>
      ))}
      <pointLight position={[0, 6.2, 7.0]} color="#e8a050" intensity={4.2} distance={16} />
      <pointLight position={[-8.4, 11.2, 5.4]} color="#e09040" intensity={3.2} distance={10} />
      <pointLight position={[8.4, 11.2, 5.4]} color="#e09040" intensity={3.2} distance={10} />
      </StaticMerge>
    </group>
  );
}

/** Night factor for the castle: 0 by day, 1 once full dark (smoothstep over the dusk ramp). */
function castleNight() {
  const d = Math.max(0, Math.min(1, (live.dusk - 0.32) / 0.5));
  return d * d * (3 - 2 * d);
}

const COOL = new THREE.Color(0.5, 0.56, 0.74);
/**
 * At night the castle stone goes darker and cooler so the torch and window glow carries the warmth.
 * The group's materials are cloned once (lamb() shares them with the rest of the meadow) and their base
 * colours tinted by the night factor; lit windows and flames (emissive) are left alone.
 */
function useNightGrade(group: React.RefObject<THREE.Group | null>) {
  const mats = useRef<{ m: THREE.MeshLambertMaterial; base: THREE.Color }[] | null>(null);
  const shown = useRef(-1);
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    if (!mats.current) {
      const list: { m: THREE.MeshLambertMaterial; base: THREE.Color }[] = [];
      const seen = new Map<THREE.Material, THREE.Material>();
      g.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || Array.isArray(mesh.material)) return;
        if (mesh.userData.noGrade) return;
        const m = mesh.material as THREE.MeshLambertMaterial;
        if (!m || !m.color || m.transparent) return;
        if (m.emissive && m.emissiveIntensity > 0.2 && m.emissive.getHex() !== 0) return;
        let c = seen.get(m) as THREE.MeshLambertMaterial | undefined;
        if (!c) {
          c = m.clone();
          // clone() drops the shader patch (castle masonry, Run 159); carry it over.
          c.onBeforeCompile = m.onBeforeCompile;
          c.customProgramCacheKey = m.customProgramCacheKey;
          seen.set(m, c);
          list.push({ m: c, base: m.color.clone() });
        }
        mesh.material = c;
      });
      mats.current = list;
    }
    const n = castleNight();
    if (Math.abs(n - shown.current) < 0.01) return;
    shown.current = n;
    for (const { m, base } of mats.current) {
      m.color.copy(base).lerp(_tint.copy(base).multiply(COOL), n);
    }
  });
}
const _tint = new THREE.Color();

/** Iron wall sconce: a small flame and a warm wash on the stone behind it, lit from dusk (no real light). */
function WallTorch({ x, y, z }: { x: number; y: number; z: number }) {
  const flame = useRef<THREE.Group>(null);
  const wash = useRef<THREE.MeshBasicMaterial>(null);
  const tex = useMemo(() => glowTex(), []);
  useFrame(({ clock }) => {
    const n = castleNight();
    const t = clock.elapsedTime + x;
    if (flame.current) {
      flame.current.visible = n > 0.05;
      const f = 0.85 + Math.sin(t * 11) * 0.1 + Math.sin(t * 23) * 0.06;
      flame.current.scale.set(1, f, 1);
    }
    if (wash.current) wash.current.opacity = n * (0.55 + Math.sin(t * 9) * 0.05);
  });
  return (
    <group position={[x, y, z]} userData={{ live: true }}>
      <mesh position={[0, -0.05, -0.32]} rotation={[-0.5, 0, 0]} userData={{ noGrade: true }}>
        <boxGeometry args={[0.1, 0.1, 0.6]} />
        {lamb("#2a2622")}
      </mesh>
      <mesh position={[0, 0.2, -0.52]} userData={{ noGrade: true }}>
        <cylinderGeometry args={[0.16, 0.1, 0.22, 6]} />
        {lamb("#2a2622")}
      </mesh>
      <group ref={flame} position={[0, 0.3, -0.52]}>
        <mesh position={[0, 0.26, 0]}>
          <coneGeometry args={[0.15, 0.52, 6]} />
          <meshBasicMaterial color="#ff8a2a" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.2, -0.03]}>
          <coneGeometry args={[0.08, 0.34, 5]} />
          <meshBasicMaterial color="#ffe08a" toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[0, 0.35, -0.24]} renderOrder={2}>
        <planeGeometry args={[3.4, 3.8]} />
        <meshBasicMaterial
          ref={wash}
          map={tex}
          color="#ff9a48"
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

let glowTexCache: THREE.Texture | null = null;
function glowTex() {
  if (glowTexCache) return glowTexCache;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTexCache = new THREE.CanvasTexture(c);
  return glowTexCache;
}

function GateMouth({ z }: { z: number }) {
  const stones = 9;
  // Run 148 PERF_MERGE: the gate arch never moves; bake it.
  return (
    <StaticMerge>
      {[-1, 1].map((s) => (
        <mesh key={`jamb${s}`} position={[s * (PASS + 0.42), 3.0, z]} castShadow>
          <boxGeometry args={[0.9, 6.0, 1.0]} />
          {stone("#b7a78e")}
        </mesh>
      ))}
      {Array.from({ length: stones }, (_, i) => {
        const a = Math.PI * (1 - i / (stones - 1));
        const rad = PASS + 0.1;
        const x = Math.cos(a) * rad;
        const y = 5.8 + Math.sin(a) * rad * 0.36;
        return (
          <mesh key={i} position={[x, y, z]} rotation={[0, 0, a - Math.PI / 2]} castShadow>
            <boxGeometry args={[1.32, 0.62, 1.05]} />
            {stone(i === (stones >> 1) ? "#d4c6a6" : "#b7a78e")}
          </mesh>
        );
      })}
      {[-1, 1].map((s) => (
        <mesh key={`leaf${s}`} position={[s * (PASS + 0.05), 2.3, z]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <boxGeometry args={[1.6, 4.4, 0.14]} />
          {lamb("#6e5038", { kind: "wood", flat: true })}
        </mesh>
      ))}
    </StaticMerge>
  );
}

/**
 * Run 158 b24 BIG_CASTLE: the castle's back wing grows out of the cliff behind the moat: five round towers half sunk
 * in the rock face (the tallest, with the big banner, straight behind the keep) joined by curtain walls running into
 * the cliff top, so the castle reads as one huge building set into the mountain. Solid (collideKeep).
 */
/**
 * Run 158 b24b (Payton: from the other side of the boundary wall you must NOT see the castle): the castle, its back
 * wing, moat, yard and gatehouse are drawn only while the hero is inside Oakstead Field's rock wall (up to the middle
 * of a gate's cut). Anywhere outside - the North Road, the pocket behind the cliff, the meadows, high ground - it is
 * simply not there, so no tower can poke over the rock.
 */
function InsideCastleWall({ children }: { children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    // Run 425 OPEN_FIELD: no wall hides it now; it shows from as far as the castle does.
    if (g.current) g.current.visible = castleFieldD(live.x, live.z) < CASTLE_FIELD.r + 150;
  });
  return <group ref={g}>{children}</group>;
}

export function CliffWing() {
  const y = heightAt(0, KEEP_Z + 40);
  const g = useRef<THREE.Group>(null);
  useNightGrade(g);
  return (
    <group ref={g} position={[0, y, 0]}>
      {CLIFF_TOWERS.map((t, i) => (
        <Tower key={i} x={t.x} z={t.z} h={t.h} r={t.r} roof={t.roof} warm flag={t.flag ? "#c9a227" : "#3a5a88"} bigFlag={t.flag} />
      ))}
      <StaticMerge>
        {CLIFF_TOWERS.slice(0, -1).map((t, i) => {
          const n = CLIFF_TOWERS[i + 1]!;
          if (t.a < 0 && n.a > 0) return null; // the North Road gate gap
          const mx = (t.x + n.x) / 2;
          const mz = (t.z + n.z) / 2;
          const len = Math.hypot(n.x - t.x, n.z - t.z);
          const yaw = Math.atan2(n.x - t.x, n.z - t.z) + Math.PI / 2;
          const wh = 23; // crest of the cliff: the walls run into the rock, only their battlements show on top
          return (
            <group key={i} position={[mx, 0, mz]} rotation={[0, yaw, 0]}>
              <mesh position={[0, wh / 2, 2.6]} castShadow>
                <boxGeometry args={[len, wh, 3.2]} />
                {stone("#c8b8a0")}
              </mesh>
              <mesh position={[0, wh + 0.3, 2.6]}>
                <boxGeometry args={[len + 0.4, 0.6, 3.8]} />
                {stone("#b4a488")}
              </mesh>
              {Array.from({ length: Math.floor(len / 1.1) }, (_, k) => (
                <mesh key={k} position={[-len / 2 + 0.55 + k * 1.1, wh + 0.95, 1.2]}>
                  <boxGeometry args={[0.6, 0.7, 0.5]} />
                  {stone("#c4b49a")}
                </mesh>
              ))}
            </group>
          );
        })}
      </StaticMerge>
    </group>
  );
}

export function MeadowJail() {
  const y = heightAt(0, JAIL_Z);
  const jail = useRef<THREE.Group>(null);
  useNightGrade(jail);
  const wing = (side: number) => {
    const x = side * (PASS + 3.25);
    return (
      <group key={side}>
        <mesh position={[x, -0.85, 0]} receiveShadow>
          <boxGeometry args={[5.3, 2.1, 14.2]} />
          {stone("#8a8478")}
        </mesh>
        <mesh position={[x, 3.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.7, 6.8, 11.4]} />
          {stone("#d4c8b4")}
        </mesh>
        <mesh position={[x, 6.92, 0]}>
          <boxGeometry args={[5.05, 0.28, 12.0]} />
          {stone("#c4b49a")}
        </mesh>
        <Battlements x={x} z={0} w={5.05} d={12.0} y={7.2} corner={1.5} />
        <Win x={x + side * 0.2} y={3.6} z={side > 0 ? 5.85 : -5.85} w={0.55} h={0.7} />
        <Win x={x + side * 0.2} y={3.6} z={side > 0 ? -5.85 : 5.85} w={0.55} h={0.7} />
      </group>
    );
  };
  return (
    <group ref={jail} position={[0, y, JAIL_Z]}>
      <StaticMerge>
      {wing(-1)}
      {wing(1)}
      {[-(PASS + 1.7), PASS + 1.7].map((x) => (
        <WallTorch key={`jt${x}`} x={x} y={4.2} z={-5.7} />
      ))}
      <Tower x={-(PASS + 4.2)} z={-5.0} h={11.8} r={1.7} roof={3.4} warm />
      <Tower x={PASS + 4.2} z={-5.0} h={11.8} r={1.7} roof={3.4} warm />
      <Tower x={-(PASS + 4.0)} z={5.0} h={10.2} r={1.5} roof={3.0} warm />
      <Tower x={PASS + 4.0} z={5.0} h={10.2} r={1.5} roof={3.0} warm />
      {/* Through-arch: the drawbridge lands here and the courtyard is the other side. No portcullis spikes. */}
      <GateMouth z={-6.35} />
      <GateMouth z={6.35} />
      {[0.2, 0.45, 0.7].map((t) => (
        <mesh key={`beam${t}`} position={[0, 6.1, -5.2 + t * 10.4]} castShadow>
          <boxGeometry args={[PASS * 2 + 0.3, 0.3, 0.36]} />
          {lamb("#5c4030", { kind: "wood", flat: true })}
        </mesh>
      ))}
      {[-2.6, -1.3, 0, 1.3, 2.6].map((x) =>
        [-2, 0, 2].map((z) => (
          <mesh key={`fl${x}${z}`} position={[x, 0.05, z]} receiveShadow>
            <boxGeometry args={[0.85, 0.08, 0.7]} />
            {stone("#9a9080")}
          </mesh>
        )),
      )}
      {[7.4, 9.1, 10.8].map((z, i) => (
        <mesh key={`yard${z}`} position={[0, 0.05, z]} receiveShadow>
          <boxGeometry args={[5.8 - i * 0.45, 0.08, 1.15]} />
          {stone("#b8a888")}
        </mesh>
      ))}
      </StaticMerge>
    </group>
  );
}

/** The river and its feeder share the carve's centre-lines, so water fills every metre of channel. */
export function MeadowRiver() {
  return (
    <group>
      <LushRiver pts={RIVER} w={7.0} bank={0.45} meetGorge />
      <LushRiver pts={STREAM} w={3.9} bank={0.4} join />
      <SpringHead pts={RIVER} half={3.35} bank={0.45} />
      <SpringHead pts={STREAM} half={1.85} bank={0.4} />
      {/* The river leaves the heartland through the ridge: a tunnel in, a tunnel out. */}
      <RidgeTunnel pts={RIVER} half={3.5} bank={0.45} off={-12.6} />
      <RidgeTunnel pts={RIVER} half={3.5} bank={0.45} off={12.2} out />
      <MeadowFalls />
      <WhitewaterStream />
      <RiverEdgeReeds />
    </group>
  );
}

function Hill({ x, z, r, h, color }: { x: number; z: number; r: number; h: number; color: string }) {
  return (
    <mesh position={[x, heightAt(x, z) + h * 0.16, z]} scale={[1, h / r, 1]}>
      <sphereGeometry args={[r, 7, 5]} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

export function DistantMountains() {
  const far = [
    { x: -320, z: 560, r: 160, h: 78, c: "#8a9aa6" },
    { x: -40, z: 620, r: 190, h: 92, c: "#7a8c9a" },
    { x: 260, z: 580, r: 170, h: 82, c: "#8494a2" },
    { x: 480, z: 420, r: 140, h: 64, c: "#90a0aa" },
    { x: -520, z: 380, r: 150, h: 70, c: "#7e8e98" },
    { x: 80, z: 700, r: 210, h: 98, c: "#748890" },
    { x: -180, z: -640, r: 150, h: 68, c: "#8898a2" },
    { x: 140, z: -680, r: 170, h: 76, c: "#7c8c96" },
    { x: 420, z: -520, r: 130, h: 58, c: "#8a98a0" },
    { x: -460, z: -480, r: 140, h: 62, c: "#809098" },
    { x: 620, z: 80, r: 150, h: 66, c: "#8696a0" },
    { x: -640, z: 40, r: 155, h: 70, c: "#7a8a94" },
  ];
  const mid = [
    { x: -62, z: VZ + 78, r: 36, h: 16, c: "#5a7040" },
    { ...vPull(8, VZ + 92), r: 42, h: 20, c: "#4e6838" },
    { x: 68, z: VZ + 82, r: 34, h: 15, c: "#627848" },
    { x: -18, z: VZ + 108, r: 38, h: 18, c: "#546c3c" },
    { x: 42, z: VZ + 118, r: 32, h: 14, c: "#5c7444" },
    { x: 268, z: 18, r: 48, h: 18, c: "#5a7040" },
    { x: -248, z: 52, r: 44, h: 16, c: "#4e6838" },
    { x: 148, z: 252, r: 50, h: 20, c: "#546c3c" },
    { x: -172, z: 236, r: 46, h: 17, c: "#627848" },
    { x: -48, z: -328, r: 46, h: 16, c: "#5c7444" },
  ];
  return (
    <group>
      {mid.map((h, i) => (
        <mesh key={`m${i}`} position={[h.x, fieldHeight(h.x, h.z) + h.h * 0.22, h.z]} scale={[1, h.h / h.r, 1]}>
          <sphereGeometry args={[h.r, 8, 6]} />
          <meshLambertMaterial color={h.c} />
        </mesh>
      ))}
      {far.map((h, i) => (
        <mesh key={`f${i}`} position={[h.x, 14 + h.h * 0.22, h.z]} scale={[1, h.h / h.r, 1]}>
          <sphereGeometry args={[h.r, 9, 6]} />
          <meshLambertMaterial color={h.c} />
        </mesh>
      ))}
    </group>
  );
}

function Sheep({ s: sh, seed }: { s: SheepBrain; seed: number }) {
  const g = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const legs = useRef<THREE.Group>(null);
  const id = `m${seed}`;
  const gait = useRef(seed);
  useFrame((_, dt) => {
    if (!g.current) return;
    const gx = sh.x;
    const gz = sh.z;
    g.current.position.set(gx, heightAt(gx, gz), gz);
    g.current.rotation.y = sh.yaw;
    // Head down to the grass while grazing (with a slow chew nod), level when walking or shying.
    if (head.current) {
      head.current.rotation.x = sh.head * (0.62 + Math.sin(gait.current * 0.7) * 0.06) - 0.12;
      head.current.position.y = 0.58 - sh.head * 0.3;
      head.current.position.z = 0.62 + sh.head * 0.08;
    }
    live.sheep[id] = { x: gx, z: gz, r: 0.62 };
    gait.current += dt * (1 + sh.speed * 9);
    if (legs.current) {
      const amp = Math.min(0.7, sh.speed * 0.9);
      const step = Math.sin(gait.current) * amp;
      legs.current.children.forEach((c, i) => {
        c.rotation.x = (i === 0 || i === 3 ? 1 : -1) * step;
      });
    }
  });
  return (
    <group ref={g} position={[sh.x, heightAt(sh.x, sh.z), sh.z]} scale={1.55}>
      <GroundBlob radius={0.55} opacity={0.28} />
      <SheepModel headRef={head} legsRef={legs} />
    </group>
  );
}

export function MeadowSheep() {
  const flock = useMemo(() => {
    const cx = PADDOCK.x;
    const cz = PADDOCK.z;
    // Ring the rails so the horse in the middle of the pen is not buried in wool.
    return [
      { x: cx + 4.4, z: cz - 3.6, s: 1 },
      { x: cx - 4.6, z: cz + 2.4, s: 2 },
      { x: cx + 1.6, z: cz + 4.4, s: 3 },
      { x: cx + 4.8, z: cz + 1.2, s: 4 },
      { x: cx - 4.8, z: cz - 3.2, s: 5 },
      { x: cx - 1.8, z: cz - 4.6, s: 6 },
      { x: cx + 4.2, z: cz - 1.2, s: 8 },
      { x: cx - 3.4, z: cz + 4.5, s: 12 },
    ];
  }, []);
  const brains = useMemo(() => flock.map((q) => makeSheep(q.x, q.z, PADDOCK.x, PADDOCK.z, 5.4, q.s * 1.7)), [flock]);
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.1);
    const hx = live.horseX;
    const hz = live.horseZ;
    stepFlock(brains, dt, live.house ? null : { x: live.x, z: live.z, speed: live.groundSpeed, mounted: live.mounted }, (x, z) => {
      let p: { x: number; z: number } | null = collideHouses(x, z, "meadow", true);
      // Keep clear of the horse standing in the pen.
      if (hx != null && hz != null && !live.mounted) {
        const qx = (p ? p.x : x) - hx;
        const qz = (p ? p.z : z) - hz;
        const d = Math.hypot(qx, qz);
        if (d < 1.7 && d > 1e-4) p = { x: hx + (qx / d) * 1.7, z: hz + (qz / d) * 1.7 };
      }
      return p;
    });
  });
  return (
    <group>
      {flock.map((s, i) => (
        <Sheep key={s.s} s={brains[i]!} seed={s.s * 1.7} />
      ))}
    </group>
  );
}

const henSolid = (x: number, z: number) => {
  let p: { x: number; z: number } | null = null;
  const h = collideHouses(x, z, "meadow", true);
  if (h) p = h;
  const v = collideVillage(p ? p.x : x, p ? p.z : z);
  if (v) p = v;
  return p;
};

function Chicken({ x, z, seed }: { x: number; z: number; seed: number }) {
  const g = useRef<THREE.Group>(null);
  const pose = useRef<HenPose>({ peck: 0, look: 0, flap: 0, moving: 0 });
  const id = `c${seed}`;
  const hits = useRef(0);
  const cool = useRef(0);
  const hen = useRef(makeHen(x, z, 2.4, seed, seed));
  useFrame(({ clock }, dt0) => {
    if (!g.current) return;
    const dt = Math.min(dt0, 0.1);
    cool.current = Math.max(0, cool.current - dt);
    if (live.carry === "cucco" && live.carryId === id) {
      g.current.visible = false;
      live.chickens[id] = { x: live.x, z: live.z, r: HEN_R };
      return;
    }
    g.current.visible = true;
    const h = hen.current;
    const angry = live.cuccoRage > 0;
    let gx: number;
    let gz: number;
    let yaw: number;
    if (angry) {
      // The rage swarm (story gag) keeps its chase: circle the hero and peck.
      const t = clock.elapsedTime * 2.4 + seed;
      const dx = live.x - h.x;
      const dz = live.z - h.z;
      const d = Math.hypot(dx, dz) || 1;
      gx = live.x - (dx / d) * 0.85 + Math.sin(t * 3) * 0.4;
      gz = live.z - (dz / d) * 0.85 + Math.cos(t * 3) * 0.4;
      yaw = Math.atan2(live.x - gx, live.z - gz);
      if (d < 1.15 && cool.current <= 0) {
        cool.current = 0.32;
        useGame.getState().hurtField(4, true);
        sfx.crow();
      }
      h.flap = 1;
      h.x = gx;
      h.z = gz;
    } else {
      // Back from a rage chase far from home: walk back in from the edge of the yard.
      if (Math.hypot(h.x - h.homeX, h.z - h.homeZ) > h.homeR * 2) {
        h.x = h.homeX + (h.x - h.homeX) * 0.2;
        h.z = h.homeZ + (h.z - h.homeZ) * 0.2;
      }
      const sense = live.house ? null : { x: live.x, z: live.z, speed: live.groundSpeed, mounted: live.mounted };
      const wasFlee = h.st === "flee";
      stepHen(h, dt, sense, henSolid, henChasers);
      // Run 177 ANIMAL_CALM probe: expose nearest-hen chase / flee for screenshots/_r177calm.mjs
      if (typeof window !== "undefined") {
        const w = window as Window & { __henDebug?: { chased: number; st: string; d: number } };
        const dHero = Math.hypot(h.x - live.x, h.z - live.z);
        const prev = w.__henDebug;
        const chased = (prev?.chased ?? 0) + (!wasFlee && h.st === "flee" ? 1 : 0);
        if (!prev || dHero <= (prev.d ?? 99) + 0.05 || h.st === "flee") {
          w.__henDebug = { chased, st: h.st, d: dHero };
        } else if (prev) {
          w.__henDebug = { ...prev, chased };
        }
      }
      if (h.burst) {
        spawnFeathers(h.x, heightAt(h.x, h.z) + 0.45, h.z, h.burst);
        sfx.crow();
      }
      gx = h.x;
      gz = h.z;
      yaw = h.yaw;
    }
    g.current.position.set(gx, heightAt(gx, gz) + h.hop, gz);
    g.current.rotation.y = yaw;
    pose.current.peck = h.peck;
    pose.current.look = h.look;
    pose.current.moving = angry ? 1 : Math.min(1, h.moving / 1.2);
    live.chickens[id] = { x: gx, z: gz, r: HEN_R };
    pose.current.flap = angry ? 1 : h.flap;
    if (live.slash && !angry && cool.current <= 0) {
      if (Math.hypot(live.slash.x - gx, live.slash.z - gz) < 1.6) {
        cool.current = 0.35;
        hits.current += 1;
        sfx.swing();
        h.st = "idle";
        h.cool = 0;
        stepHen(h, 0, { x: live.x, z: live.z, speed: 99, mounted: false }, henSolid);
        if (h.burst) spawnFeathers(gx, heightAt(gx, gz) + 0.45, gz, h.burst);
        // Run 502 HEN_FX (NUM-58): two hits lay eggs, the third crows and the swarm comes (henFx.tsx).
        henStruck(id, gx, gz);
      }
    }
  });
  return (
    <group ref={g} position={[x, heightAt(x, z), z]}>
      <ChickenModel look={henLookFor(seed)} pose={pose.current} seed={seed} />
    </group>
  );
}

const kidYards: { x: number; z: number }[] = [];
export function MeadowChickens() {
  const flock = useMemo(() => {
    const yards = [
      vWorld(0, -50),
      vWorld(-24, -66),
      vWorld(24, -66),
      vWorld(-14, -74),
    ];
    kidYards.length = 0;
    kidYards.push(yards[0]!, yards[2]!);
    const list: { x: number; z: number; s: number }[] = [];
    let s = 1;
    for (const y of yards) {
      list.push(
        { x: y.x + 2.4, z: y.z + 6.2, s: s++ },
        { x: y.x - 1.8, z: y.z + 5.4, s: s++ },
      );
    }
    return list;
  }, []);
  return (
    <group>
      {flock.map((c) => (
        <Chicken key={c.s} x={c.x} z={c.z} seed={c.s * 2.1} />
      ))}
      <HenFeathers />
      {/* Run 555 (Kal): the hen you carry flaps over your head; Oakstead kids chase the yard hens; wild horses on the plains. */}
      <HeldChicken />
      <HenKids yards={kidYards} solid={henSolid} />
      <WildHorses />
    </group>
  );
}

function seeded(n: number) {
  let x = n;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

// No grass through house floors, terrace cottages or the keep and its wall foot. setBareBoxes existed but was
// never called, so grass grew under (and, from inside, through) every meadow house.
setBareBoxes([
  ...HOUSES.filter((h) => h.world === "meadow" && houseLive(h) && h.id !== "yours").map((h) => {
    const { w, d } = houseSize(h);
    // Run 476 TERRACE_DRESS: hill-town cottages keep their bare box inside the walls, so grass grows on the terrace
    // right up to the house instead of a bare brown dirt square around it.
    const site = (h as { site?: string }).site;
    const hill = site === "village" || site === "magic" || site === "haunt" ? HILL_ON[site] : false;
    const m = hill ? -0.12 : 0.3;
    return { x: h.x, z: h.z, hx: w * 0.5 + m, hz: d * 0.5 + m };
  }),
  ...TERRACE_COTTAGES.map((c) => ({ x: c.x, z: c.z, hx: c.hx + 0.3, hz: c.hz + 0.3 })),
  { x: KEEP_COL.cx, z: KEEP_COL.cz, hx: KEEP_COL.hx + 2.5, hz: KEEP_COL.hz + 2.5 },
]);

export function MeadowGrass() {
  const geo = useDisposable(() => {
    const blade = new THREE.ConeGeometry(0.04, 0.26, 3);
    const pos: number[] = [];
    const nrm: number[] = [];
    const src = blade.attributes.position;
    const sn = blade.attributes.normal;
    const offsets: [number, number, number, number][] = [
      [0, 0, 0, 0],
      [0.12, 0, 0.08, 0.7],
      [-0.11, 0, 0.09, -0.55],
      [0.07, 0, -0.12, 1.2],
      [-0.08, 0, -0.1, -1.15],
      [0.16, 0, -0.03, 2.1],
      [-0.15, 0, 0.03, -1.9],
      [0.04, 0, 0.14, 0.3],
      [-0.05, 0, -0.15, 2.6],
    ];
    for (const [ox, oy, oz, rot] of offsets) {
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      for (let i = 0; i < src.count; i++) {
        const x = src.getX(i);
        const y = src.getY(i);
        const z = src.getZ(i);
        pos.push(x * c - z * s + ox, y + oy + 0.12, x * s + z * c + oz);
        const nx = sn.getX(i);
        const ny = sn.getY(i);
        const nz = sn.getZ(i);
        nrm.push(nx * c - nz * s, ny, nx * s + nz * c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    return g;
  }, []);
  const mat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ color: "#5a8234", emissive: "#2a4a18", emissiveIntensity: 0.12 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.uniforms.uPlayer = { value: new THREE.Vector3(0, -999, 0) };
      shader.vertexShader = `uniform float uTime;\nuniform vec3 uPlayer;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float h = max(0.0, position.y);
         vec3 wp = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
         // Travelling gust: phase rolls across the field so blades wave in bands, not in lockstep.
         float ph = uTime * 1.35 - wp.x * 0.11 - wp.z * 0.07;
         float gust = sin(ph) * 0.7 + sin(ph * 2.3 + wp.z * 0.5) * 0.3;
         transformed.x += gust * h * 0.26;
         transformed.z += gust * h * 0.07;
         // Bend away from the hero (within ~1.3 m).
         vec2 dp = wp.xz - uPlayer.xz;
         float pd = length(dp);
         float bend = (1.0 - smoothstep(0.3, 1.3, pd)) * step(abs(wp.y - uPlayer.y), 2.0);
         vec2 away = dp / max(pd, 0.001);
         transformed.xz += away * bend * h * 0.55;
         transformed.y -= bend * h * 0.3;`,
      );
      m.userData.shader = shader;
    };
    return m;
  }, []);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = 56000;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const ready = useRef(false);
  const baked = useRef(-1);
  useFrame(({ clock }) => {
    const sh = mat.userData.shader as { uniforms: { uTime: { value: number }; uPlayer?: { value: THREE.Vector3 } } } | undefined;
    if (sh) {
      sh.uniforms.uTime.value = clock.elapsedTime;
      sh.uniforms.uPlayer?.value.set(live.x, live.y, live.z);
    }
    if (!mesh.current) return;
    if (baked.current !== TERRAIN_REV) {
      baked.current = TERRAIN_REV;
      ready.current = false;
    }
    if (!ready.current) {
      const rnd = seeded(19);
      const huts = HOUSES.filter((h: { world?: string; id: string }) => (!h.world || h.world === "meadow") && houseLive(h));
      const step = 0.52;
      let i = 0;
      const innerCap = 44000;
      const blocked = (x: number, z: number) => {
        if (pondU(x, z) > 0.12) return true;
        if (pathU(x, z) > 0.78) return true;
        if (Math.hypot(x, z - KEEP_Z) < 20) return true;
        if (Math.hypot(x, z - JAIL_Z) < 12) return true;
        for (const h of huts) {
          const { w, d } = houseSize(h);
          if (Math.abs(x - h.x) < w * 0.28 && Math.abs(z - h.z) < d * 0.28) return true;
        }
        return false;
      };
      for (let ix = -110; ix <= 110 && i < innerCap; ix++) {
        for (let iz = -90; iz <= 175 && i < innerCap; iz++) {
          const x = VX + ix * step + (rnd() - 0.5) * 0.9;
          const z = VZ + iz * step + (rnd() - 0.5) * 0.9;
          if (blocked(x, z)) continue;
          dummy.position.set(x, fieldHeight(x, z) + 0.02, z);
          dummy.rotation.set((rnd() - 0.5) * 0.1, rnd() * 6.28, (rnd() - 0.5) * 0.1);
          dummy.scale.setScalar(0.72 + rnd() * 0.38);
          dummy.updateMatrix();
          mesh.current.setMatrixAt(i, dummy.matrix);
          i++;
        }
      }
      for (let k = 0; i < n && k < 40000; k++) {
        const a = rnd() * Math.PI * 2;
        const rad = 95 + rnd() * 360;
        const x = VX + Math.cos(a) * rad;
        const z = VZ + Math.sin(a) * rad;
        if (blocked(x, z)) continue;
        dummy.position.set(x, fieldHeight(x, z) + 0.02, z);
        dummy.rotation.set((rnd() - 0.5) * 0.1, rnd() * 6.28, (rnd() - 0.5) * 0.1);
        dummy.scale.setScalar(0.85 + rnd() * 0.55);
        dummy.updateMatrix();
        mesh.current.setMatrixAt(i, dummy.matrix);
        i++;
      }
      mesh.current.count = i;
      mesh.current.instanceMatrix.needsUpdate = true;
      ready.current = true;
    }
  });
  return <instancedMesh ref={mesh} args={[geo, mat, n]} frustumCulled={false} castShadow={false} receiveShadow />;
}

export function MeadowCarpet() {
  const geo = useDisposable(() => {
    const blade = new THREE.ConeGeometry(0.026, 0.14, 3);
    const pos: number[] = [];
    const nrm: number[] = [];
    const src = blade.attributes.position;
    const sn = blade.attributes.normal;
    const offsets: [number, number, number, number][] = [
      [0, 0, 0, 0],
      [0.07, 0, 0.04, 0.8],
      [-0.06, 0, 0.05, -0.7],
      [0.03, 0, -0.07, 1.4],
    ];
    for (const [ox, oy, oz, rot] of offsets) {
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      for (let i = 0; i < src.count; i++) {
        pos.push(src.getX(i) * c - src.getZ(i) * s + ox, src.getY(i) + oy + 0.06, src.getX(i) * s + src.getZ(i) * c + oz);
        nrm.push(sn.getX(i) * c - sn.getZ(i) * s, sn.getY(i), sn.getX(i) * s + sn.getZ(i) * c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    return g;
  }, []);
  const mat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ color: "#4e8a32", emissive: "#244a18", emissiveIntensity: 0.12 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float h = max(0.0, position.y);
         float gust = sin(uTime * 1.35);
         transformed.x += gust * h * 0.22;
         transformed.z += gust * h * 0.06;`,
      );
      m.userData.shader = shader;
    };
    return m;
  }, []);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = 36000;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const ready = useRef(false);
  const baked = useRef(-1);
  useFrame(({ clock }) => {
    const sh = mat.userData.shader as { uniforms: { uTime: { value: number } } } | undefined;
    if (sh) sh.uniforms.uTime.value = clock.elapsedTime;
    if (!mesh.current) return;
    if (baked.current !== TERRAIN_REV) {
      baked.current = TERRAIN_REV;
      ready.current = false;
    }
    if (ready.current) return;
    const rnd = seeded(31);
    const huts = HOUSES.filter((h: { world?: string; id: string }) => (!h.world || h.world === "meadow") && houseLive(h));
    const step = 0.55;
    let i = 0;
    for (let ix = -100; ix <= 100 && i < n; ix++) {
      for (let iz = -80; iz <= 170 && i < n; iz++) {
        const x = VX + ix * step + (rnd() - 0.5) * 0.6;
        const z = VZ + iz * step + (rnd() - 0.5) * 0.6;
        if (pondU(x, z) > 0.1) continue;
        if (pathU(x, z) > 0.82) continue;
        let hut = false;
        for (const h of huts) {
          const { w, d } = houseSize(h);
          if (Math.abs(x - h.x) < w * 0.28 && Math.abs(z - h.z) < d * 0.28) {
            hut = true;
            break;
          }
        }
        if (hut) continue;
        dummy.position.set(x, fieldHeight(x, z) + 0.01, z);
        dummy.rotation.set(0, rnd() * 6.28, 0);
        dummy.scale.setScalar(0.75 + rnd() * 0.35);
        dummy.updateMatrix();
        mesh.current.setMatrixAt(i, dummy.matrix);
        i++;
      }
    }
    mesh.current.count = i;
    mesh.current.instanceMatrix.needsUpdate = true;
    ready.current = true;
  });
  return <instancedMesh ref={mesh} args={[geo, mat, n]} frustumCulled={false} castShadow={false} receiveShadow />;
}

export function MeadowTufts() {
  const geo = useDisposable(() => {
    const pos: number[] = [];
    const nrm: number[] = [];
    const leaves: { yaw: number; tilt: number; h: number; r: number }[] = [
      { yaw: 0.15, tilt: 0.14, h: 0.82, r: 0.04 },
      { yaw: 0.05, tilt: 0.88, h: 1.02, r: 0.055 },
      { yaw: 1.22, tilt: 0.95, h: 1.1, r: 0.05 },
      { yaw: 2.4, tilt: 0.78, h: 0.92, r: 0.06 },
      { yaw: 3.62, tilt: 0.9, h: 1.16, r: 0.052 },
      { yaw: 4.9, tilt: 0.82, h: 0.98, r: 0.048 },
    ];
    for (const L of leaves) {
      const cone = new THREE.ConeGeometry(L.r, L.h, 4);
      cone.translate(0, L.h * 0.5, 0);
      cone.rotateX(L.tilt);
      cone.rotateY(L.yaw);
      const src = cone.attributes.position;
      const sn = cone.attributes.normal;
      for (let i = 0; i < src.count; i++) {
        pos.push(src.getX(i), src.getY(i), src.getZ(i));
        nrm.push(sn.getX(i), sn.getY(i), sn.getZ(i));
      }
      cone.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    return g;
  }, []);
  const mat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ color: "#3f7a28", emissive: "#1a3a12", emissiveIntensity: 0.1 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         float h = max(0.0, position.y);
         float gust = sin(uTime * 1.15 + position.x * 0.4);
         transformed.x += gust * h * 0.1;
         transformed.z += gust * h * 0.04;`,
      );
      m.userData.shader = shader;
    };
    return m;
  }, []);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = 4200;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const bases = useRef<{ x: number; z: number }[]>([]);
  const gone = useRef(new Set<number>());
  const ready = useRef(false);
  const baked = useRef(-1);
  useFrame(({ clock }) => {
    const sh = mat.userData.shader as { uniforms: { uTime: { value: number } } } | undefined;
    if (sh) sh.uniforms.uTime.value = clock.elapsedTime;
    if (!mesh.current) return;
    if (baked.current !== TERRAIN_REV) {
      baked.current = TERRAIN_REV;
      ready.current = false;
      gone.current.clear();
    }
    if (!ready.current) {
      const rnd = seeded(71);
      const huts = HOUSES.filter((h: { world?: string; id: string }) => (!h.world || h.world === "meadow") && houseLive(h));
      const spots: { x: number; z: number }[] = [];
      const inWall = (x: number, z: number) => {
        if (pondU(x, z) > 0.1) return true;
        if (pathU(x, z) > 0.55) return true;
        if (Math.hypot(x, z - KEEP_Z) < 18) return true;
        if (Math.hypot(x, z - JAIL_Z) < 11) return true;
        for (const h of huts) {
          const { w, d } = houseSize(h);
          if (Math.abs(x - h.x) < w * 0.3 && Math.abs(z - h.z) < d * 0.3) return true;
        }
        return false;
      };
      const place = (x: number, z: number, s: number) => {
        if (spots.length >= n) return;
        if (inWall(x, z)) return;
        dummy.position.set(x, heightAt(x, z) + 0.02, z);
        dummy.rotation.set(0, rnd() * 6.28, (rnd() - 0.5) * 0.08);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        mesh.current!.setMatrixAt(spots.length, dummy.matrix);
        spots.push({ x, z });
      };
      for (const h of huts) {
        const { w, d } = houseSize(h);
        const around = 28 + Math.floor(rnd() * 10);
        for (let i = 0; i < around; i++) {
          const a = rnd() * Math.PI * 2;
          const rx = w * (0.42 + rnd() * 0.7);
          const rz = d * (0.42 + rnd() * 0.7);
          place(h.x + Math.cos(a) * rx, h.z + Math.sin(a) * rz, 1.35 + rnd() * 0.85);
        }
      }
      for (let ix = -48; ix <= 48; ix++) {
        for (let iz = -40; iz <= 90; iz++) {
          if ((ix * 13 + iz * 7 + 3) % 5 === 0) continue;
          const x = VX + ix * 3.15 + (rnd() - 0.5) * 2.4;
          const z = VZ + iz * 3.15 + (rnd() - 0.5) * 2.4;
          const big = rnd() < 0.09;
          place(x, z, big ? 1.55 + rnd() * 0.7 : 0.52 + rnd() * 0.42);
        }
      }
      for (let i = 0; spots.length < n && i < 9000; i++) {
        const a = rnd() * Math.PI * 2;
        const rad = 8 + rnd() * 400;
        const x = VX + Math.cos(a) * rad;
        const z = VZ + Math.sin(a) * rad;
        const big = rnd() < 0.07;
        place(x, z, big ? 1.7 + rnd() * 0.8 : 0.55 + rnd() * 0.4);
      }
      bases.current = spots;
      mesh.current.count = spots.length;
      mesh.current.instanceMatrix.needsUpdate = true;
      ready.current = true;
      return;
    }
    if (!live.slash) return;
    let cut = false;
    bases.current.forEach((b, i) => {
      if (gone.current.has(i)) return;
      if (Math.hypot(live.slash!.x - b.x, live.slash!.z - b.z) > 1.5) return;
      gone.current.add(i);
      dummy.position.set(b.x, -40, b.z);
      dummy.scale.setScalar(0.001);
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
      puffAt(b.x, b.z, heightAt(b.x, b.z) + 0.2, false);
      // Run 554A (Kal t1604u): cut tufts drop nothing (no coins or gems), just the puff.
      cut = true;
    });
    if (cut) {
      sfx.swing();
      mesh.current.instanceMatrix.needsUpdate = true;
    }
  });
  return <instancedMesh ref={mesh} args={[geo, mat, n]} frustumCulled={false} castShadow={false} receiveShadow />;
}

export function MeadowFlowers() {
  const geo = useDisposable(() => {
    const g = new THREE.SphereGeometry(0.055, 6, 5);
    return g;
  }, []);
  const n = 5600;
  // Heads nod on their (invisible) stems: the whole sphere is offset by a travelling gust, same wave as the grass.
  const fmat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vec3 fp = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
         float fph = uTime * 1.35 - fp.x * 0.11 - fp.z * 0.07;
         float fg = sin(fph) * 0.7 + sin(fph * 2.3 + fp.z * 0.5) * 0.3;
         transformed.x += fg * 0.07 + sin(uTime * 3.1 + fp.x * 1.7) * 0.02;
         transformed.z += fg * 0.025;`,
      );
      m.userData.shader = shader;
    };
    return m;
  }, []);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const ready = useRef(false);
  const baked = useRef(-1);
  useFrame(({ clock }) => {
    const fsh = fmat.userData.shader as { uniforms: { uTime: { value: number } } } | undefined;
    if (fsh) fsh.uniforms.uTime.value = clock.elapsedTime;
    if (!mesh.current) return;
    if (baked.current !== TERRAIN_REV) {
      baked.current = TERRAIN_REV;
      ready.current = false;
    }
    if (ready.current) return;
    const rnd = seeded(41);
    const cols = ["#3a78d4", "#d43c3c", "#e87828", "#f0d040", "#f2eee4"];
    const huts = HOUSES.filter((h: { world?: string; id: string }) => (!h.world || h.world === "meadow") && houseLive(h));
    let k = 0;
    for (let ix = -70; ix <= 70 && k < 3200; ix++) {
      for (let iz = -60; iz <= 160 && k < 3200; iz++) {
        if ((ix * 11 + iz * 5) % 3 !== 0) continue;
        const x = VX + ix * 1.85 + (rnd() - 0.5) * 1.4;
        const z = VZ + iz * 1.85 + (rnd() - 0.5) * 1.4;
        if (pondU(x, z) > 0.1) continue;
        if (pathU(x, z) > 0.62) continue;
        let hut = false;
        for (const h of huts) {
          const { w, d } = houseSize(h);
          if (Math.abs(x - h.x) < w * 0.42 && Math.abs(z - h.z) < d * 0.42) {
            hut = true;
            break;
          }
        }
        if (hut) continue;
        dummy.position.set(x, fieldHeight(x, z) + 0.12, z);
        dummy.scale.setScalar(0.55 + rnd() * 0.55);
        dummy.updateMatrix();
        mesh.current.setMatrixAt(k, dummy.matrix);
        color.set(cols[k % cols.length]!);
        mesh.current.setColorAt(k, color);
        k++;
      }
    }
    for (let i = 0; k < n && i < 8000; i++) {
      const a = rnd() * Math.PI * 2;
      const rad = 110 + rnd() * 310;
      const x = VX + Math.cos(a) * rad;
      const z = VZ + Math.sin(a) * rad;
      if (pondU(x, z) > 0.1) continue;
      dummy.position.set(x, fieldHeight(x, z) + 0.12, z);
      dummy.scale.setScalar(0.6 + rnd() * 0.6);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(k, dummy.matrix);
      color.set(cols[k % cols.length]!);
      mesh.current.setColorAt(k, color);
      k++;
    }
    mesh.current.count = k;
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
    ready.current = true;
  });
  return (
    <instancedMesh ref={mesh} args={[geo, fmat, n]} />
  );
}

export function MeadowStones() {
  const spots = useMemo(() => {
    const rnd = seeded(7);
    const list: { x: number; z: number; s: number; r: number }[] = [];
    for (let i = 0; i < 52; i++) {
      const a = rnd() * Math.PI * 2;
      const rad = 18 + rnd() * 400;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad - 50;
      if (pondU(x, z) > 0.15) continue;
      if (Math.hypot(x, z - KEEP_Z) < 18) continue;
      if (Math.hypot(x - VX, z - VZ) < VR + 10) continue;
      // Skip knife-edge peaks — sampleH / mound mismatch used to perch rocks in the sky.
      const y = heightAt(x, z);
      const slope = Math.hypot(heightAt(x + 1.2, z) - heightAt(x - 1.2, z), heightAt(x, z + 1.2) - heightAt(x, z - 1.2));
      if (y > 14 || slope > 3.2) continue;
      list.push({ x, z, s: 0.22 + rnd() * 0.28, r: rnd() * Math.PI });
    }
    return list;
  }, []);
  return (
    <group>
      {spots.map((s, i) => (
        <group key={i} position={[s.x, heightAt(s.x, s.z) - s.s * 0.22, s.z]}>
          <Boulder s={s.s} r={s.r} moss={i % 5 === 0} />
        </group>
      ))}
    </group>
  );
}

export function MeadowPaths() {
  const paths: { from: [number, number]; to: [number, number]; n: number }[] = [
    { from: vPullT(VX, VZ + 28), to: vPullT(VX, VZ - 20), n: 14 },
  ];
  // Sparse boot prints beside the road — sit on heightAt, never clutter.
  const prints: { x: number; z: number; yaw: number }[] = [
    { ...vPull(VX + 1.1, VZ + 10), yaw: 0.2 },
    { ...vPull(VX - 0.9, VZ + 2), yaw: -0.15 },
    { ...vPull(VX + 1.0, VZ - 6), yaw: 0.35 },
    { ...vPull(VX - 1.15, VZ - 14), yaw: 0.1 },
  ];
  return (
    <group>
      {paths.map((p, i) => {
        const bits = [];
        for (let k = 0; k < p.n; k++) {
          const u = k / (p.n - 1);
          const x = p.from[0] + (p.to[0] - p.from[0]) * u;
          const z = p.from[1] + (p.to[1] - p.from[1]) * u;
          bits.push(
            <mesh key={k} position={[x, heightAt(x, z) + 0.035, z]} rotation={[-Math.PI / 2, 0, u]} receiveShadow>
              <circleGeometry args={[0.58 + (k % 3) * 0.09, 8]} />
              <meshLambertMaterial color="#c4b080" />
            </mesh>,
          );
        }
        return <group key={i}>{bits}</group>;
      })}
      {prints.map((p, i) => (
        <mesh key={`fp${i}`} position={[p.x, heightAt(p.x, p.z) + 0.018, p.z]} rotation={[-Math.PI / 2, 0, p.yaw]} receiveShadow>
          <circleGeometry args={[0.11, 6]} />
          <meshLambertMaterial color="#5a4630" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export function MeadowFences() {
  const runs = allFenceRuns();
  return (
    <group>
      {runs.map((r, i) => (
        <FenceRun key={i} ax={r.ax} az={r.az} bx={r.bx} bz={r.bz} gate={r.gate} />
      ))}
    </group>
  );
}

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

export function BroadTrees() {
  const spots = useMemo(() => {
    const list: TreeSpec[] = [];
    const inHouse = (x: number, z: number) =>
      HOUSES.some((h) => {
        if (h.world !== "meadow" || !houseLive(h)) return false;
        const { w, d } = houseSize(h);
        return Math.abs(x - h.x) < w * 0.5 + 3.5 && Math.abs(z - h.z) < d * 0.5 + 3.5;
      });
    const onCliffCrest = (x: number, z: number) => {
      // Run 177 CLIFF_ARCH: no trees on top of the Heartland border cliffs (crest band of the ridge rock).
      const dx = x - RIDGE_C.x, dz = z - RIDGE_C.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const a = Math.atan2(dz, dx);
      const rad = ellipseR(a, RIDGE_RX, RIDGE_RZ);
      const d = dist - rad;
      return d > -3.5 && d < RIDGE_THICK + 3.5;
    };
    const blocked = (x: number, z: number) => {
      if (Math.hypot(x - VX, z - VZ) < VR - 8) return true;
      if (Math.abs(x) < 18 && Math.abs(z - KEEP_Z) < 14) return true;
      if (Math.abs(x) < 12 && Math.abs(z - JAIL_Z) < 10) return true;
      if (pondU(x, z) > 0.18) return true;
      if (onCliffCrest(x, z)) return true;
      // Keep the West Gate's sightline to the far plains landmarks open (a 5 m lane out through the gate).
      if (segDist(x, z, -244, 55, -292, 0) < 5) return true;
      // Keep sightlines to the castle open from the main meadow viewpoints (spawn, the field, the west lawn).
      // Probe _meadowcomp: from the spawn and the field the keep was hidden behind broadleaf trees.
      for (const [vx, vz] of [[14, -58], [60, -30], [-60, -20], [2, -40]] as const) if (segDist(x, z, vx, vz, 0, KEEP_Z) < 7) return true;
      return false;
    };
    // Broadleaf spots get a silhouette of their own so the woods read as many trees, not one tree stamped.
    const SHAPES: TreeSpec["kind"][] = ["oak", "wide", "tall", "birch", "crooked", "short", "oak", "young"]; // Run 51: one oak slot -> birch
    let slot = 0;
    const push = (x: number, z: number, s: number, kind: "pine" | "oak", force = false, field = false) => {
      if (!force && blocked(x, z)) return;
      // Never on a road, house footprint, or border-cliff crest — even when forced.
      if (pathU(x, z) > 0.3 || inHouse(x, z) || onCliffCrest(x, z)) return;
      // Keep the woods-pond waterfall nook open (an oak was planted through the lever cave).
      if (Math.hypot(x - (POND.x - 8.6), z - (POND.z - 12.93)) < 6.5) return;
      if (!field && inCastleField(x, z, 6)) return; // Run 153: nothing in Oakstead Field but the castle (and b32's two groves)
      // Run 107: slot counts every tree that passed the old checks, so skipping a wet one doesn't reshuffle the rest.
      const i = slot++;
      // Never in the water: blocked() only knew the ponds, so trunks stood in the east stream, creeks and the moat.
      if (treeWet(x, z)) return;
      // FALLS_376: keep trees off the Oakstead hill-fall pool-to-lip path and the south rim of the cut.
      if (x > 56 && x < 80 && z > -32 && z < -17) return;
      // Run 148 REGION_TREES (Payton: trees that differ by region): the woods by the hush/forgotten groves are dark
      // pines and tall spires, the castle approach has tidy round oaks and birches, Oakstead's edge fruit-tree
      // rounds, and the open plains wide, wind-bent shapes. Same instanced variants, so no extra draws.
      const rg = regionAt(x, z);
      const pick = (xs: TreeSpec["kind"][]) => xs[(i * 7 + Math.round(Math.abs(x + z))) % xs.length]!;
      const k =
        kind === "pine"
          ? rg.castle > 0.5 ? (i % 2 ? "birch" : "tall") : i % 5 === 2 ? "tall" : "pine"
          : rg.forest > 0.4
            ? pick(["pine", "tall", "pine", "crooked", "tall"])
            : rg.castle > 0.45
              ? pick(["oak", "birch", "young", "oak", "birch"])
              : rg.village > 0.4
                ? pick(["short", "oak", "young", "short", "oak"])
                : pick(["wide", "crooked", "oak", "wide", "birch", "short"]);
      const shapeScale = k === "young" ? 1.25 : k === "short" ? 1.15 : k === "wide" ? 1.05 : k === "tall" ? 0.95 : k === "crooked" ? 1.1 : 1;
      // The rendered ground, minus a little so the trunk flare sinks into it.
      list.push({ x, z, s: s * shapeScale, kind: k, y: sampleH(x, z) - 0.05, seed: i * 17 + 3 });
    };
    // Tall Christmas pines on the rise west of the pond — painting.
    push(POND.x - 16, POND.z - 10, 3.35, "pine", true);
    push(POND.x - 11, POND.z + 4, 2.95, "pine", true);
    push(POND.x - 22, POND.z + 2, 2.7, "pine", true);
    push(POND.x - 18, POND.z - 18, 2.45, "pine", true);
    push(POND.x - 26, POND.z - 6, 2.3, "pine", true);
    push(POND.x - 12, POND.z - 24, 2.15, "pine", true);
    push(POND.x - 30, POND.z + 8, 2.55, "pine", true);
    push(POND.x - 8, POND.z - 14, 1.85, "oak", true);
    // Round-leaf trees around the pond, toward the village.
    push(POND.x + 10, POND.z + 10, 1.7, "oak", true);
    push(POND.x + 16, POND.z + 2, 1.55, "oak", true);
    push(POND.x + 8, POND.z - 12, 1.5, "oak", true);
    push(POND.x - 2, POND.z - 16, 1.42, "oak", true);
    push(POND.x + 18, POND.z + 12, 1.38, "oak", true);
    // Run 158 b32 DECLUTTER (Payton: very few trees in Oakstead, not all over): the rings round the village keep
    // only every fourth / third / second tree; the far framing ring and the hill groves stay.
    for (let i = 0; i < 28; i++) {
      if (i % 4) continue;
      const a = (i / 28) * Math.PI * 2 + 0.08;
      const dist = VR + 8 + (i % 5) * 7;
      push(VX + Math.sin(a) * dist, VZ + Math.cos(a) * dist, 1.35 + (i % 5) * 0.22, i % 3 === 0 ? "oak" : "pine");
    }
    for (let i = 0; i < 18; i++) {
      if (i % 3) continue;
      const a = (i / 18) * Math.PI * 2 + 0.4;
      const dist = VR + 36 + (i % 3) * 10;
      push(VX + Math.sin(a) * dist, VZ + Math.cos(a) * dist, 1.7 + (i % 4) * 0.22, i % 2 ? "oak" : "pine");
    }
    for (let i = 0; i < 22; i++) {
      if (i % 2) continue;
      const a = (i / 22) * Math.PI * 2 + 0.22;
      const dist = VR + 88 + (i % 4) * 14;
      push(VX + Math.sin(a) * dist, VZ + Math.cos(a) * dist, 1.8 + (i % 3) * 0.28, i % 2 ? "pine" : "oak");
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.9;
      const dist = VR + 168 + (i % 3) * 18;
      push(VX + Math.sin(a) * dist, VZ + Math.cos(a) * dist, 2.05 + (i % 4) * 0.25, i % 3 ? "oak" : "pine");
    }
    const hills: [number, number][] = [
      vPullT(VX - 76, VZ + 2),
      vPullT(VX + 78, VZ - 8),
      vPullT(VX + 6, VZ - 82),
      vPullT(VX - 58, VZ - 58),
      vPullT(VX + 56, VZ - 54),
      [-62, VZ + 78],
      [8, VZ + 92],
      [68, VZ + 82],
      [-18, VZ + 108],
      [268, 18],
      [-248, 52],
      [148, 252],
      [-172, 236],
      [WILD_POND.x - 18, WILD_POND.z + 8],
      [WILD_POND.x + 16, WILD_POND.z - 10],
    ];
    hills.forEach(([hx, hz], hi) => {
      for (let k = 0; k < 6; k++) {
        const a = k * 0.85 + hi;
        push(hx + Math.cos(a) * (6 + k * 2.0), hz + Math.sin(a) * (6 + k * 2.0), 1.35 + (k % 3) * 0.2, k % 2 ? "pine" : "oak");
      }
    });
    // Run 158 b32: Oakstead Field gets two framing groves, against the west cliff and beside the castle's east
    // flank; the middle of the field stays open.
    const GROVES: [number, number, number][] = [
      [-150, 86, 0],
      [62, 118, 3],
    ];
    GROVES.forEach(([gx, gz, seed]) => {
      for (let k = 0; k < 9; k++) {
        const a = k * 2.39996 + seed;
        const rr = k === 0 ? 0 : 3.2 + Math.sqrt(k) * 3.4;
        push(gx + Math.cos(a) * rr, gz + Math.sin(a) * rr, 1.55 + ((k + seed) % 3) * 0.25, k % 3 === 1 ? "pine" : "oak", true, true);
      }
    });
    return list;
  }, []);
  // Trunks are solid (base radius x scale); saplings and bushes under 0.3 m stay walk-through. NUM-89: LushForest
  // registers them itself under "broad" (one list, no double count; a felled tree's solid is parked by treeChop).
  // One instanced draw per silhouette variant instead of a mesh per tree.
  return <LushForest spots={spots} castShadow={live.quality === "high"} solidKey="broad" solidMin={0.3} solidK={1.15} />;
}

function GableWall({ x, y, width, height, color }: { x: number; y: number; width: number; height: number; color: string }) {
  const geo = useDisposable(() => {
    const s = new THREE.Shape();
    s.moveTo(-width * 0.5, 0);
    s.lineTo(width * 0.5, 0);
    s.lineTo(0, height);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false });
    g.translate(0, 0, -0.07);
    return g;
  }, [width, height]);
  return (
    <mesh geometry={geo} position={[x, y, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
      {lamb(color, { kind: "plaster" })}
    </mesh>
  );
}

function Cottage({
  x,
  z,
  yaw,
  s,
  brick,
}: {
  x: number;
  z: number;
  yaw: number;
  s: number;
  brick: boolean;
}) {
  const y = heightAt(x, z);
  const wall = brick ? "#d8d0c4" : "#f4ead8";
  const beam = "#4a3220";
  const pitch = 0.86;
  const rise = 3.15;
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]} scale={s}>
      {/* Run 148 PERF_MERGE (iPad): a cottage was ~60 draws; its parts never move, so bake them per look. */}
      <StaticMerge>
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.7, 0.58, 4.9]} />
        {lamb("#9a9488", { kind: "stone" })}
      </mesh>
      {/* rounded corner posts */}
      {[[-2.58, -2.18], [2.58, -2.18], [-2.58, 2.18], [2.58, 2.18]].map(([cx, cz], i) => (
        <mesh key={`cr${i}`} position={[cx, 1.85, cz]} castShadow>
          <cylinderGeometry args={[0.16, 0.18, 2.55, 8]} />
          {lamb("#5a3a22", { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 1.85, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.35, 2.55, 4.55]} />
        {lamb(wall, { kind: "plaster" })}
      </mesh>
      <mesh position={[1.85, 1.55, 2.0]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 2.05, 2.45]} />
        {lamb(wall)}
      </mesh>
      {[-2.62, 0, 2.62].map((sx) => (
        <mesh key={`c${sx}`} position={[sx, 1.85, 2.32]} castShadow>
          <boxGeometry args={[0.18, 2.55, 0.18]} />
          {lamb(beam)}
        </mesh>
      ))}
      <mesh position={[0, 2.35, 2.34]}>
        <boxGeometry args={[5.35, 0.14, 0.14]} />
        {lamb(beam)}
      </mesh>
      <mesh position={[0, 1.35, 2.34]}>
        <boxGeometry args={[5.35, 0.12, 0.12]} />
        {lamb(beam)}
      </mesh>
      <mesh position={[0, 1.85, 0]}>
        <boxGeometry args={[0.14, 2.55, 4.55]} />
        {lamb(beam)}
      </mesh>
      <mesh position={[0, 3.35 + rise * 0.42, 1.15]} rotation={[pitch, 0, 0]} castShadow>
        <boxGeometry args={[6.15, 0.18, 3.55]} />
        {lamb("#b85a38", { kind: "shingle" })}
      </mesh>
      <mesh position={[0, 3.35 + rise * 0.42, -1.15]} rotation={[-pitch, 0, 0]} castShadow>
        <boxGeometry args={[6.15, 0.18, 3.55]} />
        {lamb("#a84c30", { kind: "shingle" })}
      </mesh>
      {[0.35, 0.75, 1.15, 1.55, 1.95, 2.35].map((t, i) => (
        <mesh key={`t${i}`} position={[0, 3.42 + t * 0.72, 1.15 - t * 0.38]} rotation={[pitch, 0, 0]}>
          <boxGeometry args={[6.05, 0.055, 0.18]} />
          {lamb(i % 2 ? "#8a3c28" : "#c46840", { kind: "shingle" })}
        </mesh>
      ))}
      <mesh position={[0, 3.35 + rise, 0]} castShadow>
        <boxGeometry args={[6.05, 0.14, 0.22]} />
        {lamb("#8a4030", { kind: "shingle" })}
      </mesh>
      <GableWall x={-2.68} y={3.12} width={4.5} height={3.2} color={wall} />
      <GableWall x={2.68} y={3.12} width={4.5} height={3.2} color={wall} />
      <mesh position={[1.85, 5.55, -0.55]} castShadow>
        <boxGeometry args={[0.62, 1.7, 0.62]} />
        {lamb("#8a8478")}
      </mesh>
      <mesh position={[1.85, 6.48, -0.55]}>
        <boxGeometry args={[0.78, 0.16, 0.78]} />
        {lamb("#6a665c")}
      </mesh>
      <mesh position={[1.85, 6.7, -0.55]}>
        <boxGeometry args={[0.2, 0.28, 0.2]} />
        {lamb("#4a4840")}
      </mesh>
      <mesh position={[0, 1.15, 2.38]} castShadow>
        <boxGeometry args={[1.12, 1.55, 0.14]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 1.95, 2.38]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.56, 0.56, 0.14, 10]} />
        {lamb("#5a3a22", { kind: "wood" })}
      </mesh>
      <mesh position={[0.38, 1.15, 2.48]}>
        <sphereGeometry args={[0.055, 6, 5]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      {[-1.55, 1.55].map((sx) => (
        <group key={sx} position={[sx, 2.15, 2.34]}>
          <mesh>
            <boxGeometry args={[0.72, 0.82, 0.08]} />
            {lamb("#2a2418", { emissive: "#e8a050", emit: 0.62 })}
          </mesh>
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[0.82, 0.08, 0.08]} />
            {lamb(beam)}
          </mesh>
          {[-0.42, 0.42].map((sh) => (
            <mesh key={sh} position={[sh, 0, 0.05]} castShadow>
              <boxGeometry args={[0.12, 0.78, 0.06]} />
              {lamb("#6a3a18")}
            </mesh>
          ))}
          <mesh position={[0, -0.55, 0.16]} castShadow>
            <boxGeometry args={[0.88, 0.14, 0.26]} />
            {lamb("#5a3a20")}
          </mesh>
          {[-0.2, 0.2].map((fx, i) => (
            <mesh key={fx} position={[fx, -0.4, 0.22]}>
              <sphereGeometry args={[0.07, 5, 4]} />
              {lamb(i ? "#e8d48a" : "#c45c68")}
            </mesh>
          ))}
        </group>
      ))}
      {[-2.55, 2.55].map((sx) =>
        [0.55, 1.05, 1.55, 2.05].map((sy, i) => (
          <mesh key={`v${sx}${i}`} position={[sx, sy, 2.05 + (i % 2) * 0.12]}>
            <sphereGeometry args={[0.16, 6, 5]} />
            {lamb(i % 2 ? "#5a8a3c" : "#3d6a32", { kind: "leaf" })}
          </mesh>
        )),
      )}
      {[-2.6, 2.6, -1.3, 1.4].map((fx, i) => (
        <group key={`fn${i}`} position={[fx, 0, 2.85]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.05, 0.9, 4]} />
            {lamb("#6a4a28")}
          </mesh>
          {i < 3 ? (
            <mesh position={[0.65, 0.58, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.03, 0.03, 1.3, 4]} />
              {lamb("#5a3a20")}
            </mesh>
          ) : null}
        </group>
      ))}
      </StaticMerge>
      <pointLight position={[0, 2.15, 1.5]} color="#e8a050" intensity={2.8} distance={8} />
    </group>
  );
}

export function MeadowCottages() {
  return (
    <group>
      {COTTAGES.map((c, i) => (
        <Cottage key={i} x={c.cx} z={c.cz} yaw={c.yaw} s={c.s} brick={c.brick} />
      ))}
    </group>
  );
}

export function MeadowFountain() {
  const spray = useRef<THREE.Mesh>(null);
  const y = heightAt(SPRING.cx, SPRING.cz);
  useFrame(({ clock }) => {
    if (!spray.current) return;
    const t = clock.elapsedTime;
    spray.current.scale.setScalar(0.95 + Math.sin(t * 3.4) * 0.16);
    spray.current.position.y = 1.85 + Math.sin(t * 4.2) * 0.08;
  });
  return (
    <group position={[SPRING.cx, y, SPRING.cz]}>
      <mesh position={[0, 0.16, 0]} receiveShadow>
        <cylinderGeometry args={[2.15, 2.35, 0.38, 20]} />
        {lamb("#9a9488")}
      </mesh>
      <mesh position={[0, 0.4, 0]} receiveShadow>
        <cylinderGeometry args={[1.62, 1.7, 0.22, 18]} />
        {lamb("#8a8680")}
      </mesh>
      <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 1.52, 22]} />
        <meshLambertMaterial color="#4a90a0" transparent opacity={0.62} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.92, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.34, 0.95, 12]} />
        {lamb("#8a8478")}
      </mesh>
      <mesh position={[0, 1.38, 0]}>
        <cylinderGeometry args={[0.72, 0.78, 0.18, 14]} />
        {lamb("#9a9488")}
      </mesh>
      <mesh position={[0, 1.48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.62, 14]} />
        <meshLambertMaterial color="#6ab0b8" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.62, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.42, 8]} />
        {lamb("#8a8478")}
      </mesh>
      <mesh ref={spray} position={[0, 1.85, 0]}>
        <coneGeometry args={[0.2, 0.62, 8]} />
        <meshLambertMaterial color="#8ec8d8" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.72, 0.38, Math.sin(a) * 1.72]}>
            <sphereGeometry args={[0.1, 6, 5]} />
            {lamb("#b0aaa0")}
          </mesh>
        );
      })}
    </group>
  );
}

export function MeadowGround() {
  const geo = useDisposable(() => {
    const size = HF_SIZE;
    const segs = HF_SEGS;
    const g = new THREE.PlaneGeometry(size, size, segs, segs);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const lo = new THREE.Color("#3a5c26");
    const mid = new THREE.Color("#5a7836");
    const hi = new THREE.Color("#8a9a4a");
    const dirt = new THREE.Color("#c4a06a");
    const mud = new THREE.Color("#6a4a28");
    const villageG = new THREE.Color("#5c7c38");
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i) + HF_OZ;
      pos.setZ(i, z);
      const y = fieldHeight(x, z);
      pos.setY(i, y);
      const pu = pondU(x, z);
      const hillT = Math.max(0, Math.min(1, (y - 3) / 20));
      const valley = y < -1 ? Math.min(1, (-1 - y) / 8) : 0;
      let r = mid.r * (1 - hillT) + hi.r * hillT;
      let gv = mid.g * (1 - hillT) + hi.g * hillT;
      let b = mid.b * (1 - hillT) + hi.b * hillT;
      r = r * (1 - valley) + lo.r * valley;
      gv = gv * (1 - valley) + lo.g * valley;
      b = b * (1 - valley) + lo.b * valley;
      const mix = (Math.sin(x * 0.07) + Math.cos(z * 0.05)) * 0.5 + 0.5;
      r = r * (0.94 + mix * 0.06);
      gv = gv * (0.95 + mix * 0.05);
      const village = Math.hypot(x - VX, z - VZ) < VR;
      if (village) {
        r = r * 0.4 + villageG.r * 0.6;
        gv = gv * 0.4 + villageG.g * 0.6;
        b = b * 0.4 + villageG.b * 0.6;
      }
      const keepRoad = Math.abs(x) * 0.42;
      const pth = pathU(x, z);
      const onKeep = z > VZ + 10 && z < KEEP_Z - 8 && keepRoad < 3.6;
      const mudU = pu > 0.04 && pu < 0.48 ? (pu - 0.04) / 0.44 : 0;
      const puw = pu > 0.38 ? Math.min(1, (pu - 0.38) * 2.2) : 0;
      const dw = Math.max(pth, onKeep ? ((3.6 - keepRoad) / 3.6) * 0.7 : 0);
      const mudW = Math.max(0, mudU - puw) * 0.95;
      col[i * 3] = r * (1 - puw - dw * 0.92 - mudW) + 0.12 * puw + dirt.r * dw * 0.92 + mud.r * mudW;
      col[i * 3 + 1] = gv * (1 - puw - dw * 0.92 - mudW) + 0.28 * puw + dirt.g * dw * 0.92 + mud.g * mudW;
      col[i * 3 + 2] = b * (1 - puw - dw * 0.92 - mudW) + 0.2 * puw + dirt.b * dw * 0.92 + mud.b * mudW;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }, [TERRAIN_REV]);
  return (
    <mesh geometry={geo} receiveShadow userData={{ wetGround: true }}>
      <meshLambertMaterial vertexColors />
    </mesh>
  );
}

function MeadowPool() {
  const water = useRef<THREE.Mesh>(null);
  // Run 136: the surface of the pond's own basin (field.ts wildPondBasin); it used to float 1.65 m over flat grass.
  const y = wildPondY();
  // Water follows the wavy shore (wildPondQ = 1.06, just under the bank) instead of a circle that overhung the grass.
  const geo = useMemo(() => {
    const N = 56;
    const pos: number[] = [0, 0, 0];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const wob = 1 + 0.1 * Math.sin(a * 2.7 + 0.6) + 0.07 * Math.cos(a * 4.3);
      const r = 15.5 * wob * 1.06;
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
    const idx: number[] = [];
    for (let i = 1; i <= N; i++) idx.push(0, i + 1, i);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, []);
  useFrame(({ clock }) => {
    if (water.current) water.current.position.y = y + Math.sin(clock.elapsedTime * 0.45) * 0.04;
  });
  return (
    <group>
      <mesh ref={water} geometry={geo} position={[WILD_POND.x, y, WILD_POND.z]} receiveShadow>
        <meshLambertMaterial color="#3e6a70" emissive="#14303a" emissiveIntensity={0.2} transparent opacity={0.86} />
      </mesh>
      <mesh position={[WILD_POND.x - 1, y + 0.03, WILD_POND.z + 0.5]} rotation={[-Math.PI / 2, 0, 0.4]}>
        <circleGeometry args={[6.6, 20]} />
        <meshLambertMaterial color="#4a7068" transparent opacity={0.28} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Puff layout for one cloud, in units of its size: x, y, z, radius. */
const CLOUD_PUFFS: [number, number, number, number][] = [
  [0, 0.18, 0, 0.62],
  [-0.72, 0.02, 0.1, 0.46],
  [0.74, 0.04, -0.06, 0.5],
  [-0.3, 0.36, -0.12, 0.42],
  [0.34, 0.32, 0.14, 0.44],
  [-1.25, -0.08, -0.05, 0.3],
  [1.3, -0.06, 0.08, 0.32],
  [0.05, -0.02, 0.42, 0.4],
];

function MeadowClouds() {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (g.current) g.current.position.x = Math.sin(clock.elapsedTime * 0.012) * 16;
  });
  const puffs = [
    { x: 30, y: 38, z: VZ + 70, s: 18 },
    { x: 70, y: 42, z: VZ + 90, s: 24 },
    { x: -40, y: 36, z: VZ + 80, s: 16 },
    { x: 10, y: 44, z: VZ + 120, s: 22 },
    { x: 100, y: 40, z: VZ + 50, s: 20 },
    { x: -70, y: 40, z: VZ + 60, s: 15 },
    { x: 48, y: 34, z: VZ + 100, s: 14 },
    { x: -24, y: 32, z: VZ + 130, s: 12 },
    { x: 220, y: 48, z: VZ + 180, s: 26 },
    { x: -180, y: 46, z: VZ + 160, s: 22 },
    { x: 80, y: 50, z: VZ - 220, s: 20 },
    { x: -120, y: 44, z: VZ - 180, s: 18 },
    { x: 340, y: 52, z: 40, s: 24 },
    { x: -300, y: 50, z: 20, s: 22 },
  ];
  return (
    <group ref={g}>
      {/* Run 158 BUG19 (Payton): each cloud was one squashed sphere (a flat grey pancake). Now a heap of round
          puffs, tallest in the middle, flat-ish underneath, lit white on top and a soft grey belly. */}
      {puffs.map((p, i) => (
        <group key={i} position={[p.x, p.y, p.z]} rotation={[0, i * 1.3, 0]}>
          {CLOUD_PUFFS.map((c, k) => (
            <mesh key={k} position={[c[0] * p.s, c[1] * p.s, c[2] * p.s]} scale={[c[3] * p.s, c[3] * p.s * 0.82, c[3] * p.s]}>
              <icosahedronGeometry args={[1, 1]} />
              <meshBasicMaterial color={c[1] < 0.05 ? "#e6e6ea" : "#fbfaf6"} fog={false} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

export function MeadowHaze() {
  return (
    <group>
      <mesh position={[0, 48, 420]} rotation={[-0.06, 0, 0]}>
        <planeGeometry args={[1400, 160]} />
        <meshBasicMaterial color="#c8dce4" transparent opacity={0.12} depthWrite={false} fog={false} />
      </mesh>
    </group>
  );
}

function MeadowSky() {
  return (
    <group>
      <mesh>
        <sphereGeometry args={[1600, 24, 16]} />
        <meshBasicMaterial color="#d8d4c6" side={THREE.BackSide} fog={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, 120, 0]}>
        <sphereGeometry args={[1600, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.48]} />
        <meshBasicMaterial color="#efe6d2" side={THREE.BackSide} fog={false} depthWrite={false} transparent opacity={0.85} />
      </mesh>
    </group>
  );
}


function MeadowBlooms() {
  const spots = useMemo(() => {
    const seeds: [number, number, string][] = [
      [VX - 22, VZ + 28, "#e07070"],
      [VX + 26, VZ + 22, "#e8c040"],
      [VX - 30, VZ - 18, "#f4f0e8"],
      [VX + 34, VZ + 6, "#e07070"],
      [PADDOCK.x + 14, PADDOCK.z - 2, "#e8c040"],
    ];
    return seeds.filter(([x, z]) => pathU(x, z) < 0.35 && pondU(x, z) < 0.2);
  }, []);
  return (
    <group>
      {spots.map(([x, z, color], i) => (
        <group key={i} position={[x, sampleH(x, z), z]}>
          {Array.from({ length: 5 }, (_, k) => {
            const a = (k / 5) * Math.PI * 2;
            return (
              <group key={k} position={[Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38]}>
                <mesh position={[0, 0.14, 0]}>
                  <boxGeometry args={[0.025, 0.28, 0.025]} />
                  {lamb("#3d6a32", { kind: "leaf" })}
                </mesh>
                <mesh position={[0, 0.3, 0]} castShadow>
                  <boxGeometry args={[0.1, 0.045, 0.1]} />
                  {lamb(color, { kind: "flower" })}
                </mesh>
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
}

export function MeadowArt() {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.visible = !live.realm || live.realm === "surface";
  });
  return (
    <>
      <group ref={ref}>
        <LushTerrain />
        {/* Run 377 LOW_HAZE: soft haze banks in the Field's low places. */}
        <LowHaze />
        <LushTreeClock fade />
        {/* Patchy, governor-thinned grass on every tier; the low tier is one short layer near the hero. */}
        <LushGrass />
        <GrassFire />
        <MossPatches />
        <LongGrass />
        {/* Run 425 LAND_VARIETY: blossom trees + pines mixed in, and tall grass clumps (instanced). */}
        <VarietyTrees />
        <TallGrassClumps />
        {/* Run 153 OAKSTEAD_FIELD: the castle stands only in Oakstead Field (drawn while you are there). */}
        {/* Run 471 NO_CASTLE (Payton t1387u): the castle is gone; its altar room is behind a plain stone door. */}
        {CASTLE ? (
          <InsideCastleWall>
            <MeadowKeep />
            <CliffWing />
            <CastleMoat />
            <CastleYard />
            <MeadowJail />
          </InsideCastleWall>
        ) : (
          <SleepDoor />
        )}
        <CastleFieldRing />
        <Ridges />
        <GiantTree />
        <MountainRange />
        <Canyon />
        <PaleStones />
        <WorldEvents />
        <OaksteadField />
        <GreatRegions />
        <PlainsLandmarks />
        <MeadowPool />
        {/* Run 426 BIG_LAKES: three big turquoise lakes out in the open meadow. */}
        <BigLakes />
        {/* NUM-8 RAFT_SAIL (Run 532): a log raft with a sail on each big lake. */}
        <RaftFleet />
        <WildPondShore />
        <FogCull />
        <LightBudget />
        <ShaderWarm />
        <MeadowRiver />
        <MeadowSheep />
        {/* Run 177 OAKSTEAD outdoor polish: intentional sheep-pen + farmyard rails. */}
        <MeadowFences />
        <MeadowChickens />
        <BroadTrees />
        {CASTLE ? <CastleWay /* Run 148 CASTLE_WAY */ /> : null}
        <FieldFlowers />
        <FieldRabbits />
        <WildHunt />
        <FarTower />
        <TowerClearing />
        <TowerClearingTrees />
        <AncientTrees />
        <FarDoor /* run 235: the high door + hook ring (8-temple plan phase B) */ />
        <FieldCaches />
        {/* Island Plan Phase 1 (flag, off by default): sea, beaches, island pines. */}
        {ISLAND_ON ? <IslandArt /> : null}
      </group>
      <GrottoRoom />
    </>
  );
}

