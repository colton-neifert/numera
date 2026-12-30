import { ARENA, QUEST as ASHMAW_QUEST } from "./ashmawRules";
import { LAKE, QUEST as BRINE_QUEST } from "./brinecoilRules";
import { ARENA as THORN_ARENA, QUEST as THORN_QUEST } from "./thornmantisRules";
import { useRef } from "react";
import { rockGeo } from "./rockMat";
import { Gravestone as SharedGravestone } from "./graveStones";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldId } from "../types";
import { isDungeon, isDeepDungeon, WORLD_TINT, heightAt } from "./field";
import { useGame } from "../store";
import { lanternWorld, LavaHeat } from "./relicPlay";
import { live } from "./live";
import { firefliesCalled } from "../whistle";
import { WhistleFireflies } from "./whistleFireflies";
import { sfx } from "../audio";
import { DOOR_W, WALL_T, DUNGEON_ROOM, HALL_HALF, dungeonRoomCount, dungeonSpan, lastRoomZ, roomCenters, roomZ, splitZ, cavernWalls, craterWalls, marshWalls } from "./dungeonLayout";
import { CavernRooms } from "./cavernDungeon";
import { POOL_HOLES, SWIRL_POOL_ON } from "./swirlPool";
import { Near } from "./nearMount";
import { WallTorch, WALL_GAP } from "./wallTorch";
import { DungeonStyle, STYLED, styleAmbient, styleWalls } from "./dungeonStyles";
import { cutWingDoors, wingOnlyWalls } from "./sealWings";
import { collideDarkProps, darkRoomLayout, darkWorld, hash, type DarkCol } from "./darkProps";
import { sigClampRaft, sigHoles, sigWalls } from "./templeSig";
import { TempleSig } from "./templeSigArt";
import { jewelHoles, jewelPartWalls } from "./jewelGraph";
import { JewelGraphArt } from "./jewelGraphArt";

export type Wall = { x: number; z: number; w: number; d: number };

export { DUNGEON_ROOM, lastRoomZ, roomZ } from "./dungeonLayout";

function splitDoor(z: number): Wall[] {
  const gap = 4.3;
  const outer = HALL_HALF;
  const w = outer - gap;
  const cx = (outer + gap) * 0.5;
  return [
    { x: -cx, z, w, d: 1.18 },
    { x: cx, z, w, d: 1.18 },
  ];
}

function chainWalls(rooms: number): Wall[] {
  const zMax = 28.4;
  const zMin = zMax - rooms * DUNGEON_ROOM;
  const mid = (zMax + zMin) * 0.5;
  const depth = zMax - zMin;
  const walls: Wall[] = [
    { x: 0, z: zMax, w: HALL_HALF * 2 + 2, d: 1.35 },
    { x: 0, z: zMin, w: HALL_HALF * 2 + 2, d: 1.35 },
    { x: HALL_HALF, z: mid, w: 1.35, d: depth + 2 },
    { x: -HALL_HALF, z: mid, w: 1.35, d: depth + 2 },
  ];
  for (let i = 0; i < rooms - 1; i++) walls.push(...splitDoor(splitZ(i)));
  return walls;
}

const WALLS = new Map<number, Wall[]>();

function wallsFor(rooms: number) {
  let w = WALLS.get(rooms);
  if (!w) {
    w = chainWalls(rooms);
    WALLS.set(rooms, w);
  }
  return w;
}

export function dungeonWalls(world: WorldId): Wall[] {
  if (!isDungeon(world)) return [];
  // Run 177 DUNGEON_GRAPH: jewel temples use room graphs + interior partitions (Sun Hollow root weave, Cinder chicane/bridge, Reed lanes).
  if (world === "cavern" || world === "crater" || world === "marsh") {
    let w = JEWEL_WALLS.get(world);
    if (!w) {
      const graph = world === "cavern" ? cavernWalls() : world === "crater" ? craterWalls() : marshWalls();
      // Cavern jungle style is visual-only (no styleWalls). Cinder/Reed keep style side-bands inside halfW.
      const style = world === "cavern" ? [] : cutWingDoors(world, styleWalls(world)); // NUM-146: wing side doors
      w = [...graph, ...style, ...jewelPartWalls(world)];
      JEWEL_WALLS.set(world, w);
    }
    return w;
  }
  // Run 39: styled temples add their own room-shape walls (side bands only) to the base chain.
  if (STYLED.includes(world)) {
    let w = STYLED_WALLS.get(world);
    if (!w) STYLED_WALLS.set(world, (w = [...wallsFor(dungeonRoomCount(world)), ...styleWalls(world)]));
    return w;
  }
  return wallsFor(dungeonRoomCount(world));
}
const STYLED_WALLS = new Map<WorldId, Wall[]>();
const JEWEL_WALLS = new Map<WorldId, Wall[]>();
/** The plain outer/split walls only (what DungeonShell draws as boxes; style walls draw themselves). */
function baseWalls(world: WorldId): Wall[] {
  if (world === "cavern") return cavernWalls();
  if (world === "crater") return craterWalls();
  if (world === "marsh") return marshWalls();
  return wallsFor(dungeonRoomCount(world));
}

export function dungeonBounds(world?: WorldId): { x: number; zMin: number; zMax: number } {
  if (world && isDungeon(world)) return dungeonSpan(world);
  return { x: 39.4, zMin: -43.2, zMax: 35.2 };
}

function shoveWall(x: number, z: number, w: Wall, rad: number): { x: number; z: number } | null {
  const hx = w.w * 0.5 + rad;
  const hz = w.d * 0.5 + rad;
  const dx = x - w.x;
  const dz = z - w.z;
  if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) return null;
  const ox = hx - Math.abs(dx);
  const oz = hz - Math.abs(dz);
  if (ox < oz) return { x: w.x + Math.sign(dx || 1) * hx, z };
  return { x, z: w.z + Math.sign(dz || 1) * hz };
}

export function collideWalls(walls: Wall[], x: number, z: number, rad = 0.78): boolean {
  for (const w of walls) {
    const hx = w.w * 0.5 + rad;
    const hz = w.d * 0.5 + rad;
    if (Math.abs(x - w.x) < hx && Math.abs(z - w.z) < hz) return true;
  }
  return false;
}

