import { OAK_HILL, OAK_WELL, OLD_GREEN_DRESS, OAK_HOUSE_AT, OAK_PADDOCK } from "./oakHill";
import { AshHallGuide } from "./ashHallGuide";
import { ranchFenceRuns } from "./ranchRules";
import { collideOakHill } from "./oakHillCollide";
import { castleTrapDoorOpen } from "../castleVault";
import { FIRE_NEEDS_WAYSTONE, MARSH_BY_POND } from "../order";
import { payOnce } from "./discovery";
import { rockGeo, rockSolidMaterial } from "./rockMat";
import { useFrame } from "@react-three/fiber";
import { Stump } from "./stump";
import { LushRiver, pondDisc, waterMaterial } from "./lush/water";
import { TOWN_DRAIN } from "./lush/waterRuns";
import { SpringHead } from "./waterArt";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { WorldId } from "../types";
import type { GemId } from "../content";
import { useGame, worldUnlocked } from "../store";
import { GREEN_CAMPFIRE, heightAt, padRetainWalls, pathU, POND, VX as FIELD_VX, VZ as FIELD_VZ, VR as FIELD_VR, vWorld, pondSurfaceY, pondDrainAmt, POND_DRAIN_MAX, mainPondDrained, WELL_AT, WELL_TWO, vPull } from "./field";
import { pushAabb } from "./house";
import { live } from "./live";
import { sfx } from "../audio";
import { N64Well, Flame } from "./actors";
import { TownSigns } from "./signs";
import { lamb as stdLamb, type MatKind } from "./mats";
import { sampleH } from "./lush/grid";
import { Near } from "./nearMount";
import { RockCrack } from "./crack";
import { LushForest, type TreeSpec } from "./lush/trees";
import { useDisposable } from "./useDisposable";

export const VX = FIELD_VX;
export const VZ = FIELD_VZ;
export const VR = FIELD_VR;
export const VILLAGE_NAME = "Oakstead";

export const FIRE_PIT = GREEN_CAMPFIRE;
export { WELL_AT, WELL_TWO };
export const FOUNTAIN = { ...vPull(VX + 2, VZ - 18) };
export const PADDOCK = { ...OAK_PADDOCK };
/** Bramble's farm lot (matches townLife FARM_AT). */
export const FARM_LOT = { ...OAK_HOUSE_AT.farm! };
export const WAGON_AT = { ...vPull(VX + 16, VZ - 6) };
export const HAY = { ...vPull(VX - 16, VZ + 18) };
export const STALL = vWorld(18, -42);
export const MILL_AT = vWorld(2, -116);

function lamb(color: string, extra?: { emissive?: string; emit?: number; kind?: MatKind }) {
  return stdLamb(color, extra);
}

const FIRE_R = 2.45;
export const fireChairs: { x: number; z: number; yaw: number }[] = [0.35, 1.85, 3.35].map((a) => ({
  x: FIRE_PIT.x + Math.sin(a) * FIRE_R,
  z: FIRE_PIT.z + Math.cos(a) * FIRE_R,
  // The rig faces -z, so yaw a looks back along (-sin a, -cos a): straight at the fire (a + PI sat you facing away).
  yaw: a,
}));

export function inVillage(x: number, z: number) {
  // Run 471 OAK_HILL: Oakstead is the village hill now.
  return Math.hypot(x - OAK_HILL.x, z - OAK_HILL.z) < OAK_HILL.r;
}

export const TEMPLE_GATES: { world: WorldId; x: number; z: number; color: string; name: string; bomb?: boolean }[] = [
  { world: "cavern", x: 22.6, z: 9.4, color: "#e07a28", name: "a dark mouth" },
  // Marsh and crater used to sit at (252,-462) and (640,-260), outside the heartland ridge with no way through,
  // so their jewels and suits could not be earned. Now: the marsh mouth on the wet bank south-east of the village
  // pond, the crag in the east foothills just south of the Stone Road. Interiors and gating are unchanged.
  { world: "marsh", x: -84, z: -176, color: "#2a6ad8", name: "a wet mouth" },
  { world: "crater", x: 172, z: -104, color: "#d42838", name: "a red arch" },
];

/** Optional caves. Not jewels. People mention them. */
export const SECRET_MOUTHS: { world: WorldId; x: number; z: number; name: string }[] = [
  { world: "grove", x: -160, z: -70, name: "a quiet crack" },
  { world: "ridge", x: 190, z: -30, name: "a high shelf" },
];

/**
 * Run 149 FINISHABLE (completability audit): the later worlds had no way in except the cheat list. Each now has a
 * mouth out in the heartland (a lit arch, walk in: fade, load), shut until `worldUnlocked` says its turn has come.
 * Echo's sits by the Echo Glade. The keep is entered from the castle hall once all three jewels are placed.
 */
export const ARC_MOUTHS: { world: WorldId; x: number; z: number; color: string; name: string }[] = [
  { world: "lake", x: -116, z: -118, color: "#3a8ad8", name: "a blue-lit arch" },
  { world: "grave", x: -80, z: 98, color: "#8a8aa8", name: "a grey arch" },
  { world: "waste", x: 130, z: -52, color: "#c8a050", name: "a sandy arch" },
  { world: "echo", x: 136, z: 20, color: "#c8c0e8", name: "a pale arch" },
  { world: "spire", x: 70, z: 104, color: "#e0e0f0", name: "a tall arch" },
  { world: "fen", x: -62, z: -46, color: "#5a8a4a", name: "a mossy arch" },
  { world: "hollow", x: -44, z: 38, color: "#7a5a3a", name: "a root arch" },
  { world: "vault", x: 76, z: 38, color: "#e8c040", name: "a crowned arch" },
];

/** Brief 20: jewel temples whose old field arch is gone (Sun Hollow: its own mouth; Fire: the shaft; Water: the pond swirl). */
export function noFieldArch(world: WorldId | string) {
  return world === "cavern" || (world === "crater" && FIRE_NEEDS_WAYSTONE) || (world === "marsh" && MARSH_BY_POND);
}

/**
 * Run 197 DOOR_FACING: the later temples' arches and the secret caves face the middle of the Field (they all faced
 * +z, so from the Field you walked up to the blank back of a rock). The three jewel gates keep +z.
 */
export function mouthYaw(m: { world: WorldId | string; x: number; z: number }) {
  if (TEMPLE_GATES.some((g) => g.world === m.world)) return 0;
  return Math.atan2(-m.x, -m.z);
}
/** A point `d` m out in front of a mouth (along its facing); `side` m to its right. */
export function mouthFront(m: { world: WorldId | string; x: number; z: number }, d: number, side = 0) {
  const yaw = mouthYaw(m);
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return { x: m.x + s * d + c * side, z: m.z + c * d - s * side };
}

export function worldGateOpen(world: WorldId, cleared: string[], gems: Record<GemId, boolean> | Record<string, boolean>) {
  // Brief 20 phase 2: the jewel temples open in order (Fire, Water, Forest); the sealed crag is gone.
  // Brief 20 phase 5: the old red crater arch is gone from the field; the only way into the Cinder Pit is the shaft.
  if (world === "crater" && FIRE_NEEDS_WAYSTONE) return false;
  if (TEMPLE_GATES.some((g) => g.world === world)) return worldUnlocked(world, cleared as WorldId[], gems as Record<GemId, boolean>);
  if (world === "keep") return castleTrapDoorOpen(useGame.getState().gemsPlaced);
  if (SECRET_MOUTHS.some((m) => m.world === world) || ARC_MOUTHS.some((m) => m.world === world)) {
    return worldUnlocked(world, cleared as WorldId[], gems as Record<GemId, boolean>);
  }
  return false;
}