export function clampDungeon(x: number, z: number, world?: WorldId): { x: number; z: number } {
  if (world === "keep") {
    const r = 15.4;
    const d = Math.hypot(x, z);
    if (d > r) {
      x *= r / d;
      z *= r / d;
    }
    return { x, z };
  }
  const b = dungeonBounds(world);
  let nx = Math.max(-b.x, Math.min(b.x, x));
  let nz = Math.max(b.zMin, Math.min(b.zMax, z));
  const walls = world ? dungeonWalls(world) : [];
  for (const w of walls) {
    const hit = shoveWall(nx, nz, w, 0.72);
    if (hit) {
      nx = hit.x;
      nz = hit.z;
    }
  }
  const prop = world ? collideDarkProps(world, nx, nz) : null;
  if (prop) {
    nx = prop.x;
    nz = prop.z;
  }
  // Run 177 DUNGEON_ID: the signature room's own walls (some come and go with its puzzle) and the Tide Hall raft.
  if (world) {
    for (const w of sigWalls(world)) {
      const hit = shoveWall(nx, nz, w, 0.72);
      if (hit) {
        nx = hit.x;
        nz = hit.z;
      }
    }
    const raft = sigClampRaft(world, nx, nz);
    if (raft) {
      nx = raft.x;
      nz = raft.z;
    }
  }
  return { x: nx, z: nz };
}

export function dungeonCam(nx: number, nz: number, ny: number, world?: WorldId): { x: number; y: number; z: number } {
  let cx = 0;
  let cz = 13.05;
  if (world && isDungeon(world)) {
    const rooms = roomCenters(dungeonRoomCount(world));
    cz = rooms[0]!;
    for (const r of rooms) {
      if (nz < r + DUNGEON_ROOM * 0.45) cz = r;
    }
  } else {
    if (nz <= -8.05) cz = -16.15;
    else if (nz <= 6.15) cz = -1.05;
  }
  if (Math.abs(nx) > 8.2) cx = Math.sign(nx) * 10.4;
  return { x: cx, y: ny + 8.4, z: cz };
}