function pushRing(x: number, z: number, cx: number, cz: number, r: number) {
  const dx = x - cx;
  const dz = z - cz;
  const d = Math.hypot(dx, dz);
  if (d >= r || d < 0.0001) return null;
  const u = r / d;
  return { x: cx + dx * u, z: cz + dz * u };
}

export type FenceSeg = { ax: number; az: number; bx: number; bz: number; gate?: { t: number; w: number } };

/** Run 177 OAKSTEAD outdoor polish: MeadowFences draws the sheep pen (+ farmyard until Run 536) only (no retired-cottage runs). */
export const FENCES_DRAWN = true;
export function allFenceRuns(): FenceSeg[] {
  const px = PADDOCK.x;
  const pz = PADDOCK.z;
  // Sheep pen around PADDOCK (gate on the west rail toward the square).
  const pen: FenceSeg[] = [
    { ax: px - 6.9, az: pz - 6.2, bx: px + 6.9, bz: pz - 6.2 },
    { ax: px - 6.9, az: pz + 6.2, bx: px + 6.9, bz: pz + 6.2 },
    { ax: px - 7.2, az: pz - 5.6, bx: px - 7.2, bz: pz + 5.6, gate: { t: 0.5, w: 1.9 } },
    { ax: px + 7.2, az: pz - 5.6, bx: px + 7.2, bz: pz + 5.6 },
  ];
  // Run 536 TERRACE_STAIRS (NUM-8): Bramble's old farmyard fence moved up onto the farm terrace with the farmhouse
  // (Run 471) and boxed it in: the side rails left no gap beside the house walls and the front rail only ~0.16 m.
  // Removed so the terrace is open round the house. The sheep pen and the hen pen stay.
  const farm: FenceSeg[] = [];
  // Run 502 RANCH (NUM-58): the rancher's hen pen on the green east of the sheep paddock.
  return [...pen, ...farm, ...ranchFenceRuns()];
}

function collideFenceSeg(
  x: number,
  z: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
  thick: number,
  gate?: { t: number; w: number },
) {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  let t = (x - ax) * ux + (z - az) * uz;
  t = Math.max(0, Math.min(len, t));
  if (gate && Math.abs(t - gate.t * len) < gate.w * 0.5) return null;
  const cx = ax + ux * t;
  const cz = az + uz * t;
  const d = Math.hypot(x - cx, z - cz);
  if (d >= thick || d < 1e-6) return null;
  if (live.y > heightAt(cx, cz) + 0.9) return null;
  const u = thick / d;
  return { x: cx + (x - cx) * u, z: cz + (z - cz) * u };
}

export function fencePerch(x: number, z: number) {
  let y = 0;
  for (const s of FENCES_DRAWN ? allFenceRuns() : []) {
    const dx = s.bx - s.ax;
    const dz = s.bz - s.az;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    let t = (x - s.ax) * ux + (z - s.az) * uz;
    t = Math.max(0, Math.min(len, t));
    if (s.gate && Math.abs(t - s.gate.t * len) < s.gate.w * 0.5) continue;
    const cx = s.ax + ux * t;
    const cz = s.az + uz * t;
    if (Math.hypot(x - cx, z - cz) < 0.42) y = Math.max(y, heightAt(cx, cz) + 1.08);
  }
  return y;
}

export const villageTrace = { on: false, tags: [] as string[] };
export function collideVillage(nx: number, nz: number, _sprint = false): { x: number; z: number } | null {
  if (live.house || live.doorUse) return null;
  let x = nx;
  let z = nz;
  let hit = false;
  const apply = (p: { x: number; z: number } | null, tag = "") => {
    if (!p) return;
    if (villageTrace.on) villageTrace.tags.push(tag);
    x = p.x;
    z = p.z;
    hit = true;
  };
  apply(pushRing(x, z, FIRE_PIT.x, FIRE_PIT.z, 1.05), "fire");
  for (const c of fireChairs) apply(pushRing(x, z, c.x, c.z, 0.32), "chair");
  // Run 471 OAK_HILL: the old green's fire, wells, fountain, wagon and hay went with the town (oakHillArt draws and
  // collides the new ones); the beacons now stand round Oakstead's well on the hill.
  if (OLD_GREEN_DRESS) {
    apply(pushRing(x, z, WELL_AT.x, WELL_AT.z, 0.92), "well");
    apply(pushRing(x, z, WELL_TWO.x, WELL_TWO.z, 0.92), "well2");
    apply(pushRing(x, z, FOUNTAIN.x, FOUNTAIN.z, 1.05), "fountain");
  }
  for (const b of BEACONS) apply(pushRing(x, z, b.x, b.z, 0.62), "beacon");
  if (OLD_GREEN_DRESS) {
    apply(pushAabb(x, z, WAGON_AT.x, WAGON_AT.z, 1.15, 0.55, 0.28), "wagon");
    apply(pushAabb(x, z, HAY.x, HAY.z, 0.7, 0.55, 0.28), "hay");
  }
  apply(collideOakHill(x, z), "oakhill");
  // Run 177 OAKSTEAD outdoor polish: solid matches drawn pen + farmyard rails (FENCES_DRAWN).
  for (const s of FENCES_DRAWN ? allFenceRuns() : []) {
    apply(collideFenceSeg(x, z, s.ax, s.az, s.bx, s.bz, 0.42, s.gate), "fence");
  }
  for (const w of OLD_GREEN_DRESS ? padRetainWalls() : []) apply(pushAabb(x, z, w.x, w.z, w.alongX ? 1.05 : 0.45, w.alongX ? 0.45 : 1.05, 0.32), "retain");
  apply(pushAabb(x, z, WOOD_ARCH.x - 1.35, WOOD_ARCH.z, 0.28, 0.28, 0.32), "arch");
  apply(pushAabb(x, z, WOOD_ARCH.x + 1.35, WOOD_ARCH.z, 0.28, 0.28, 0.32), "arch");
  return hit ? { x, z } : null;
}

// Brief 20 phase 2: the sealed crag (the only gate collider) is gone; a shut entrance is simply not there.
export function collideGates(_nx: number, _nz: number): { x: number; z: number } | null {
  return null;
}

function LogSeat({ x, z, yaw }: { x: number; z: number; yaw: number }) {
  const y = heightAt(FIRE_PIT.x + x, FIRE_PIT.z + z) - heightAt(FIRE_PIT.x, FIRE_PIT.z);
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      <Stump r={0.3} h={0.32} rotation={yaw * 3} />
    </group>
  );
}