export function DungeonShell({ worldId }: { worldId: WorldId }) {
  if (!isDungeon(worldId)) return null;
  const tint = WORLD_TINT[worldId];
  const cave = worldId === "cavern";
  const torch =
    worldId === "lake"
      ? "#60a8e0"
      : worldId === "crater"
        ? "#e07030"
        : worldId === "grave"
          ? "#8878c0"
          : worldId === "echo" || worldId === "vault" || worldId === "tower"
            ? "#a070d0"
            : worldId === "marsh" || worldId === "fen"
              ? "#40a090"
              : worldId === "waste"
                ? "#e0c060"
                : worldId === "grove" || worldId === "ridge"
                  ? "#50a048"
                  : worldId === "spire"
                    ? "#8090a8"
                    : worldId === "hollow"
                      ? "#e07030"
                      : cave
                        ? "#a8c860" // Brief 20 phase 11: warm leaf-light
                        : "#e08840";
  let floor = cave
    ? "#3a4a2c" // Brief 20 phase 11: mossy jungle floor
    : worldId === "marsh" || worldId === "fen"
      ? "#36604f" // Run 34c: was #1a3a32, which read as black under the fog; still a dark moss.
      : worldId === "crater"
        ? "#6a4436"
        : worldId === "hollow"
          ? "#7a4632"
        : worldId === "grave"
          ? "#545a6a"
          : worldId === "lake"
            ? "#4f8494"
            : worldId === "grove"
              ? "#7a8a5a"
              : tint.grass;
  // Run 39: each styled temple has its own ground (planks, ruin flags, crystal, tower boards, polished stone, heartwood).
  const STYLE_FLOOR: Partial<Record<WorldId, string>> = { fen: "#4e7040", echo: "#3c3654", tower: "#3a3448", spire: "#7a5a3c", vault: "#d6cab0", hollow: "#8a6038", grave: floor, grove: "#6a8a4a", lake: "#6aa8b8", waste: "#d8a466", ridge: "#a8844c" };
  floor = STYLE_FLOOR[worldId] ?? floor;
  const wall = cave ? "#4a4038" : iWall(worldId, tint);
  const ceil = cave ? "#1a2414" : "#1a1410"; // Brief 20 phase 11: leafy canopy shade
  const rooms = dungeonRoomCount(worldId);
  const depth = rooms * DUNGEON_ROOM;
  const floorZ = 28.4 - depth * 0.5;
  // NUM-146: Seal Wings reach x = +/-190, so the jewel temples get a wider floor and ceiling.
  const floorW = worldId === "cavern" || worldId === "crater" || worldId === "marsh" ? 392 : HALL_HALF * 2 + 8;
  const floorSize: [number, number] = [floorW, depth + 24];
  const centers = roomCenters(rooms);
  const walls = baseWalls(worldId);
  const styled = STYLED.includes(worldId);
  // Run 177 DUNGEON_ID: signature rooms with a pit or a basin cut their own hole in the floor.
  const holes = worldId === "marsh" && SWIRL_POOL_ON
    ? [...POOL_HOLES, ...jewelHoles("marsh")]
    : worldId === "crater"
      ? jewelHoles("crater")
      : sigHoles(worldId);
  return (
    <group>
      <mesh position={[0, -0.02, floorZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow geometry={holes.length ? poolFloorGeo(floorSize, floorZ, holes) : undefined}>
        {holes.length ? null : <planeGeometry args={floorSize} />}
        {/* Laid stone (not a flat colour) in the dark, fire and water temples so the floor reads at a glance. */}
        {worldId === "crater" ? (
          <meshLambertMaterial
            color="#ffffff"
            map={basaltSlabs(floorSize[0] / 6, floorSize[1] / 6).map}
            emissive="#ffffff"
            emissiveIntensity={1}
            emissiveMap={basaltSlabs(floorSize[0] / 6, floorSize[1] / 6).glow}
          />
        ) : darkWorld(worldId) || worldId === "hollow" || worldId === "lake" || worldId === "grove" ? (
          // Run 34c: night temples' flagstones lifted a touch toward grey so the joints read in the gloom.
          <meshLambertMaterial color={worldId === "grave" || (darkWorld(worldId) && !styled) ? new THREE.Color(floor).lerp(new THREE.Color("#9aa0b0"), 0.28) : floor} map={flagstones(floorSize[0] / 5, floorSize[1] / 5)} />
        ) : (
          <meshLambertMaterial color={floor} />
        )}
      </mesh>
      {/* Run 42: styled temples draw their own ceiling (or sky) and their own walls. */}
      {styled ? null : (
        <mesh position={[0, 11.4, floorZ]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={floorSize} />
          <meshLambertMaterial color={ceil} />
        </mesh>
      )}
      {(styled ? [] : walls).map((w, i) => (
        <mesh key={i} position={[w.x, 4.4, w.z]} castShadow receiveShadow>
          <boxGeometry args={[w.w, 9.0, w.d]} />
          <meshLambertMaterial color={i < 4 ? wall : worldId === "cavern" || worldId === "crater" || darkWorld(worldId) ? wall : floor} />
        </mesh>
      ))}
      {/* NUM-146: the Reed Crypt style does not draw the base walls, so draw its Seal Wing walls here. */}
      {worldId === "marsh"
        ? wingOnlyWalls("marsh").map((w, i) => (
            <mesh key={`wing${i}`} position={[w.x, 3.2, w.z]} castShadow receiveShadow>
              <boxGeometry args={[w.w, 6.4, w.d]} />
              <meshLambertMaterial color="#6a5236" />
            </mesh>
          ))
        : null}
      {worldId === "cavern" ? (
        <>
          <CavernRooms />
          {/* Brief 20 phase 11: jungle dressing over the same Sun Hollow walls. */}
          <DungeonStyle worldId={worldId} base={walls} />
        </>
      ) : (
        <>
          {styled ? <DungeonStyle worldId={worldId} base={walls} /> : centers.map((z, i) => (
            <RoomDress key={i} worldId={worldId} z={z} i={i} tint={tint} cave={cave} />
          ))}
          {[-1, 1].map((sd) =>
            centers.map((z) => {
              // Run 174: each torch hangs on the real wall face beside the room's middle (styled rooms have their own
              // inner walls; the old torch floated 2.2 m in from the outer wall, often buried inside a shape wall).
              const x = sd * (torchWallFace(worldId, walls, sd, z) - WALL_GAP);
              return <WallTorch key={`${sd}-${z}`} x={x} z={z} inward={-sd} color={torch} />;
            }),
          )}
        </>
      )}
      {cave && worldId !== "cavern" ? <CaveDripsLive /> : null}
      <TempleSig worldId={worldId} />
      <JewelGraphArt worldId={worldId} />
      {worldId === "crater" ? <EmberDrift span={depth} z0={floorZ} /> : null}
      <DungeonFill color={torch} strong={darkWorld(worldId)} worldId={worldId} />
      <WhistleFireflies />
      <LavaHeat worldId={worldId} />
      <ambientLight
        intensity={
          styleAmbient(worldId) ??
          (worldId === "cavern"
            ? 0.22
            : worldId === "grave" || worldId === "spire"
              ? 0.34
              : worldId === "crater" || worldId === "hollow"
                ? 0.28
                : worldId === "lake" || worldId === "marsh" || worldId === "fen"
                  ? 0.38
                  : cave
                    ? 0.28
                    : 0.55)
        }
        color={
          worldId === "crater"
            ? "#b49a88"
            : worldId === "hollow"
              ? "#c87840"
            : worldId === "lake" || worldId === "marsh" || worldId === "fen"
              ? "#a8d0d8"
              : worldId === "grave" || worldId === "spire"
                ? "#6878a0"
                : cave
                  ? "#c8b090"
                  : "#f0e4c8"
        }
      />
      <hemisphereLight
        args={[
          worldId === "crater" ? "#c09078" : torch,
          worldId === "crater" || worldId === "hollow" ? "#1a0804" : cave ? "#1a1410" : "#2a2018",
          worldId === "cavern"
            ? 0.38
            : worldId === "grave" || worldId === "spire"
              ? 0.5
              : cave
                ? 0.42
                : 0.85,
        ]}
      />
    </group>
  );
}

function DungeonFill({ color, strong, worldId }: { color: string; strong?: boolean; worldId: WorldId }) {
  const ref = useRef<THREE.PointLight>(null);
  // With the Lantern in a dark place this one personal light *is* the lantern: warm, hung at the hero's left
  // hip (so walls beside you light up and shadows fall away from it), a touch brighter. Still one light.
  const lantern = useGame((s) => s.hasLantern) && lanternWorld(worldId);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (lantern) {
      const c = Math.cos(live.yaw);
      const sn = Math.sin(live.yaw);
      ref.current.position.set(live.x - c * 0.3, live.y + 1.05, live.z + sn * 0.3);
      ref.current.intensity = 8.5 + Math.sin(clock.elapsedTime * 11) * 0.18;
    } else if (firefliesCalled() && lanternWorld(worldId)) {
      // Run 396: whistle-called fireflies are a lantern for the dark halls: a golden pool around the hero.
      ref.current.position.set(live.x, live.y + 1.6, live.z);
      ref.current.color.set("#ffe56a");
      ref.current.intensity = 6 + Math.sin(clock.elapsedTime * 7) * 0.4;
      ref.current.distance = 11;
      ref.current.decay = 1;
    } else {
      ref.current.position.set(live.x, live.y + 2.15, live.z);
      ref.current.color.set(color);
      ref.current.intensity = strong ? 3.4 : 2.4;
      ref.current.distance = strong ? 22 : 16;
      ref.current.decay = 2;
    }
  });
  // Dark dungeons get a wider personal light so the nave around you reads on a small screen.
  return (
    <pointLight
      ref={ref}
      name={lantern ? "lanternLight" : "dungeonFill"}
      color={lantern ? "#ffa452" : color}
      intensity={lantern ? 8.5 : strong ? 3.4 : 2.4}
      distance={lantern ? 11.5 : strong ? 22 : 16}
      // Lantern: linear falloff (decay 1) reads as a warm pool that still reaches walls 6-8 m away, cut off by 11.5 m.
      decay={lantern ? 1 : 2}
    />
  );
}

function RoomDress({
  worldId,
  z,
  i,
  tint,
  cave,
}: {
  worldId: WorldId;
  z: number;
  i: number;
  tint: { grass: string; leaf: string };
  cave: boolean;
}) {
  const side = i % 2 ? 1 : -1;
  const px = side * 22;
  const water = worldId === "lake" || worldId === "marsh" || worldId === "fen";
  const fire = worldId === "crater" || worldId === "hollow";
  const dark = worldId === "grave" || worldId === "spire" || worldId === "echo" || worldId === "vault" || worldId === "tower";
  return (
    <group>
      <mesh position={[px, 8.2, z + 8]} rotation={[Math.PI, 0, 0]} castShadow>
        <coneGeometry args={[0.34 + (i % 3) * 0.08, 1.6 + (i % 2) * 0.5, 7]} />
        <meshLambertMaterial color={fire ? "#3a2018" : water ? "#3a5a48" : cave ? "#5a4e42" : tint.leaf} />
      </mesh>
      {cave ? (
        <mesh position={[-px * 0.4, 0.03, z - 6]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.4, 12]} />
          <meshLambertMaterial color="#1e62c4" transparent opacity={0.72} />
        </mesh>
      ) : null}
      {/* Water dungeons: moss, wet stone, pools — green-blue identity. */}
      {water ? (
        <group>
          <mesh position={[px * 0.35, 0.03, z - 4]} rotation={[-Math.PI / 2, 0, 0.2]} receiveShadow>
            <circleGeometry args={[1.85, 14]} />
            <meshLambertMaterial color="#1a4860" transparent opacity={0.78} />
          </mesh>
          <mesh position={[-px * 0.55, 0.025, z + 3]} rotation={[-Math.PI / 2, 0, -0.3]} receiveShadow>
            <circleGeometry args={[1.15, 12]} />
            <meshLambertMaterial color="#246858" transparent opacity={0.65} />
          </mesh>
          {/* Moss patches on the wall face. */}
          {[0.4, 1.1, 1.9].map((h, k) => (
            <mesh key={k} position={[side * (HALL_HALF - 0.35), h + (i % 2) * 0.3, z + k * 2.4 - 2]} castShadow>
              <boxGeometry args={[0.18, 0.55 + (k % 2) * 0.25, 0.9]} />
              <meshLambertMaterial color={k % 2 ? "#2a6a40" : "#3a8a52"} />
            </mesh>
          ))}
          {/* Dripping wet ledge. */}
          <mesh position={[side * (HALL_HALF - 0.55), 3.2, z + 1]} castShadow>
            <boxGeometry args={[0.35, 0.12, 1.4]} />
            <meshLambertMaterial color="#4a6a68" />
          </mesh>
          <mesh position={[side * (HALL_HALF - 0.55), 2.85, z + 1.1]}>
            <sphereGeometry args={[0.05, 6, 5]} />
            <meshBasicMaterial color="#9ec8dc" transparent opacity={0.7} depthWrite={false} />
          </mesh>
        </group>
      ) : null}
      {worldId === "grove" || worldId === "ridge" ? (
        <mesh position={[-px * 0.5, 0.04, z + 6]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.1, 10]} />
          <meshLambertMaterial color="#2a4a22" />
        </mesh>
      ) : null}
      {/* Fire dungeons: dark rock, glowing cracks, lava pools. */}
      {fire ? (
        <group>
          <mesh position={[px * 0.45, 0.04, z]} rotation={[-Math.PI / 2, 0, 0.15]} receiveShadow>
            <circleGeometry args={[1.55, 12]} />
            <meshLambertMaterial color="#c05018" emissive="#e07030" emissiveIntensity={0.55} />
          </mesh>
          <mesh position={[-px * 0.4, 0.035, z + 5]} rotation={[-Math.PI / 2, 0, -0.4]} receiveShadow>
            <circleGeometry args={[0.85, 10]} />
            <meshLambertMaterial color="#a03810" emissive="#e06020" emissiveIntensity={0.4} />
          </mesh>
          {/* Glowing floor cracks (the Cinder Pit's basalt texture already carries its own). */}
          {(worldId === "crater" ? [] : [-1.2, 0.4, 1.6]).map((ox, k) => (
            <mesh key={k} position={[ox * side * 0.8, 0.06, z + k * 2.2 - 2]} rotation={[0, k * 0.7, 0]}>
              <boxGeometry args={[0.08, 0.04, 1.8]} />
              <meshLambertMaterial color="#e07030" emissive="#ff8030" emissiveIntensity={0.85} />
            </mesh>
          ))}
          {/* Dark basalt chunks. */}
          <mesh geometry={rockGeo(0.85)} position={[-px * 0.7, 0.55, z + 8]} scale={[1.3, 0.9, 1.1]} castShadow>
            <meshLambertMaterial color="#2a1814" />
          </mesh>
          <mesh geometry={rockGeo(0.7)} position={[px * 0.6, 0.4, z - 3]} scale={[1.1, 0.7, 1]} castShadow>
            <meshLambertMaterial color="#3a2018" />
          </mesh>
          <pointLight position={[px * 0.45, 1.2, z]} color="#e07030" intensity={2.8} distance={10} />
          {worldId === "crater" ? <CinderDress i={i} /> : null}
        </group>
      ) : null}
      {/* Dark dungeons: sparse lantern glow, tomb silhouettes. */}
      {dark ? (
        <group>
          {worldId === "grave" || worldId === "spire" ? (
            <mesh position={[px, 1.1, z + 10]} rotation={[0, i * 0.4, 0]}>
              <boxGeometry args={[0.7, 2.2, 0.22]} />
              <meshLambertMaterial color="#c8d0d8" />
            </mesh>
          ) : (
            <mesh position={[px, 1.35, z + 9]} rotation={[0, i * 0.6, 0.08]}>
              <boxGeometry args={[1.4, 2.4, 0.35]} />
              <meshLambertMaterial color="#6a5a88" emissive="#3a2860" emissiveIntensity={0.35} />
            </mesh>
          )}
          {/* Standing lantern post: planted on the floor (it used to hover mid-hall). */}
          <group position={[-px * 0.85, 0, z + 2]}>
            <mesh position={[0, 0.1, 0]}>
              <boxGeometry args={[0.42, 0.2, 0.42]} />
              <meshLambertMaterial color="#2e2a26" />
            </mesh>
            <mesh position={[0, 1.45, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.08, 2.7, 6]} />
              <meshLambertMaterial color="#2e2a26" />
            </mesh>
            <mesh position={[0.28, 2.78, 0]}>
              <boxGeometry args={[0.62, 0.07, 0.07]} />
              <meshLambertMaterial color="#2e2a26" />
            </mesh>
            <mesh position={[0.55, 2.66, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.2, 4]} />
              <meshLambertMaterial color="#2e2a26" />
            </mesh>
            <mesh position={[0.55, 2.52, 0]}>
              <coneGeometry args={[0.24, 0.16, 4]} />
              <meshLambertMaterial color="#3a3228" />
            </mesh>
            <mesh position={[0.55, 2.24, 0]}>
              <boxGeometry args={[0.26, 0.36, 0.26]} />
              <meshLambertMaterial color="#ffd890" emissive="#f0a040" emissiveIntensity={1.4} />
            </mesh>
            {[-1, 1].map((sx) =>
              [-1, 1].map((sz) => (
                <mesh key={`${sx}${sz}`} position={[0.55 + sx * 0.14, 2.24, sz * 0.14]}>
                  <boxGeometry args={[0.04, 0.4, 0.04]} />
                  <meshLambertMaterial color="#2e2a26" />
                </mesh>
              )),
            )}
            <mesh position={[0.55, 2.04, 0]}>
              <boxGeometry args={[0.32, 0.05, 0.32]} />
              <meshLambertMaterial color="#2e2a26" />
            </mesh>
            {/* Warm pool on the floor so the light reads even on low gfx. A soft-edged decal drawn after
                the ice sheet (it used to z-fight the ice and show a hard cut where the sheet ended). */}
            <mesh position={[0.4, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
              <circleGeometry args={[1.45, 20]} />
              <meshBasicMaterial
                color="#f0b060"
                map={softDisc()}
                transparent
                opacity={0.32}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-4}
                polygonOffsetUnits={-4}
              />
            </mesh>
            <pointLight position={[0.55, 2.2, 0]} color="#f0c070" intensity={2.4} distance={11} />
          </group>
          <Near x={0} z={i ? z + 24 : 18} r={DUNGEON_ROOM * 0.85}>
            <DarkRoomProps worldId={worldId} i={i} />
          </Near>
        </group>
      ) : null}
      {worldId === "waste" ? (
        <mesh position={[px, 0.35, z + 9]} scale={[1.6, 0.65, 1.4]}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshLambertMaterial color="#c4a060" />
        </mesh>
      ) : null}
      <mesh geometry={rockGeo(1)} position={[-px, 0.55, z + 11]} scale={[1.4, 1.0, 1.2]} castShadow>
        <meshLambertMaterial color={fire ? "#2a1814" : water ? "#674f38" : cave ? "#5a4a3c" : tint.leaf} />
      </mesh>
    </group>
  );
}