function VillageFire() {
  const [night, setNight] = useState(false);
  useFrame(({ clock }) => {
    if (live.night !== night) setNight(live.night);
    if (live.house) return;
    let found = false;
    for (const c of fireChairs) {
      if (Math.hypot(live.x - c.x, live.z - c.z) < 0.7) {
        live.nearChair = true;
        live.sitAt = { x: c.x, z: c.z, yaw: c.yaw, warm: true };
        live.sitFresh = live.playT;
        found = true;
        break;
      }
    }
    if (!found && !live.sit) {
      if (live.sitAt && fireChairs.some((c) => Math.hypot(live.sitAt!.x - c.x, live.sitAt!.z - c.z) < 0.2)) {
        live.nearChair = false;
        live.sitAt = null;
      }
    }
    void clock;
  });
  const y = heightAt(FIRE_PIT.x, FIRE_PIT.z);
  const boost = 1 + (live.fires.find((f) => Math.hypot(f.x - FIRE_PIT.x, f.z - FIRE_PIT.z) < 2)?.boost ?? 0) * 0.12;
  const rocks = [
    0.12, 0.7, 1.2, 1.75, 2.3, 2.85, 3.4, 3.95, 4.5, 5.05, 5.6, 6.15,
  ];
  return (
    <group name="green-campsite" position={[FIRE_PIT.x, y, FIRE_PIT.z]}>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[1.15, 14]} />
        {lamb("#3a2c20")}
      </mesh>
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.62, 12]} />
        {lamb("#2a1c14")}
      </mesh>
      {rocks.map((a, i) => {
        const r = 0.92 + (i % 3) * 0.06;
        const s = 0.15 + (i % 4) * 0.035;
        return (
          <mesh geometry={rockGeo(s)}
            key={i}
            position={[Math.sin(a) * r, 0.1, Math.cos(a) * r]}
            rotation={[0.25 * ((i % 3) - 1), a, 0.2 * (i % 2)]}
            scale={[1, 0.62 + (i % 3) * 0.12, 0.85]}
            castShadow
          >
            {lamb(i % 2 ? "#6a6458" : "#5a5448")}
          </mesh>
        );
      })}
      {[0.2, 1.4, 2.5].map((a, i) => (
        <mesh key={`lg${i}`} position={[Math.sin(a) * 0.16, 0.1, Math.cos(a) * 0.16]} rotation={[0.12, a + 0.4, 0.55]} castShadow>
          <cylinderGeometry args={[0.055, 0.07, 0.48, 6]} />
          {lamb(i % 2 ? "#3a2418" : "#2a1c12")}
        </mesh>
      ))}
      <Flame scale={1.15 * boost} light={false} />
      <pointLight color="#ffad55" intensity={night ? 7 : 3.5} distance={12} decay={1.6} position={[0, 1.7, 0]} />
      {fireChairs.map((c, i) => (
        <LogSeat key={i} x={c.x - FIRE_PIT.x} z={c.z - FIRE_PIT.z} yaw={c.yaw} />
      ))}
      <group position={[-5.6, 0, 1.8]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[(i % 2) * 0.28, 0.14 + Math.floor(i / 2) * 0.16, (i % 2) * 0.06]} rotation={[0.05, 0.4, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.09, 0.1, 0.72, 6]} />
            {lamb("#6a4428", { kind: "wood" })}
          </mesh>
        ))}
      </group>
      <group position={[5.4, 0, -1.5]}>
        <Stump r={0.3} h={0.62} rotation={0.8} />
        <mesh position={[0.72, 0.22, 0.25]} castShadow>
          <cylinderGeometry args={[0.2, 0.22, 0.42, 8]} />
          {lamb("#5a4630", { kind: "wood" })}
        </mesh>
      </group>
    </group>
  );
}

/**
 * One stone beacon per jewel temple around present-day Oakstead's well. Dark until that dungeon is finished; then it burns, with
 * the temple's banner hung under the bowl, so the village visibly remembers each one.
 */
export const BEACONS = TEMPLE_GATES.map((g, i) => {
  const a = -Math.PI / 6 + (i * Math.PI * 2) / TEMPLE_GATES.length;
  return { world: g.world, color: g.color, x: OAK_WELL.x + Math.cos(a) * 4.2, z: OAK_WELL.z + Math.sin(a) * 4.2 };
});

export function DungeonBeacons() {
  const cleared = useGame((s) => s.worldsCleared);
  useFrame(() => {
    live.beaconsLit = BEACONS.filter((b) => cleared.includes(b.world)).length;
  });
  return (
    <group>
      {BEACONS.map((b) => {
        const lit = cleared.includes(b.world);
        const y = heightAt(b.x, b.z);
        return (
          <group key={b.world} position={[b.x, y, b.z]} rotation={[0, Math.atan2(b.x - OAK_WELL.x, b.z - OAK_WELL.z), 0]} name={`beacon-${b.world}${lit ? "-lit" : ""}`}>
            <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.28, 0.36, 1.1, 7]} />
              {lamb("#8a8478", { kind: "stone" })}
            </mesh>
            <mesh position={[0, 1.2, 0]} castShadow>
              <cylinderGeometry args={[0.48, 0.3, 0.26, 8]} />
              {lamb(lit ? "#5a4a3a" : "#4a4640", { kind: "stone" })}
            </mesh>
            {lit ? (
              <>
                <group position={[0, 1.38, 0]}>
                  <Flame scale={1.5} />
                </group>
                <pointLight position={[0, 1.9, 0]} color="#ffb060" intensity={3} distance={9} />
                <mesh position={[0, 0.72, 0.31]}>
                  <boxGeometry args={[0.5, 0.62, 0.03]} />
                  {lamb(b.color, { kind: "cloth" })}
                </mesh>
              </>
            ) : null}
          </group>
        );
      })}
    </group>
  );
}

function OakFountain() {
  const spray = useRef<THREE.Mesh>(null);
  const y = heightAt(FOUNTAIN.x, FOUNTAIN.z);
  useFrame(({ clock }) => {
    if (!spray.current) return;
    const t = clock.elapsedTime;
    spray.current.scale.setScalar(0.88 + Math.sin(t * 3.2) * 0.12);
    spray.current.position.y = 1.15 + Math.sin(t * 4) * 0.06;
  });
  return (
    <group position={[FOUNTAIN.x, y, FOUNTAIN.z]}>
      <mesh position={[0, 0.16, 0]} receiveShadow>
        <cylinderGeometry args={[1.55, 1.7, 0.32, 16]} />
        {lamb("#9a9488", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.42, 0]} castShadow>
        <cylinderGeometry args={[1.48, 1.48, 0.22, 16]} />
        {lamb("#7a746c", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 1.32, 20]} />
        {lamb("#8a8478", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.48, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.22, 16]} />
        <meshLambertMaterial color="#4a90a0" transparent opacity={0.7} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.72, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.28, 0.7, 10]} />
        {lamb("#8a8478")}
      </mesh>
      <mesh position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.42, 0.48, 0.14, 12]} />
        {lamb("#9a9488")}
      </mesh>
      <mesh ref={spray} position={[0, 1.18, 0]}>
        <coneGeometry args={[0.14, 0.42, 7]} />
        <meshLambertMaterial color="#8ec8d8" transparent opacity={0.5} depthWrite={false} />
      </mesh>
    </group>
  );
}

function PaddockRails() {
  const y = heightAt(PADDOCK.x, PADDOCK.z);
  return (
    <group>
      <mesh position={[PADDOCK.x, y + 0.02, PADDOCK.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[13, 11]} />
        <meshLambertMaterial color="#8a7a4a" />
      </mesh>
    </group>
  );
}

function WagonWheel({ x, z }: { x: number; z: number }) {
  // Run 42 (Payton): a real cart wheel: iron-shod rim, hub, eight spokes, so it reads as a wagon at a glance.
  return (
    <group position={[x, 0.46, z]}>
      <mesh castShadow>
        <torusGeometry args={[0.42, 0.06, 6, 18]} />
        {lamb("#3a2614")}
      </mesh>
      <mesh>
        <torusGeometry args={[0.46, 0.025, 4, 18]} />
        {lamb("#4a4a50")}
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 0.16, 8]} />
        {lamb("#2a1c10")}
      </mesh>
      {Array.from({ length: 8 }, (_, k) => (
        <mesh key={k} rotation={[0, 0, (k * Math.PI) / 8]}>
          <boxGeometry args={[0.05, 0.8, 0.04]} />
          {lamb("#6a4424")}
        </mesh>
      ))}
    </group>
  );
}

function Wagon() {
  const y = heightAt(WAGON_AT.x, WAGON_AT.z);
  const plank = "#8a5a2c";
  return (
    <group position={[WAGON_AT.x, y, WAGON_AT.z]}>
      {/* Plank bed with visible boards. */}
      {[-0.39, -0.13, 0.13, 0.39].map((z) => (
        <mesh key={z} position={[0, 0.8, z]} castShadow receiveShadow>
          <boxGeometry args={[2.0, 0.08, 0.24]} />
          {lamb(z > 0 ? plank : "#7a4e26")}
        </mesh>
      ))}
      {/* Side boards and end boards, with corner stakes. */}
      {[-0.52, 0.52].map((z) => (
        <mesh key={z} position={[0, 1.04, z]} castShadow>
          <boxGeometry args={[2.0, 0.4, 0.06]} />
          {lamb("#6a3e1c")}
        </mesh>
      ))}
      {[-0.98, 0.98].map((x) => (
        <mesh key={x} position={[x, 1.0, 0]} castShadow>
          <boxGeometry args={[0.06, 0.32, 1.04]} />
          {lamb("#6a3e1c")}
        </mesh>
      ))}
      {[-0.98, 0.98].flatMap((x) =>
        [-0.52, 0.52].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 1.08, z]}>
            <boxGeometry args={[0.09, 0.52, 0.09]} />
            {lamb("#4a2a12")}
          </mesh>
        )),
      )}
      {/* Axles under the bed. */}
      {[-0.62, 0.62].map((x) => (
        <mesh key={x} position={[x, 0.46, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 1.3, 6]} />
          {lamb("#3a3a40")}
        </mesh>
      ))}
      {[-0.62, 0.62].flatMap((x) => [-0.6, 0.6].map((z) => <WagonWheel key={`${x}${z}`} x={x} z={z} />))}
      {/* Tongue (shaft) with a cross handle, resting on the ground. */}
      <mesh position={[1.75, 0.45, 0]} rotation={[0, 0, 0.22]} castShadow>
        <boxGeometry args={[1.6, 0.08, 0.08]} />
        {lamb("#6a4424")}
      </mesh>
      <mesh position={[2.52, 0.28, 0]}>
        <boxGeometry args={[0.07, 0.07, 0.7]} />
        {lamb("#6a4424")}
      </mesh>
      {/* Load: a crate and a heap of hay. */}
      <mesh position={[-0.5, 1.12, 0.05]} rotation={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.6, 0.55, 0.6]} />
        {lamb("#b08048")}
      </mesh>
      <mesh position={[-0.5, 1.12, 0.05]} rotation={[0, 0.2, 0]}>
        <boxGeometry args={[0.62, 0.08, 0.62]} />
        {lamb("#6a4424")}
      </mesh>
      <mesh position={[0.4, 1.02, 0]} scale={[1, 0.55, 0.85]} castShadow>
        <sphereGeometry args={[0.55, 8, 6]} />
        {lamb("#d8b450")}
      </mesh>
    </group>
  );
}

function HayBale() {
  const y = heightAt(HAY.x, HAY.z);
  return (
    <group position={[HAY.x, y, HAY.z]}>
      <mesh position={[0, 0.38, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.45, 0.7, 8]} />
        {lamb("#c4a050")}
      </mesh>
    </group>
  );
}

/** Wheel sits against the east wall, turning on an east-west axle (the plane of the wheel is parallel to the wall). */
export const MILL_WHEEL = { dx: 3.85, y: 2.15, r: 1.55 };