/** Cinder Pit variety: ash drifts, cool grey rocks against the warm basalt, glowing seams up the walls. Laid
 *  around each room's split wall (zs) so the door you face always has some fire in it. */
function CinderDress({ i }: { i: number }) {
  const zs = splitZ(i);
  const sgn = i % 2 ? -1 : 1;
  const xs = [DOOR_W / 2 + 2.6, DOOR_W / 2 + 8.5, 19];
  return (
    <group>
      {[
        [7 * sgn, zs + 5.5, 2.4, 0.2],
        [-10 * sgn, zs - 12, 3.0, -0.5],
        [4 * sgn, zs - 27, 1.8, 0.9],
        [-15 * sgn, zs + 14, 1.6, 0.4],
      ].map(([x, zz, r, rot], k) => (
        <mesh key={`ash${k}`} position={[x, 0.025 + k * 0.004, zz]} rotation={[-Math.PI / 2, 0, rot]} receiveShadow>
          <circleGeometry args={[r, 9]} />
          <meshLambertMaterial color={k % 2 ? "#5c5450" : "#4c4643"} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>
      ))}
      {(
        [
          [12 * sgn, zs + 9, 0.7, "#7c8088"],
          [13.1 * sgn, zs + 10.1, 0.36, "#8e929a"],
          [-14 * sgn, zs + 4, 0.55, "#6c7078"],
          [9 * sgn, zs - 18, 0.6, "#7c8088"],
          [-7 * sgn, zs - 34, 0.5, "#868a92"],
        ] as [number, number, number, string][]
      ).map(([x, zz, sc, c], k) => (
        <mesh key={`gr${k}`} position={[x, sc * 0.42, zz]} rotation={[0.3 * k, k * 1.3 + i, 0]} scale={[1.25, 0.8, 1]} castShadow receiveShadow>
          <dodecahedronGeometry args={[sc, 0]} />
          <meshLambertMaterial color={c} flatShading />
        </mesh>
      ))}
      {[1, -1].map((face) =>
        xs.flatMap((ax, k) =>
          [-1, 1].map((sx) => {
            const x = sx * ax + (k === 2 ? sx * (i % 3) * 2 : 0);
            const z = zs + face * (WALL_T / 2 + 0.04);
            // A warm glow pooled at the foot of the split wall (no floating seam bars).
            return (
              <group key={`seam${face}${k}${sx}`} position={[x, 0, z]}>
                <mesh position={[0, 0.06, face * 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
                  <circleGeometry args={[0.7, 10]} />
                  <meshBasicMaterial color="#ff7a30" map={softDisc()} transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
                </mesh>
              </group>
            );
          }),
        ),
      )}
    </group>
  );
}

/** Embers drifting up through the hall: one Points draw, additive, no light. */
function EmberDrift({ span, z0 }: { span: number; z0: number }) {
  const ref = useRef<THREE.Points>(null);
  const N = live.quality === "high" ? 160 : 80;
  const geo = useMemoOnce(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(N * 3);
    for (let k = 0; k < N; k++) {
      p[k * 3] = (Math.random() - 0.5) * HALL_HALF * 1.6;
      p[k * 3 + 1] = Math.random() * 7;
      p[k * 3 + 2] = z0 + (Math.random() - 0.5) * span;
    }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  });
  useFrame(({ clock }, dt) => {
    const pts = ref.current;
    if (!pts) return;
    const a = geo.attributes.position as THREE.BufferAttribute;
    const arr = a.array as Float32Array;
    const t = clock.elapsedTime;
    for (let k = 0; k < N; k++) {
      arr[k * 3 + 1] += dt * (0.5 + (k % 5) * 0.12);
      arr[k * 3] += Math.sin(t * 0.8 + k) * dt * 0.25;
      // Kept in a bubble around the hero, so a few hundred embers read everywhere in a 900 m hall.
      if (arr[k * 3 + 1] > 7.5 || Math.abs(arr[k * 3] - live.x) > 20 || Math.abs(arr[k * 3 + 2] - live.z) > 20) {
        arr[k * 3] = live.x + (Math.random() - 0.5) * 36;
        arr[k * 3 + 1] = Math.random() * 1.5;
        arr[k * 3 + 2] = live.z + (Math.random() - 0.5) * 36;
      }
    }
    a.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial color="#ffa040" map={softDisc()} size={0.22} sizeAttenuation transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </points>
  );
}

function useMemoOnce<T>(make: () => T): T {
  const r = useRef<T | null>(null);
  if (r.current === null) r.current = make();
  return r.current;
}

function iWall(worldId: WorldId, tint: { grass: string; leaf: string }) {
  if (worldId === "marsh") return "#2a5a48";
  // Bark-brown stone against the mossy floor, so the room edges read (it was green on green).
  if (worldId === "grove") return "#4a3e2c";
  // Cinder Pit: dark basalt, so the lava cracks and pools are what glows.
  if (worldId === "crater") return "#3e3236";
  if (worldId === "lake") return "#2a4a68";
  if (worldId === "grave") return "#4a4e58";
  if (worldId === "waste") return "#8a6a40";
  if (worldId === "echo" || worldId === "vault" || worldId === "tower") return "#3a2848";
  if (worldId === "ridge") return "#3a4a28";
  if (worldId === "spire") return "#4a4e58";
  if (worldId === "fen") return "#2a5a48";
  if (worldId === "hollow") return "#5a2a18";
  return tint.leaf;
}

function CaveDripsLive() {
  const g = useRef<THREE.Group>(null);
  const drops = useRef(
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
      x: ((i % 4) - 1.5) * 8,
      z: roomZ(i % 8) + (i % 3) * 4,
      y: 6.4 + (i % 3) * 0.4,
      v: 2.4 + (i % 3) * 0.35,
    })),
  );
  useFrame((_, dt) => {
    const root = g.current;
    if (!root) return;
    drops.current.forEach((d, i) => {
      d.y -= d.v * dt;
      if (d.y < 0.08) {
        d.y = 7.2;
        if (Math.hypot(live.x - d.x, live.z - d.z) < 10) sfx.drip();
      }
      const m = root.children[i];
      if (m) m.position.set(d.x, d.y, d.z);
    });
  });
  return (
    <group ref={g}>
      {drops.current.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.035, 6, 5]} />
          <meshBasicMaterial color="#9ec8dc" transparent opacity={0.7} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Run 174: |x| of the nearest wall face on side `sd` (+1/-1) at z: the styled temple's shape walls (tiered rooms: the
 * full-height wall behind the terraces), else the outer hall wall. */