function MillHouse() {
  const y = heightAt(MILL_AT.x, MILL_AT.z);
  const wheel = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    live.millSpin += dt * 0.55;
    if (wheel.current) wheel.current.rotation.x = live.millSpin;
  });
  const W = 6.4;
  const D = 5.8;
  const H = 4.2;
  const plaster = "#e2d4ba";
  const beam = "#5a3c24";
  const stone = "#857a6a";
  const frontZ = D / 2;
  // Timber frame on one wall: corner posts, sill and top plates, mid rail and two braces.
  const post = (px: number, pz: number, k: string) => (
    <mesh key={k} position={[px, 1.05 + (H - 1.05) / 2, pz]} castShadow>
      <boxGeometry args={[0.24, H - 1.05, 0.24]} />
      {lamb(beam, { kind: "wood" })}
    </mesh>
  );
  const win = (px: number, py: number, pz: number, ry: number, k: string) => (
    <group key={k} position={[px, py, pz]} rotation={[0, ry, 0]}>
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[0.78, 0.86, 0.06]} />
        {lamb("#2a2016", { emissive: "#ffb860", emit: 0.18 })}
      </mesh>
      {/* frame + cross mullion */}
      {[
        [0, 0.47, 0.98, 0.1],
        [0, -0.47, 0.98, 0.1],
        [-0.44, 0, 0.1, 0.98],
        [0.44, 0, 0.1, 0.98],
        [0, 0, 0.06, 0.86],
        [0, 0, 0.78, 0.06],
      ].map(([fx, fy, w, h], i) => (
        <mesh key={i} position={[fx, fy, 0.07]}>
          <boxGeometry args={[w, h, 0.08]} />
          {lamb(beam, { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, -0.56, 0.12]}>
        <boxGeometry args={[1.08, 0.08, 0.2]} />
        {lamb("#9a8a74", { kind: "stone" })}
      </mesh>
      {/* shutters, swung open */}
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * 0.66, 0, 0.08]} castShadow>
          <boxGeometry args={[0.36, 0.92, 0.05]} />
          {lamb("#4f6a46", { kind: "wood" })}
        </mesh>
      ))}
    </group>
  );
  return (
    <group position={[MILL_AT.x, y, MILL_AT.z]}>
      {/* Fieldstone plinth, a touch proud of the walls. */}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.3, 1.2, D + 0.3]} />
        {lamb(stone, { kind: "stone" })}
      </mesh>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => (
        <mesh key={`q${sx}${sz}`} position={[sx * (W / 2 + 0.12), 0.6, sz * (D / 2 + 0.12)]} castShadow>
          <boxGeometry args={[0.5, 1.26, 0.5]} />
          {lamb("#958a78", { kind: "stone" })}
        </mesh>
      )))}
      {/* Plastered upper walls. */}
      <mesh position={[0, 1.1 + (H - 1.1) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, H - 1.1, D]} />
        {lamb(plaster, { kind: "plaster" })}
      </mesh>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => post(sx * (W / 2 - 0.02), sz * (D / 2 - 0.02), `p${sx}${sz}`)))}
      {/* Sill, mid rail and top plate wrap all four walls. */}
      {[1.16, 2.62, H - 0.08].flatMap((py, j) => [
        <mesh key={`rx${j}`} position={[0, py, 0]}>
          <boxGeometry args={[W + 0.06, j === 1 ? 0.14 : 0.2, D + 0.06]} />
          {lamb(beam, { kind: "wood" })}
        </mesh>,
      ])}
      {/* Braces on the long walls. */}
      {[-1, 1].flatMap((sz) => [-1, 1].map((sx) => (
        <mesh key={`b${sx}${sz}`} position={[sx * 2.35, 3.38, sz * (D / 2 + 0.03)]} rotation={[0, 0, sx * 0.72]}>
          <boxGeometry args={[0.14, 1.22, 0.06]} />
          {lamb(beam, { kind: "wood" })}
        </mesh>
      )))}
      {/* Windows: two either side of the door, one high on each gable side. */}
      {win(-1.95, 1.95, frontZ, 0, "w1")}
      {win(1.95, 1.95, frontZ, 0, "w2")}
      {win(-W / 2, 3.3, 0, -Math.PI / 2, "w3")}
      {win(-1.6, 3.3, -frontZ, Math.PI, "w4")}
      {/* Door: plank leaf, chunky frame, stone step and a lintel. */}
      <mesh position={[0, 1.15, frontZ + 0.02]} castShadow>
        <boxGeometry args={[1.15, 2.2, 0.12]} />
        {lamb("#3e2a18", { kind: "wood" })}
      </mesh>
      {[-0.36, 0, 0.36].map((px) => (
        <mesh key={px} position={[px, 1.15, frontZ + 0.09]}>
          <boxGeometry args={[0.03, 2.1, 0.02]} />
          {lamb("#24180e", { kind: "wood" })}
        </mesh>
      ))}
      {[-0.66, 0.66].map((px) => (
        <mesh key={`j${px}`} position={[px, 1.2, frontZ + 0.08]} castShadow>
          <boxGeometry args={[0.18, 2.4, 0.2]} />
          {lamb(beam, { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 2.45, frontZ + 0.1]} castShadow>
        <boxGeometry args={[1.7, 0.24, 0.26]} />
        {lamb(beam, { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.06, frontZ + 0.45]} receiveShadow>
        <boxGeometry args={[1.6, 0.14, 0.7]} />
        {lamb("#8e8474", { kind: "stone" })}
      </mesh>
      {/* Hipped shingle roof with a real overhang, a fascia band and a vented lantern on top. */}
      <mesh position={[0, H - 0.02, 0]}>
        <boxGeometry args={[W + 1.0, 0.16, D + 1.0]} />
        {lamb("#4a3020", { kind: "wood" })}
      </mesh>
      <mesh position={[0, H + 0.08 + 1.2, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, (D + 1.0) / (W + 1.0)]} castShadow>
        <coneGeometry args={[(W + 1.0) * Math.SQRT1_2, 2.4, 4]} />
        {lamb("#5a463a", { kind: "shingle" })}
      </mesh>
      <mesh position={[0, H + 0.3 + 1.05, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, (D + 1.0) / (W + 1.0)]}>
        <coneGeometry args={[(W + 0.4) * Math.SQRT1_2, 2.1, 4]} />
        {lamb("#4a3a30", { kind: "shingle" })}
      </mesh>
      <group position={[0, H + 2.25, 0]}>
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[0.9, 0.6, 0.9]} />
          {lamb("#cdbd9f", { kind: "plaster" })}
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[0, 0.3, sd * 0.46]}>
            <boxGeometry args={[0.5, 0.3, 0.04]} />
            {lamb("#24180e", { kind: "wood" })}
          </mesh>
        ))}
        <mesh position={[0, 0.84, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[0.85, 0.55, 4]} />
          {lamb("#4a3a30", { kind: "shingle" })}
        </mesh>
      </group>
      {/* Axle housing through the east wall. */}
      <mesh position={[W / 2 + 0.2, MILL_WHEEL.y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.22, 0.26, 0.5, 8]} />
        {lamb("#6a665e", { kind: "stone" })}
      </mesh>
      {/* Overshot flume: a trough on trestles feeding the top of the wheel. */}
      <group position={[MILL_WHEEL.dx, MILL_WHEEL.y + MILL_WHEEL.r + 0.42, 0]}>
        <mesh position={[0, 0, -2.6]} rotation={[0.08, 0, 0]} castShadow>
          <boxGeometry args={[0.62, 0.12, 4.2]} />
          {lamb("#6a4a2c", { kind: "wood" })}
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.3, 0.14, -2.6]} rotation={[0.08, 0, 0]}>
            <boxGeometry args={[0.06, 0.3, 4.2]} />
            {lamb("#5a3c24", { kind: "wood" })}
          </mesh>
        ))}
        <mesh position={[0, 0.08, -2.6]} rotation={[0.08, 0, 0]}>
          <boxGeometry args={[0.5, 0.04, 4.15]} />
          {lamb("#6fa6c0", { kind: "water" })}
        </mesh>
        {[-2.2, -4.1].map((pz) => (
          <mesh key={pz} position={[0, -(MILL_WHEEL.y + MILL_WHEEL.r + 0.42) / 2 + (pz < -3 ? 0.15 : 0), pz]} castShadow>
            <boxGeometry args={[0.16, MILL_WHEEL.y + MILL_WHEEL.r + 0.42 + (pz < -3 ? 0.3 : 0), 0.16]} />
            {lamb("#4a3220", { kind: "wood" })}
          </mesh>
        ))}
      </group>
      {/* The wheel: twin rims, sixteen spokes, paddles between the rims, iron hub. */}
      <group position={[MILL_WHEEL.dx, MILL_WHEEL.y, 0]}>
        <group ref={wheel}>
          {[-0.3, 0.3].map((ox) => (
            <mesh key={`r${ox}`} position={[ox, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
              <torusGeometry args={[MILL_WHEEL.r, 0.07, 6, 24]} />
              {lamb("#5a3d24", { kind: "wood" })}
            </mesh>
          ))}
          {[-0.3, 0.3].flatMap((ox) =>
            Array.from({ length: 4 }, (_, i) => (
              <mesh key={`s${ox}${i}`} position={[ox, 0, 0]} rotation={[(i / 4) * Math.PI, 0, 0]}>
                <boxGeometry args={[0.08, MILL_WHEEL.r * 2, 0.1]} />
                {lamb("#6a4a28", { kind: "wood" })}
              </mesh>
            )),
          )}
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <mesh key={`b${i}`} position={[0, Math.cos(a) * (MILL_WHEEL.r - 0.12), Math.sin(a) * (MILL_WHEEL.r - 0.12)]} rotation={[-a, 0, 0]} castShadow>
                <boxGeometry args={[0.66, 0.3, 0.06]} />
                {lamb("#7a5634", { kind: "wood" })}
              </mesh>
            );
          })}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.2, 0.2, 0.8, 8]} />
            {lamb("#3c3a36", { kind: "metal" })}
          </mesh>
        </group>
      </group>
      {/* Tail pool the wheel spills into. */}
      <mesh position={[MILL_WHEEL.dx, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.3, 3.8]} />
        {lamb("#5f93ad", { kind: "water" })}
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={`c${sd}`} position={[MILL_WHEEL.dx + sd * 0.72, 0.16, 0]} receiveShadow>
          <boxGeometry args={[0.18, 0.34, 4.0]} />
          {lamb(stone, { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}

/**
 * Run 158 b20 ENTRANCES (Payton: every cave mouth set into a cliff, never freestanding; the white quad on the rock and
 * the white diamond torch flames had to go): the arch is now cut into a crag of big rocks with a back wall and
 * shoulders (solid, collideArchCrags), the hole is a dark recess shading to black, the keystone is a carved stone
 * medallion with a small inset of the temple's colour, and the torches burn with real flame tongues (no point lights).
 */
// Run 177 CLIFF_SOLID: slightly fatter collide so the hero cannot wedge between shoulder rocks.
const ARCH_CRAG = { back: 3.3, r: 3.55 };
const ARCH_POST = { x: 1.42, z: 0.85, r: 0.62 };
export function collideArchCrags(nx: number, nz: number) {
  if (!onSurfaceCheap()) return null;
  for (const g of [...TEMPLE_GATES, ...ARC_MOUTHS]) {
    if (noFieldArch(g.world) || !worldGateOpen(g.world, useGame.getState().worldsCleared, useGame.getState().gems)) continue; // brief 20: shut = not there
    const c = mouthFront(g, -ARCH_CRAG.back);
    const dx = nx - c.x;
    const dz = nz - c.z;
    const d = Math.hypot(dx, dz);
    if (d < ARCH_CRAG.r && d > 1e-4) return { x: c.x + (dx / d) * ARCH_CRAG.r, z: c.z + (dz / d) * ARCH_CRAG.r };
    // Run 197: the two dressed-stone door posts are solid too.
    for (const sd of [-1, 1]) {
      const pp = mouthFront(g, ARCH_POST.z, sd * ARCH_POST.x);
      const px = nx - pp.x, pz = nz - pp.z, pd = Math.hypot(px, pz);
      if (pd < ARCH_POST.r && pd > 1e-4) return { x: pp.x + (px / pd) * ARCH_POST.r, z: pp.z + (pz / pd) * ARCH_POST.r };
    }
  }
  return null;
}
function onSurfaceCheap() {
  return !live.house && (!live.realm || live.realm === "surface");
}
let holeGeo: THREE.BufferGeometry | null = null;
/** A disc that shades from black at the middle to dark earth at the rim (reads as depth, not a flat black blob). */
function mouthHoleGeo() {
  if (holeGeo) return holeGeo;
  const g = new THREE.CircleGeometry(1, 20);
  const pos = g.attributes.position!;
  const col: number[] = [];
  const a = new THREE.Color("#030202");
  const b = new THREE.Color("#3a2a1a");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    c.copy(a).lerp(b, r * r);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  holeGeo = g;
  return g;
}
// Run 177 CLIFF_SOLID: denser overlapping masses so sky does not leak through "paper" seams.
const CRAG_ROCKS: { p: [number, number, number]; r: number; s: [number, number, number]; c: string }[] = [
  { p: [0, 2.3, -3.95], r: 3.15, s: [1.9, 1.35, 1.25], c: "#6a5c4a" }, // Run 197: set back so it doesn't fill the doorway
  { p: [-2.55, 1.5, -1.55], r: 2.35, s: [1.15, 1.25, 1.15], c: "#5e5242" },
  { p: [2.55, 1.4, -1.55], r: 2.35, s: [1.2, 1.2, 1.15], c: "#665846" },
  { p: [-1.15, 1.55, -2.35], r: 2.1, s: [1.2, 1.15, 1.1], c: "#645648" },
  { p: [1.15, 1.55, -2.35], r: 2.1, s: [1.2, 1.15, 1.1], c: "#6a5a46" },
  { p: [0.35, 4.15, -2.15], r: 1.85, s: [1.55, 0.95, 1.25], c: "#726450" },
  { p: [-1.55, 3.55, -1.85], r: 1.55, s: [1.15, 1.0, 1.1], c: "#5a4e40" },
  { p: [1.7, 3.4, -1.9], r: 1.55, s: [1.15, 0.95, 1.1], c: "#6e604c" },
  { p: [0, 2.9, -2.6], r: 2.4, s: [1.45, 1.2, 1.0], c: "#68604c" }, // solid core plug (Run 197: set back behind the passage)
  { p: [-2.9, 2.6, -2.2], r: 1.7, s: [1.05, 1.35, 1.15], c: "#5c5040" },
  { p: [2.9, 2.55, -2.2], r: 1.7, s: [1.05, 1.35, 1.15], c: "#625644" },
];
// Run 197 PLACE_LOOK (Field temple doors): cliff-coloured cracked-rock crag (same material and warm tans as the ring
// cliffs, not dark faceted brown blobs) with a dressed-stone temple doorway set into it: two posts, a lintel with the
// carved medallion, a threshold step and a tall dark opening that fades into the hill.
const CRAG_TANS = ["#a08462", "#98795a", "#8e7350", "#a68a66"];
function doorHoleGeo() {
  const g = new THREE.PlaneGeometry(1, 1, 6, 8);
  const pos = g.attributes.position!;
  const col: number[] = [];
  const a = new THREE.Color("#030202");
  const b = new THREE.Color("#2e2216");
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const u = Math.abs(pos.getX(i)) * 2;
    const v = pos.getY(i) + 0.5; // 0 bottom .. 1 top
    const r = Math.max(u, Math.abs(v - 0.42) * 1.6);
    c.copy(a).lerp(b, Math.min(1, r * r));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}
let doorHole: THREE.BufferGeometry | null = null;
/** secret: an optional cave (grove, ridge). No beacon beam and no lit torches, so it reads as a hidden find, not a temple door. */
function GateArch({ x, z, color, open, yaw = 0, secret = false }: { x: number; z: number; color: string; open: boolean; yaw?: number; secret?: boolean }) {
  const y = heightAt(x, z);
  const beam = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (beam.current) beam.current.opacity = 0.16 + Math.sin(t * 1.3) * 0.05;
  });
  const inset = useMemo(() => new THREE.Color(color).multiplyScalar(0.8), [color]);
  doorHole ??= doorHoleGeo();
  const dressed = "#b9a888";
  const dressedDark = "#a49478";
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      {/* The crag the doorway is set into: back wall, two shoulders and a cap, sunk into the ground. */}
      {CRAG_ROCKS.map((r, i) => (
        <mesh geometry={rockGeo(r.r, i % 6)} key={`c${i}`} position={r.p} rotation={[0.2 * i, i * 1.3, 0.1 * (i % 3)]} scale={r.s} castShadow receiveShadow>
          <primitive object={rockSolidMaterial(CRAG_TANS[i % CRAG_TANS.length], 0.075, 1.2)} attach="material" />
        </mesh>
      ))}
      {/* Foot rubble in the same rock, so the crag sits in the ground. */}
      {[-2.6, 2.7, -3.1, 3.2].map((s, i) => (
        <mesh geometry={rockGeo(0.55 + (i % 2) * 0.2, (i + 2) % 6)} key={`k${i}`} position={[s, 0.18, 0.2 - (i > 1 ? 1.1 : 0)]} rotation={[0.3, i * 0.9, 0.2]} scale={[1.1, 0.6, 0.9]} castShadow>
          <primitive object={rockSolidMaterial(CRAG_TANS[(i + 1) % CRAG_TANS.length], 0.075, 1.2)} attach="material" />
        </mesh>
      ))}
      {/* Dark passage behind the opening (side walls + floor), so it has depth from an angle. */}
      <mesh position={[0, 1.45, -0.2]}>
        <boxGeometry args={[2.2, 2.9, 1.9]} />
        <meshBasicMaterial color="#070504" side={THREE.BackSide} />
      </mesh>
      <mesh geometry={doorHole} position={[0, 1.45, 0.72]} scale={[2.16, 2.9, 1]}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      {/* Dressed-stone doorway: posts, lintel, threshold step. */}
      {[-1, 1].map((sd) => (
        <group key={`post${sd}`} position={[sd * ARCH_POST.x, 0, ARCH_POST.z]}>
          {/* Footing: runs well below grade so a door on a slope never hangs above the ground. */}
          <mesh position={[0, -0.7, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.96, 1.8, 0.96]} />
            {lamb(dressedDark, { kind: "stone" })}
          </mesh>
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.32, 0.92]} />
            {lamb(dressedDark, { kind: "stone" })}
          </mesh>
          <mesh position={[0, 1.65, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.68, 2.7, 0.7]} />
            {lamb(dressed, { kind: "stone" })}
          </mesh>
          <mesh position={[0, 3.05, 0]} castShadow>
            <boxGeometry args={[0.84, 0.22, 0.84]} />
            {lamb(dressedDark, { kind: "stone" })}
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.38, ARCH_POST.z]} castShadow receiveShadow>
        <boxGeometry args={[3.85, 0.5, 0.86]} />
        {lamb(dressed, { kind: "stone" })}
      </mesh>
      <mesh position={[0, 3.72, ARCH_POST.z - 0.05]} castShadow>
        <boxGeometry args={[3.2, 0.2, 0.7]} />
        {lamb(dressedDark, { kind: "stone" })}
      </mesh>
      <mesh position={[0, -0.65, 1.15]} receiveShadow>
        <boxGeometry args={[2.5, 1.5, 1.0]} />
        {lamb(dressedDark, { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.06, 1.15]} receiveShadow>
        <boxGeometry args={[2.5, 0.14, 1.0]} />
        {lamb(dressedDark, { kind: "stone" })}
      </mesh>
      {/* Keystone medallion on the lintel with a small inset of the temple's colour. */}
      <group position={[0, 3.38, ARCH_POST.z + 0.45]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.42, 0.46, 0.14, 12]} />
          {lamb("#c8b896", { kind: "stone" })}
        </mesh>
        <mesh position={[0, 0, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.22, 0.24, 0.06, 10]} />
          <meshLambertMaterial color={inset} emissive={color} emissiveIntensity={open && !secret ? 0.32 : 0.06} />
        </mesh>
      </group>
      {/* Torch posts with real flames, just outside the doorway. */}
      {(secret ? [] : [-2.25, 2.25]).map((s) => (
        <group key={`t${s}`} position={[s, 0, 1.45]}>
          <mesh position={[0, 0.8, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.11, 1.6, 6]} />
            {lamb("#4a3220", { kind: "wood" })}
          </mesh>
          <mesh position={[0, 1.62, 0]}>
            <cylinderGeometry args={[0.2, 0.12, 0.16, 6]} />
            {lamb("#3a3a3a", { kind: "metal" })}
          </mesh>
          {open ? (
            <group position={[0, 1.66, 0]}>
              <Flame scale={0.42} light={false} floor={false} />
            </group>
          ) : null}
        </group>
      ))}
      {open ? (
        <>
          {secret ? null : <pointLight position={[0, 1.6, 2.0]} color="#ffa050" intensity={1.6} distance={6} />}
          {/* Faint beacon so a kid can spot the temple from far off (not for secret caves). */}
          {secret ? null : (
            <mesh position={[0, 11.5, -0.35]}>
              <cylinderGeometry args={[0.35, 0.6, 14, 8, 1, true]} />
              <meshBasicMaterial ref={beam} color={color} transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          )}
        </>
      ) : null}
    </group>
  );
}