function torchWallFace(worldId: WorldId, base: Wall[], sd: number, z: number) {
  let face = HALL_HALF - WALL_T / 2;
  // Jewel temples already bake style + partition walls into dungeonWalls; base alone is the room graph.
  const list = worldId === "crater" || worldId === "marsh" || worldId === "cavern"
    ? base
    : STYLED.includes(worldId)
      ? [...base, ...styleWalls(worldId)]
      : base;
  for (const w of list) {
    if (Math.sign(w.x) !== sd || Math.abs(z - w.z) > w.d / 2 - 0.3 || w.w > 40) continue;
    let f = Math.abs(w.x) - w.w / 2;
    if (f < 0) continue;
    if (Math.abs(f - 30) < 0.5 && STYLED.includes(worldId) && worldId !== "hollow") f = 30 + 4 * 4.2; // tiered terraces: hang it on the back wall
    face = Math.min(face, f);
  }
  return face;
}

export const CAVERN_RUBY = { x: 0, z: lastRoomZ("cavern") };
export const MARSH_SAPPHIRE = { x: 0, z: lastRoomZ("marsh") };

export function dungeonPrizeAt(world: WorldId) {
  return { x: 0, z: lastRoomZ(world) };
}

/** Where a temple's jewel sits while it is still unclaimed (null once taken, or for temples with no jewel). */
/**
 * Run 260 (blocker 8 playthrough): Green Forest, Blue Lake, Night Grave, High Ridge and Clock Tower have no jewel, so nothing
 * ever cleared them (onGate only fired from a jewel pedestal) and the 8-temple story stopped after temple 1. Their warden
 * now leaves a glowing clear stone on the altar at the end of the temple; walking onto it clears the temple (onGate).
 */