/** Dry-stone retaining walls where a house pad is cut into a hillside (Pell's table backs onto the slope). */
function RetainingWalls() {
  if (!OLD_GREEN_DRESS) return null;
  const walls = useMemo(() => padRetainWalls(), []);
  return (
    <group name="retainingWalls">
      {walls.map((w, i) => {
        const h = w.y1 - w.y0 + 0.35;
        return (
          <mesh key={i} position={[w.x, w.y0 + h / 2 - 0.15, w.z]} rotation={[0, (i % 3) * 0.02 - 0.02, 0]} castShadow receiveShadow>
            <boxGeometry args={[w.alongX ? 2.12 : 0.9, h, w.alongX ? 0.9 : 2.12]} />
            {lamb(i % 2 ? "#7c7264" : "#8a8070", { kind: "stone" })}
          </mesh>
        );
      })}
    </group>
  );
}

/** Nearest point on a path (pathU > 0.4) within 40 m of a gate, or null. */
function trailStart(x: number, z: number) {
  for (let r = 4; r <= 40; r += 1) {
    let best: { x: number; z: number } | null = null;
    let bu = 0.4;
    for (let a = 0; a < 48; a++) {
      const px = x + Math.cos((a / 48) * Math.PI * 2) * r;
      const pz = z + Math.sin((a / 48) * Math.PI * 2) * r;
      const u = pathU(px, pz);
      if (u > bu) {
        bu = u;
        best = { x: px, z: pz };
      }
    }
    if (best) return best;
  }
  return null;
}