export const CLEAR_STONE_TEMPLES = ["grove", "lake", "grave", "ridge", "spire"] as const;
export function clearStoneSpot(worldId: WorldId, defeated?: readonly string[], cleared?: boolean) {
  if (!(CLEAR_STONE_TEMPLES as readonly string[]).includes(worldId)) return null;
  if (cleared || !(defeated ?? []).includes(`${worldId}-warden`)) return null;
  return { x: 0, z: lastRoomZ(worldId), color: "#e8c030", emissive: "#ffe070" };
}

export function dungeonGemSpot(worldId: WorldId, gems: { emerald: boolean; ruby: boolean; sapphire: boolean }, quests?: Record<string, number>, cleared?: boolean, defeated?: readonly string[]) {
  const stone = clearStoneSpot(worldId, defeated, cleared);
  if (stone) return stone;
  // Sun Hollow's back wall is splitZ(11) = lastRoomZ - 7.6; the old -14 put the jewel 6 m behind it (unreachable on foot).
  return worldId === "cavern" && !gems.emerald
      ? // Brief 20 phase 12: the Sun Jewel appears on the glade pedestal once Thornmantis is beaten
        // (old saves that already cleared the temple see it there too).
        (quests?.[THORN_QUEST] ?? 0) >= 1 || cleared
        ? { x: THORN_ARENA.x, z: THORN_ARENA.z, color: "#e07a28", emissive: "#e89840" }
        : null
      : worldId === "marsh" && !gems.sapphire
        ? // Brief 20 phase 10: the Water Jewel appears on the lake's middle platform once Brinecoil is beaten
          // (old saves that already cleared the temple see it there too).
          !SWIRL_POOL_ON
          ? { x: 0, z: lastRoomZ(worldId), color: "#2a58c8", emissive: "#3a70e0" }
          : (quests?.[BRINE_QUEST] ?? 0) >= 1 || cleared
            ? { x: LAKE.x, z: LAKE.z, color: "#2a58c8", emissive: "#3a70e0" }
            : null
        : worldId === "crater" && !gems.ruby
          ? // Brief 20 phase 7: the Fire Jewel appears in the middle of Ashmaw's island once he is beaten
            // (old saves that already cleared the temple see it there too).
            (quests?.[ASHMAW_QUEST] ?? 0) >= 1 || cleared
            ? { x: ARENA.x, z: ARENA.z, color: "#c42838", emissive: "#e04040" }
            : null
          : null;
}

export function DungeonGem({ worldId }: { worldId: WorldId }) {
  const gems = useGame((s) => s.gems);
  const glow = useRef<THREE.MeshLambertMaterial>(null);
  useFrame(({ clock }) => {
    if (glow.current) glow.current.emissiveIntensity = 0.55 + Math.sin(clock.elapsedTime * 2.4) * 0.28;
  });
  const quests = useGame((s) => s.quests);
  const cleared = useGame((s) => s.worldsCleared.includes(worldId));
  const defeated = useGame((s) => s.defeated[worldId]);
  const spot = dungeonGemSpot(worldId, gems, quests, cleared, defeated);
  if (!spot) return null;
  const y = heightAt(spot.x, spot.z);
  return (
    <group position={[spot.x, y, spot.z]}>
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <cylinderGeometry args={[0.7, 0.85, 0.42, 8]} />
        <meshLambertMaterial color="#4a3a28" />
      </mesh>
      <mesh position={[0, 0.52, 0]}>
        <cylinderGeometry args={[0.42, 0.5, 0.22, 8]} />
        <meshLambertMaterial color="#6a5040" />
      </mesh>
      <mesh position={[0, 1.15, 0]} rotation={[0, Math.PI / 5, 0]}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshLambertMaterial ref={glow} color={spot.color} emissive={spot.emissive} emissiveIntensity={0.7} />
      </mesh>
      <pointLight color={spot.emissive} intensity={5} distance={7} position={[0, 1.4, 0]} />
    </group>
  );
}

export function DungeonAltar({ worldId }: { worldId: WorldId }) {
  if (!isDungeon(worldId)) return null;
  if (worldId === "cavern" || worldId === "marsh" || worldId === "crater" || worldId === "tower") return null; // Run 253: tower has its crystal
  return <AltarBody worldId={worldId} />;
}

function AltarBody({ worldId }: { worldId: WorldId }) {
  const z = lastRoomZ(worldId);
  const glow = useRef<THREE.MeshLambertMaterial>(null);
  useFrame(({ clock }) => {
    if (glow.current) glow.current.emissiveIntensity = 0.45 + Math.sin(clock.elapsedTime * 2.1) * 0.25;
  });
  const color = isDeepDungeon(worldId) ? "#c9a227" : "#7ad0e8";
  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <cylinderGeometry args={[0.85, 1.0, 0.44, 8]} />
        <meshLambertMaterial color="#4a3a28" />
      </mesh>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.18, 0.22, 0.9, 8]} />
        <meshLambertMaterial ref={glow} color={color} emissive={color} emissiveIntensity={0.55} />
      </mesh>
      <pointLight color={color} intensity={4.2} distance={7} position={[0, 1.4, 0]} />
    </group>
  );
}


const texCache = new Map<string, THREE.Texture>();