/** Flat stepping stones from the nearest path to the gate's mouth, so the spot reads as a destination. */
function GateTrail({ x, z, end }: { x: number; z: number; end?: { x: number; z: number } }) {
  const ex0 = end?.x ?? x, ez0 = end?.z ?? z + 2.6;
  const stones = useMemo(() => {
    const a = trailStart(ex0, ez0);
    if (!a) return [];
    const ex = ex0;
    const ez = ez0;
    const len = Math.hypot(ex - a.x, ez - a.z);
    const n = Math.max(2, Math.round(len / 1.5));
    const out: { x: number; z: number; y: number; r: number; s: number }[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const wob = Math.sin(i * 2.3) * 0.35;
      const sx = a.x + (ex - a.x) * t + wob * ((ez - a.z) / (len || 1));
      const sz = a.z + (ez - a.z) * t - wob * ((ex - a.x) / (len || 1));
      out.push({ x: sx, z: sz, y: heightAt(sx, sz), r: i * 1.7, s: 0.42 + ((i * 7) % 3) * 0.06 });
    }
    return out;
  }, [ex0, ez0]);
  return (
    <group name="gateTrail">
      {stones.map((st, i) => (
        <mesh key={i} position={[st.x, st.y + 0.02, st.z]} rotation={[0, st.r, 0]} scale={[st.s * 1.25, 0.09, st.s]} receiveShadow>
          <cylinderGeometry args={[1, 1.08, 1, 6]} />
          {lamb(i % 2 ? "#8a8070" : "#9a907e", { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}

/** Temple gates and secret caves live out in the wilds, so they get their own Near rings (not the village's). */
// Brief 20 phase 1 HIDE_SEALED (Payton: the rock caves "shouldn't all be there" at the start): an entrance that is not
// open yet is not drawn at all (no arch, no trail, no collision, no "Sealed" hint); it appears on its turn. Phase 2:
// the Fire arch is open from the start (until the Waystone Hollow fall replaces it), Water after Fire, Forest after Water.
export function DungeonMouths({ worldId }: { worldId: WorldId }) {
  const cleared = useGame((s) => s.worldsCleared);
  const gems = useGame((s) => s.gems);
  useGame((s) => s.quests);
  useGame((s) => s.gemsPlaced);
  if (worldId !== "meadow") return null;
  return (
    <group>
      <RetainingWalls />
      {TEMPLE_GATES.filter((g) => !noFieldArch(g.world) && worldGateOpen(g.world, cleared, gems)).map((g) => (
        <Near key={g.world} x={g.x} z={g.z} r={160}>
          <GateArch x={g.x} z={g.z} color={g.color} open yaw={mouthYaw(g)} />
          <GateTrail x={g.x} z={g.z} end={mouthFront(g, 2.6)} />
        </Near>
      ))}
      {SECRET_MOUTHS.filter((m) => worldGateOpen(m.world, cleared, gems)).map((m) => (
        <Near key={m.world} x={m.x} z={m.z} r={110}>
          <GateArch x={m.x} z={m.z} color={m.world === "grove" ? "#6a9a58" : "#b0a088"} open secret yaw={mouthYaw(m)} />
        </Near>
      ))}
      {ARC_MOUTHS.filter((g) => worldGateOpen(g.world, cleared, gems)).map((g) => (
        <Near key={g.world} x={g.x} z={g.z} r={160}>
          <GateArch x={g.x} z={g.z} color={g.color} open yaw={mouthYaw(g)} />
          <GateTrail x={g.x} z={g.z} end={mouthFront(g, 2.6)} />
        </Near>
      ))}
    </group>
  );
}


function PondOutlet() {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = !mainPondDrained();
  });
  return (
    <group ref={g}>
      <LushRiver pts={TOWN_DRAIN} w={1.9} lift={0.12} bank={0.4} />
      <SpringHead pts={TOWN_DRAIN} half={0.95} bank={0.4} sink />
    </group>
  );
}

/** Its own Near ring in WorldCanvas: inside Village it unmounted whenever you actually stood at the pond. */
export function PondWater() {
  const water = useRef<THREE.Mesh>(null);
  // Edge tucks just under the shore shelf (see pondBasin), so the bank meets the water with no gap.
  const waterGeo = useDisposable(() => {
    const g = pondDisc(POND.r * 1.07, POND.r * 0.96, (a) => 1 + 0.12 * Math.sin(a * 2.5) + 0.08 * Math.cos(a * 4.1), 44);
    g.translate(POND.x, 0, POND.z);
    g.computeBoundingSphere();
    return g;
  }, []);
  useFrame(({ clock }) => {
    if (!water.current) return;
    const u = pondDrainAmt() / POND_DRAIN_MAX;
    const bob = u > 0.92 ? 0 : Math.sin(clock.elapsedTime * 0.5) * 0.03;
    water.current.position.y = pondSurfaceY() + bob;
    // The shelf goes dry first; the disc shrinks toward the deep middle so the door is not covered.
    const s = Math.max(0.06, 1 - u * 0.94);
    water.current.scale.set(s, 1, s);
    water.current.visible = u < 0.985;
  });
  return (
    <group>
      <mesh ref={water} geometry={waterGeo} position={[0, pondSurfaceY(), 0]}>
        <primitive object={waterMaterial("calm")} attach="material" />
      </mesh>
      {/* The pond's outlet lives here, not in TownLife: that ring is 78 m round the square and never reached it. */}
      <PondOutlet />
      {Array.from({ length: 14 }, (_, i) => {
        // Pebbles half-sunk on the waterline instead of flat brown discs on the grass.
        const a = (i / 14) * Math.PI * 2 + 0.1 + (i % 3) * 0.07;
        const wobble = 1 + 0.12 * Math.sin(a * 2.5) + 0.08 * Math.cos(a * 4.1);
        const k = 1.04 + (i % 2) * 0.05;
        const x = POND.x + Math.cos(a) * POND.r * 1.07 * k * wobble;
        const z = POND.z + Math.sin(a) * POND.r * 0.96 * k * wobble;
        const s = 0.32 + (i % 4) * 0.09;
        return (
          <mesh geometry={rockGeo(1)} key={i} position={[x, Math.max(heightAt(x, z), pondSurfaceY() - 0.1) + s * 0.15, z]} rotation={[0.3, a * 2, 0.2]} scale={[s * 1.3, s * 0.55, s]} castShadow receiveShadow>
            {lamb(i % 3 === 0 ? "#93734f" : i % 2 ? "#a1825f" : "#957550", { kind: "stone" })}
          </mesh>
        );
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + 0.18;
        const wobble = 1 + 0.12 * Math.sin(a * 2.5) + 0.08 * Math.cos(a * 4.1);
        const x = POND.x + Math.cos(a) * POND.r * 1.1 * 1.2 * wobble;
        const z = POND.z + Math.sin(a) * POND.r * 0.98 * 1.2 * wobble;
        return (
          <mesh key={`g${i}`} position={[x, heightAt(x, z) + 0.16, z]} rotation={[0.12, a, 0.06]}>
            <coneGeometry args={[0.065, 0.38, 4]} />
            {lamb("#4a7a32")}
          </mesh>
        );
      })}
    </group>
  );
}

function PondDock() {
  const y = heightAt(POND.x + 2.4, POND.z + 0.6);
  return (
    <group position={[POND.x + 2.4, y, POND.z + 0.6]}>
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[2.6, 0.12, 1.15]} />
        {lamb("#6a4a28")}
      </mesh>
      {[-0.9, 0.9].map((x) => (
        <mesh key={x} position={[x, -0.15, 0.4]}>
          <boxGeometry args={[0.12, 0.55, 0.12]} />
          {lamb("#4a3220")}
        </mesh>
      ))}
    </group>
  );
}

export const WOOD_ARCH = { x: VX - VR - 14, z: VZ - 6 };

function WoodArch() {
  const y = heightAt(WOOD_ARCH.x, WOOD_ARCH.z);
  const paid = useRef(false);
  useFrame(() => {
    if (paid.current || live.smashed["wood-arch"] || live.house) return;
    if (Math.hypot(live.x - WOOD_ARCH.x, live.z - WOOD_ARCH.z) < 1.15) {
      paid.current = true;
      live.smashed["wood-arch"] = true;
      payOnce("village#1", 5);
      live.hint = "Five coins were stuck under the lintel. Someone's idea of a welcome.";
      sfx.ok();
    }
  });
  return (
    <group position={[WOOD_ARCH.x, y, WOOD_ARCH.z]}>
      {[-1.35, 1.35].map((x) => (
        <mesh key={x} position={[x, 1.35, 0]} castShadow>
          <boxGeometry args={[0.38, 2.7, 0.38]} />
          {lamb("#6a5038", { kind: "stone" })}
        </mesh>
      ))}
      {[-0.85, 0, 0.85].map((x, i) => (
        <mesh key={i} position={[x, 2.68 + (i === 1 ? 0.22 : 0), 0]} rotation={[0, 0, x * -0.18]} castShadow>
          <boxGeometry args={[1.2, 0.36, 0.46]} />
          {lamb("#5a4030", { kind: "stone" })}
        </mesh>
      ))}
      <mesh position={[0, 2.55, 0.22]}>
        <boxGeometry args={[1.1, 0.55, 0.06]} />
        {lamb("#8a3030")}
      </mesh>
      <group position={[0, 2.55, 0.28]}>
        <mesh>
          <boxGeometry args={[0.08, 0.36, 0.04]} />
          {lamb("#3a2414")}
        </mesh>
        <mesh position={[-0.16, 0.1, 0]}>
          <coneGeometry args={[0.1, 0.16, 4]} />
          {lamb("#3d6a28")}
        </mesh>
        <mesh position={[0.16, 0.1, 0]}>
          <coneGeometry args={[0.1, 0.16, 4]} />
          {lamb("#3d6a28")}
        </mesh>
      </group>
    </group>
  );
}

/** The village edge: chunky faceted bushes and the odd young tree, not a ring of tiny cones. */
function ForestSkirt() {
  const spots = useMemo<TreeSpec[]>(() => {
    const out: TreeSpec[] = [];
    // Run 158 BRIEF19_BUSHES: five clumps (two shrubs and the odd young tree) instead of an even ring of sixteen.
    for (let g = 0; g < 5; g++) {
      const a = Math.PI * 0.5 + (g / 4) * Math.PI * 0.9 + ((g * 37) % 10) / 40;
      const dist = VR + 6 + (g % 2) * 2.6;
      const cx = VX + Math.sin(a) * dist;
      const cz = VZ + Math.cos(a) * dist;
      const parts = g % 2 === 0 ? [[0, 0, "bush"], [1.3, 0.5, "bush"], [-0.6, 1.9, "young"]] : [[0, 0, "bush"], [1.1, -0.7, "bush"]];
      parts.forEach(([dx, dz, k], j) => {
        const x = cx + (dx as number);
        const z = cz + (dz as number);
        const young = k === "young";
        out.push({ x, z, s: young ? 0.8 : 0.85 + ((g + j) % 3) * 0.15, kind: young ? "young" : "bush", y: sampleH(x, z) - 0.05, seed: g * 17 + j * 5 + 3 });
      });
    }
    return out;
  }, []);
  return <LushForest spots={spots} castShadow={false} />;
}

export function Village({ worldId }: { worldId: WorldId }) {
  if (worldId !== "meadow") return null;
  if (!OLD_GREEN_DRESS)
    return (
      <group>
        <Near x={FIRE_PIT.x} z={FIRE_PIT.z} r={110}>
          <VillageFire />
        </Near>
        <AshHallGuide />
        <ForestSkirt />
        <WoodArch />
      </group>
    );
  return (
    <group>
      <VillageFire />
      <TownSigns />
      <AshHallGuide />
      <ForestSkirt />
      <WoodArch />
      <OakFountain />
      <N64Well x={WELL_AT.x} z={WELL_AT.z} />
      <N64Well x={WELL_TWO.x} z={WELL_TWO.z} />
      <PaddockRails />
      <Wagon />
      <HayBale />
      {/* Run 177 OAKSTEAD outdoor polish: mill prop retired with the mill house. */}
    </group>
  );
}