const basaltCache = new Map<string, { map: THREE.CanvasTexture; glow: THREE.CanvasTexture }>();
/**
 * Cinder Pit floor: irregular basalt slabs (a seamless jittered Voronoi), charcoal with slight per-slab
 * variation and dark gaps; a few of the gaps glow orange (a matching emissive map), so the colour lives in the
 * cracks rather than washing the whole floor red. One 512² pair, built once.
 */
function basaltSlabs(rx: number, ry: number) {
  const key = `${rx.toFixed(1)}x${ry.toFixed(1)}`;
  const hit = basaltCache.get(key);
  if (hit) return hit;
  const N = 512;
  const G = 7;
  const seeds: [number, number][] = [];
  let h = 1234567;
  const rnd = () => ((h = (h * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) seeds.push([(i + 0.15 + rnd() * 0.7) / G, (j + 0.15 + rnd() * 0.7) / G]);
  const shadeOf = seeds.map(() => 0.75 + rnd() * 0.5);
  const hot = (a: number, b: number) => {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    return ((lo * 73 + hi * 151) % 9) < 2;
  };
  const cMap = document.createElement("canvas");
  const cGlow = document.createElement("canvas");
  cMap.width = cMap.height = cGlow.width = cGlow.height = N;
  const gm = cMap.getContext("2d")!;
  const gg = cGlow.getContext("2d")!;
  const im = gm.createImageData(N, N);
  const ig = gg.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const u = x / N;
      const v = y / N;
      let d1 = 9;
      let d2 = 9;
      let k1 = 0;
      let k2 = 0;
      const ci = Math.floor(u * G);
      const cj = Math.floor(v * G);
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const ii = (ci + di + G) % G;
          const jj = (cj + dj + G) % G;
          const k = jj * G + ii;
          const sx = seeds[k]![0] + Math.floor((ci + di) / G) * 1 + (ci + di < 0 ? 0 : 0);
          const sy = seeds[k]![1] + Math.floor((cj + dj) / G) * 1;
          const dx = u - sx;
          const dy = v - sy;
          const d = dx * dx + dy * dy;
          if (d < d1) {
            d2 = d1;
            k2 = k1;
            d1 = d;
            k1 = k;
          } else if (d < d2) {
            d2 = d;
            k2 = k;
          }
        }
      }
      const edge = (Math.sqrt(d2) - Math.sqrt(d1)) * G;
      const o = (y * N + x) * 4;
      const grain = 0.92 + ((x * 7 + y * 13) % 11) / 110;
      let r: number;
      let g: number;
      let b: number;
      let er = 0;
      let eg = 0;
      let eb = 0;
      if (edge < 0.05) {
        r = 16;
        g = 12;
        b = 11;
        if (hot(k1, k2)) {
          const t = 1 - edge / 0.05;
          er = 255 * t;
          eg = 110 * t;
          eb = 30 * t;
        }
      } else {
        const sh = shadeOf[k1]! * grain * (edge < 0.1 ? 0.8 : 1);
        r = 58 * sh;
        g = 52 * sh;
        b = 50 * sh;
      }
      im.data[o] = r;
      im.data[o + 1] = g;
      im.data[o + 2] = b;
      im.data[o + 3] = 255;
      ig.data[o] = er;
      ig.data[o + 1] = eg;
      ig.data[o + 2] = eb;
      ig.data[o + 3] = 255;
    }
  }
  gm.putImageData(im, 0, 0);
  gg.putImageData(ig, 0, 0);
  const mk = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const out = { map: mk(cMap), glow: mk(cGlow) };
  basaltCache.set(key, out);
  return out;
}

/** Worn flagstones: light stones, dark grout. Multiplied by the floor tint so each dungeon keeps its hue. */
function flagstones(rx: number, ry: number) {
  const key = `flag${rx.toFixed(1)}x${ry.toFixed(1)}`;
  let t = texCache.get(key);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  // Grout only a little darker than the stones and thinner, so the floor reads as worn stone, not a grid.
  g.fillStyle = "#86868c";
  g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const rows = 4;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -40 : 0;
    while (x < 256) {
      const w = 48 + rnd() * 40;
      const v = 150 + Math.floor(rnd() * 50);
      g.fillStyle = `rgb(${v},${v},${v + 6})`;
      const inset = 1.6 + rnd() * 1.2;
      g.beginPath();
      g.moveTo(x + inset + rnd() * 3, r * rh + inset);
      g.lineTo(x + w - inset - rnd() * 3, r * rh + inset + rnd() * 2);
      g.lineTo(x + w - inset, (r + 1) * rh - inset - rnd() * 3);
      g.lineTo(x + inset + rnd() * 2, (r + 1) * rh - inset);
      g.closePath();
      g.fill();
      // A crack or a worn patch now and then.
      if (rnd() < 0.35) {
        g.strokeStyle = "rgba(40,40,46,0.6)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x + w * 0.3, r * rh + 8);
        g.lineTo(x + w * 0.45 + rnd() * 10, r * rh + rh * 0.5);
        g.lineTo(x + w * 0.4, (r + 1) * rh - 8);
        g.stroke();
      }
      x += w;
    }
  }
  // Wrap the overflow so the tile seams line up.
  t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

/** Radial falloff so floor glows have no hard rim. */
export function softDisc() {
  let t = texCache.get("disc");
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  t = new THREE.CanvasTexture(c);
  texCache.set("disc", t);
  return t;
}


const STONE = "#5a5e68";
const STONE_DK = "#44474f";
const ROOT = "#2e2219";

/** A nave column: plinth, shaft and capital, or snapped with its drum lying in the aisle. */
function Column({ c }: { c: DarkCol }) {
  const lean = c.broken ? (hash(c.seed) - 0.5) * 0.08 : 0;
  return (
    <group position={[c.x, 0, c.z]}>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.44, 1.5]} />
        <meshLambertMaterial color={STONE_DK} />
      </mesh>
      <mesh position={[0, 0.44 + c.h / 2, 0]} rotation={[lean, 0, lean * 0.6]} castShadow>
        <cylinderGeometry args={[c.broken ? 0.5 : 0.46, 0.56, c.h, 8]} />
        <meshLambertMaterial color={STONE} />
      </mesh>
      {c.broken ? (
        <>
          <mesh position={[0.08, 0.44 + c.h + 0.08, 0]} rotation={[0.35, 0.4, 0.2]}>
            <cylinderGeometry args={[0.3, 0.5, 0.36, 5]} />
            <meshLambertMaterial color={STONE} />
          </mesh>
          <mesh position={[c.fall * 1.8, 0.45, 0]} rotation={[Math.PI / 2, 0, 0.3]} castShadow>
            <cylinderGeometry args={[0.45, 0.48, 1.3, 8]} />
            <meshLambertMaterial color={STONE} />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh geometry={rockGeo(0.16 + hash(c.seed + k + 4) * 0.14)} key={k} position={[c.fall * (0.9 + k * 0.5), 0.12, 1.1 + k * 0.45]} rotation={[k, k * 2, 0]} castShadow>
              <meshLambertMaterial color={STONE_DK} />
            </mesh>
          ))}
        </>
      ) : (
        <>
          <mesh position={[0, 0.44 + c.h + 0.18, 0]} castShadow>
            <boxGeometry args={[1.3, 0.36, 1.3]} />
            <meshLambertMaterial color={STONE_DK} />
          </mesh>
          <mesh position={[0, 0.44 + c.h - 0.08, 0]}>
            <cylinderGeometry args={[0.62, 0.48, 0.24, 8]} />
            <meshLambertMaterial color={STONE} />
          </mesh>
        </>
      )}
    </group>
  );
}

/** Run 158 BUG02 (Payton): the dungeon used its own plain slab/box-cross graves. It now shares the five-kind
 * carved set (graveStones.tsx): rounded headstones with moss or flowers, a chipped stone cross, a wooden cross, a ledger. */
function Gravestone({ x, z, seed }: { x: number; z: number; seed: number }) {
  return <SharedGravestone x={x} z={z} seed={seed} />;
}

/** Roots pushing out of the wall foot and crawling over the flags. */
function WallRoot({ x, z, dir, seed }: { x: number; z: number; dir: number; seed: number }) {
  const segs = useRef(
    Array.from({ length: 4 }, (_, k) => {
      const len = 1.6 - k * 0.25;
      return { len, r: 0.2 - k * 0.04, yaw: (hash(seed + k) - 0.5) * 0.9 };
    }),
  ).current;
  let px = 0;
  let pz = 0;
  let a = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  return (
    <group position={[x, 0, z]}>
      {segs.map((sg, k) => {
        a += sg.yaw;
        const cx = px + (Math.sin(a) * sg.len) / 2;
        const cz = pz + (Math.cos(a) * sg.len) / 2;
        px += Math.sin(a) * sg.len;
        pz += Math.cos(a) * sg.len;
        return (
          <mesh key={k} position={[cx, sg.r * 0.6, cz]} rotation={[Math.PI / 2, 0, -a]} castShadow>
            <cylinderGeometry args={[Math.max(0.05, sg.r - 0.04), sg.r, sg.len + 0.12, 5]} />
            <meshLambertMaterial color={ROOT} />
          </mesh>
        );
      })}
      {/* Where it breaks out of the wall. */}
      <mesh position={[0, 0.5, 0]} rotation={[0, 0, dir * 0.9]} castShadow>
        <cylinderGeometry args={[0.16, 0.26, 1.2, 5]} />
        <meshLambertMaterial color={ROOT} />
      </mesh>
    </group>
  );
}

/** A little cluster of glowing caps — the only cold light down here besides the lanterns. */
function Fungus({ x, z, seed, color }: { x: number; z: number; seed: number; color: string }) {
  const n = 3 + Math.floor(hash(seed) * 3);
  return (
    <group position={[x, 0, z]}>
      {Array.from({ length: n }, (_, k) => {
        const a = k * 2.4 + seed;
        const r = 0.15 + hash(seed + k) * 0.45;
        const h = 0.12 + hash(seed + k + 9) * 0.22;
        const cap = 0.07 + hash(seed + k + 3) * 0.08;
        return (
          <group key={k} position={[Math.cos(a) * r, 0, Math.sin(a) * r]}>
            <mesh position={[0, h / 2, 0]}>
              <cylinderGeometry args={[0.02, 0.03, h, 4]} />
              <meshLambertMaterial color="#b8c4c0" />
            </mesh>
            <mesh position={[0, h, 0]} scale={[1, 0.55, 1]}>
              <sphereGeometry args={[cap, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshBasicMaterial color={color} />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <circleGeometry args={[0.9, 14]} />
        <meshBasicMaterial color={color} map={softDisc()} transparent opacity={0.22} depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>
    </group>
  );
}

/**
 * Dark dungeon rooms are 96 m wide; without this they read as an empty tinted floor. Two column rows make a
 * ~50 m nave; graves, roots and glowing fungus sit along it, clear of the door line and the middle.
 * Layout + collision live in darkProps.ts.
 */
function DarkRoomProps({ worldId, i }: { worldId: WorldId; i: number }) {
  const L = darkRoomLayout(worldId, i);
  const glow = worldId === "grave" ? "#7ef0d0" : worldId === "spire" ? "#a8d8ff" : "#c890ff";
  return (
    <group>
      {L.cols.map((c, k) => (
        <Column key={`c${k}`} c={c} />
      ))}
      {L.graves.map((g, k) => (
        <Gravestone key={`g${k}`} x={g.x} z={g.z} seed={g.seed} />
      ))}
      {L.roots.map((r, k) => (
        <WallRoot key={`r${k}`} x={r.x} z={r.z} dir={r.dir} seed={r.seed} />
      ))}
      {L.fungus.map((f, k) => (
        <Fungus key={`f${k}`} x={f.x} z={f.z} seed={f.seed} color={glow} />
      ))}
    </group>
  );
}

/**
 * Brief 20 phase 9: the Reed Crypt's floor with holes over its pools (POOL_HOLES; the swirl pool's own stone
 * surround fills the corners of its square). Local plane space: x = world x, y = -(world z - floorZ) (the mesh is turned -90 deg on X).
 */
const POOL_FLOOR = new Map<string, THREE.BufferGeometry>();
function poolFloorGeo(size: [number, number], floorZ: number, holes: { x: number; z: number; hx: number; hz: number }[] = POOL_HOLES) {
  const key = `${size[0]}:${size[1]}:${floorZ}:${holes.map((h) => `${h.x},${h.z},${h.hx},${h.hz}`).join(";")}`;
  let g = POOL_FLOOR.get(key);
  if (g) return g;
  const [w, d] = size;
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2, -d / 2);
  sh.lineTo(w / 2, -d / 2);
  sh.lineTo(w / 2, d / 2);
  sh.lineTo(-w / 2, d / 2);
  sh.lineTo(-w / 2, -d / 2);
  for (const h of holes) {
    const cy = -(h.z - floorZ);
    const hx = h.hx - 0.05;
    const hz = h.hz - 0.05;
    const hole = new THREE.Path();
    hole.moveTo(h.x - hx, cy - hz);
    hole.lineTo(h.x - hx, cy + hz);
    hole.lineTo(h.x + hx, cy + hz);
    hole.lineTo(h.x + hx, cy - hz);
    hole.lineTo(h.x - hx, cy - hz);
    sh.holes.push(hole);
  }
  g = new THREE.ShapeGeometry(sh);
  // Run 177: UVs 0..1 across the floor like the plane it replaces (the laid-stone maps repeat per floor size).
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + d / 2) / d);
  uv.needsUpdate = true;
  POOL_FLOOR.set(key, g);
  return g;
}
